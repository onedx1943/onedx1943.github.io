import workerUrl from '../workers/tinyVoice.js?url&no-inline'
import type { ListeningSettings } from './listeningSettings'
import { voiceRoot, voiceCache } from '../composables/useVoicePack'

interface Playback {
  preparing?: () => void
  allowed: () => boolean
  started: () => void
  ended: () => void
  interrupted: () => void
  failed: (message: string) => void
}

type Samples = Float32Array<ArrayBuffer> | null

async function resumeAudio(context: AudioContext) {
  if (context.state === 'running') return
  // 手机上播放授权被拦截时，resume 可能一直挂起。与模型合成分别限时。
  let timeout: number | undefined
  try {
    await Promise.race([
      context.resume(),
      new Promise<never>((_, reject) => { timeout = window.setTimeout(reject, 8000) }),
    ])
  } finally {
    window.clearTimeout(timeout)
  }
}

export function createTinyPlayer() {
  let worker: Worker | undefined
  let context: AudioContext | undefined
  let source: AudioBufferSourceNode | undefined
  let pending: { key: string; samples: Promise<Samples> } | undefined
  let paused: { buffer: AudioBuffer; offset: number } | undefined
  let started = 0
  let serial = 0
  let abort: (() => void) | undefined

  function render(text: string, settings: ListeningSettings): Promise<Samples> {
    return new Promise((resolve, reject) => {
      const thread = worker ??= new Worker(workerUrl)
      const timeout = window.setTimeout(() => finish(undefined), 30000)
      function finish(result?: Samples) {
        window.clearTimeout(timeout)
        abort = undefined
        thread.onmessage = null
        thread.onerror = null
        if (result === undefined) reject(new Error('语音合成失败，请重试或切换系统语音。'))
        else resolve(result)
      }
      abort = () => finish()
      thread.onerror = () => finish()
      thread.onmessage = event => finish(event.data?.error ? undefined : event.data)
      thread.postMessage({
        root: voiceRoot, cacheName: voiceCache, text, voice: settings.voiceURI === 'tinyvoca:male' ? 0 : 1,
        rate: settings.rate, pitch: settings.pitch,
      })
    })
  }

  function stop() {
    serial++
    if (source) {
      source.onended = null
      source.stop()
      source.disconnect()
      source = undefined
    }
    if (context) {
      context.onstatechange = null
      void context.close().catch(() => {})
      context = undefined
    }
    paused = undefined
    pending = undefined
    abort?.()
    worker?.terminate()
    worker = undefined
  }

  function pause() {
    const buffer = source?.buffer
    const offset = context ? context.currentTime - started : 0
    stop()
    if (buffer && offset >= 0 && offset < buffer.duration) paused = { buffer, offset }
  }

  async function play(text: string, settings: ListeningSettings, callbacks: Playback, next?: string) {
    const id = ++serial
    const valid = () => id === serial && callbacks.allowed()
    try {
      // 用户点击时就开启音频环境，避免等待模型加载后丢失手机的播放授权。
      const ctx = context ??= new AudioContext()
      const resume = paused
      paused = undefined
      const queued = pending
      pending = undefined
      if (!resume && !worker) callbacks.preparing?.()
      const samples = resume ? null : queued?.key === text ? queued.samples : render(text, settings)
      const [pcm] = await Promise.all([samples, resumeAudio(ctx)])
      if (!valid()) return
      if (ctx.state !== 'running') { callbacks.interrupted(); return }
      if (!resume && !pcm) { callbacks.ended(); return }
      const buffer = resume?.buffer ?? ctx.createBuffer(1, pcm!.length, 24000)
      if (pcm) buffer.copyToChannel(pcm, 0)
      const node = source = ctx.createBufferSource()
      node.buffer = buffer
      node.connect(ctx.destination)
      node.onended = () => {
        node.disconnect()
        if (id !== serial) return
        source = undefined
        callbacks.ended()
      }
      ctx.onstatechange = () => {
        if (ctx.state !== 'running' && id === serial) callbacks.interrupted()
      }
      const offset = resume?.offset ?? 0
      started = ctx.currentTime - offset
      node.start(0, offset)
      callbacks.started()
      if (next && id === serial) {
        const samples = render(next, settings)
        // 预取不改变已播位置，失败在播放该句时再提示。
        void samples.catch(() => {})
        pending = { key: next, samples }
      }
    } catch (cause) {
      if (id !== serial) return
      stop()
      callbacks.failed(cause instanceof Error && cause.message.startsWith('语音合成失败')
        ? cause.message : '无法播放内置语音，请检查浏览器的音频权限或切换系统语音。')
    }
  }

  return { play, pause, stop, interrupted: () => !!context && context.state !== 'running' }
}
