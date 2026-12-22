// 在独立线程完成分词、单线程推理和 WAV 所需的 PCM 量化。
let session
async function initialize(root, cacheName) {
  const cache = await caches.open(cacheName)
  const urls = []
  async function read(file) {
    const response = await cache.match(root + file)
    if (!response) throw new Error('语音包不完整')
    return response
  }
  // 从已校验的缓存直接加载，不依赖当前页面已被 Service Worker 接管。
  async function resource(file, type = 'text/javascript') {
    const blob = await (await read(file)).blob()
    const url = URL.createObjectURL(blob.slice(0, blob.size, type))
    urls.push(url)
    return url
  }
  try {
    importScripts(await resource('ort/ort.wasm.min.js'), await resource('frontend/normalize.js'), await resource('frontend/g2p.js'))
    ort.env.wasm.numThreads = 1
    ort.env.wasm.wasmPaths = {
      mjs: await resource('ort/ort-wasm-simd-threaded.mjs'),
      wasm: await resource('ort/ort-wasm-simd-threaded.wasm', 'application/wasm'),
    }
    const model = await (await read('model_fp16.onnx')).arrayBuffer()
    return await ort.InferenceSession.create(model, {
      executionProviders: ['wasm'], graphOptimizationLevel: 'basic',
    })
  } finally {
    for (const url of urls) URL.revokeObjectURL(url)
  }
}

function ids(values) {
  return new ort.Tensor('int64', BigInt64Array.from(values, BigInt), [1, values.length])
}

function scalar(value) {
  return new ort.Tensor('float32', Float32Array.of(value), [1])
}

// 数字和字母转成普通话后可能显著变长。按词和停顿切分，限制单次推理占用。
function* phrases(words) {
  let start = 0
  let length = 0
  for (let i = 0; i < words.length; i++) {
    const word = words[i]
    const pause = typeof word === 'string'
    length += pause ? 1 : word.filter(phone => /[1-5]$/.test(phone)).length
    if (length >= 24 || (pause && length >= 12)) {
      yield words.slice(start, i + 1)
      start = i + 1
      length = 0
    }
  }
  if (start < words.length) yield words.slice(start)
}

async function synthesize(model, data, tokens) {
  const length = tokens.phoneme_ids.length
  if (!tokens.tone_ids.some(Boolean)) return null
  // 中性重音依次为时长倍率、音高偏移、能量偏移。时长不能填零。
  const stress = new Float32Array(length * 3)
  for (let i = 0; i < stress.length; i += 3) stress[i] = 1
  const output = await model.run({
    phoneme_ids: ids(tokens.phoneme_ids),
    tone_ids: ids(tokens.tone_ids),
    syl_pos: ids(tokens.syl_pos),
    voice_id: new ort.Tensor('int64', BigInt64Array.of(BigInt(data.voice)), [1]),
    speed: scalar(data.rate),
    pitch_shift: scalar((data.pitch - 1) * 4),
    pause: scalar(1),
    stress: new ort.Tensor('float32', stress, [1, length, 3]),
  })
  const samples = output.audio.data.slice()
  for (const tensor of Object.values(output)) tensor.dispose()
  let peak = 0
  for (const sample of samples) peak = Math.max(peak, Math.abs(sample))
  if (!peak || !Number.isFinite(peak)) throw new Error('合成结果为空')
  const gain = Math.min(1, .98 / peak) * 32767
  const pcm = new Int16Array(samples.length)
  for (let i = 0; i < samples.length; i++) pcm[i] = Math.round(samples[i] * gain)
  return pcm
}

self.onmessage = async ({ data }) => {
  try {
    session ??= initialize(data.root, data.cacheName)
    const model = await session
    const line = TinyVocaZhNormalize.normalize(data.text)
    const g = TinyVocaZhG2P
    const parts = []
    for (const words of phrases(g.g2p(line))) {
      const pcm = await synthesize(model, data, g.tokensFromPhones(words, line))
      if (pcm) parts.push(pcm)
    }
    if (!parts.length) {
      self.postMessage(null)
      return
    }
    const samples = parts.length === 1 ? parts[0] : new Int16Array(parts.reduce((n, p) => n + p.length, 0))
    if (parts.length > 1) {
      let offset = 0
      for (const part of parts) {
        samples.set(part, offset)
        offset += part.length
      }
    }
    self.postMessage(samples, [samples.buffer])
  } catch {
    self.postMessage({ error: true })
  }
}
