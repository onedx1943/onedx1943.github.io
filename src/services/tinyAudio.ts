export const sampleRate = 24000
export type Pcm = Int16Array<ArrayBuffer>

// 24 kHz、单声道、16 位 PCM。Blob 直接拼接短句，避免在主线程逐样本复制。
function wave(parts: Pcm[]) {
  const size = parts.reduce((total, part) => total + part.byteLength, 0)
  const header = new DataView(new ArrayBuffer(44))
  header.setUint32(0, 0x52494646) // RIFF
  header.setUint32(4, size + 36, true)
  header.setUint32(8, 0x57415645) // WAVE
  header.setUint32(12, 0x666d7420) // fmt
  header.setUint32(16, 16, true)
  header.setUint16(20, 1, true)
  header.setUint16(22, 1, true)
  header.setUint32(24, sampleRate, true)
  header.setUint32(28, sampleRate * 2, true)
  header.setUint16(32, 2, true)
  header.setUint16(34, 16, true)
  header.setUint32(36, 0x64617461) // data
  header.setUint32(40, size, true)
  return new Blob([header, ...parts], { type: 'audio/wav' })
}

interface AudioEvents {
  progress: (seconds: number) => void
  ended: () => void
  interrupted: () => void
  failed: () => void
}

export function createTinyAudio() {
  let audio: HTMLAudioElement | undefined
  let url = ''
  let request = 0
  let timeout: number | undefined
  let checkPlayback: (() => void) | undefined
  let restoreSession: (() => void) | undefined

  function detach() {
    request++
    checkPlayback = undefined
    window.clearTimeout(timeout)
    if (audio) audio.onplay = audio.onplaying = audio.ontimeupdate = audio.onended = audio.onpause = audio.onerror = null
  }

  function replace(element: HTMLAudioElement, parts: Pcm[]) {
    const previous = url
    url = URL.createObjectURL(wave(parts))
    element.src = url
    if (previous) URL.revokeObjectURL(previous)
  }

  function prepare(failed: () => void) {
    try {
      const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession
      if (session && session.type !== 'playback') {
        const previous = session.type
        session.type = 'playback'
        restoreSession = () => { if (session.type === 'playback') session.type = previous }
      }
    } catch { /* 未开放音频会话设置时沿用浏览器的媒体播放策略。 */ }

    if (url) return
    // 在用户手势内播放一次极短的静音 WAV，异步合成后沿用同一元素的播放授权。
    const element = audio ??= new Audio()
    const id = ++request
    replace(element, [new Int16Array(sampleRate / 20)])
    void element.play().catch(error => {
      // 个别解码器不接受过短的 WAV，仍尝试播放正式音频。
      if (id === request && error?.name === 'NotAllowedError') failed()
    })
  }

  function play(parts: Pcm[] | null, events: AudioEvents) {
    detach()
    const element = audio!
    const id = request
    if (parts) replace(element, parts)
    const current = () => request === id && element.currentSrc === url
    const failed = () => { if (request === id) events.failed() }
    function sync() {
      if (!current() || element.error) return
      // 后台的 ended 可能延迟或丢失，切回前台时再从元素同步一次。
      if (element.ended) {
        detach()
        events.ended()
      } else if (element.paused) events.interrupted()
      else events.progress(element.currentTime)
    }
    function started() {
      if (!current() || element.paused || checkPlayback) return
      window.clearTimeout(timeout)
      checkPlayback = sync
      element.ontimeupdate = sync
      sync()
    }
    element.onplaying = started
    element.onpause = () => { if (element.paused && !element.ended) sync() }
    element.onended = () => { if (element.ended) sync() }
    element.onerror = () => { if (element.error) failed() }
    timeout = window.setTimeout(failed, 8000)
    void element.play().then(started, failed)
  }

  function pause(resume?: () => void) {
    detach()
    audio?.pause()
    // 未开放 Media Session 的系统也可能直接从媒体控件恢复该元素。
    if (audio && resume) audio.onplay = () => { if (!audio?.paused) resume() }
    try { restoreSession?.() } catch { /* 浏览器可能已回收会话。 */ }
    restoreSession = undefined
  }

  function stop() {
    pause()
    if (!audio || !url) return
    audio.removeAttribute('src')
    audio.load()
    URL.revokeObjectURL(url)
    url = ''
  }

  return { prepare, play, pause, stop, ended: () => audio?.ended, checkPlayback: () => checkPlayback?.() }
}
