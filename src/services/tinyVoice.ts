import workerUrl from '../workers/tinyVoice.js?url&no-inline'
import type { ListeningSettings } from './listeningSettings'
import { useVoicePack, voiceRoot, voiceCache } from '../composables/useVoicePack'
import { createTinyAudio, sampleRate, type Pcm } from './tinyAudio'

interface Playback {
  preparing?: (waiting: boolean) => void
  allowed: () => boolean
  started: (index: number) => void
  ended: () => void
  interrupted: () => void
  failed: (message: string) => void
}

type Samples = Pcm | null
type Mark = { index: number; seconds: number }
const bufferLimit = 45 * sampleRate

export function createTinyPlayer() {
  const audio = createTinyAudio()
  let worker: Worker | undefined
  let pending: { key: string; samples: Promise<Samples> } | undefined
  let clip: Mark[] | undefined
  let afterClip: number | undefined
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
      const pack = useVoicePack(settings.voiceURI)
      thread.postMessage({
        root: voiceRoot, cacheName: voiceCache, text,
        trained: pack.trained ? { root: pack.root, cacheName: pack.cacheName } : undefined,
        voice: settings.voiceURI === 'tinyvoca:female' ? 1 : 0,
        rate: settings.rate, pitch: settings.pitch,
      })
    })
  }

  function pause(resume?: () => void) {
    serial++
    pending = undefined
    abort?.()
    worker?.terminate()
    worker = undefined
    if (audio.ended()) clip = undefined
    if (clip) audio.pause(resume)
    else audio.stop()
  }

  function stop() {
    clip = undefined
    afterClip = undefined
    pause()
  }

  function play(lines: readonly { text: string }[], from: number, settings: ListeningSettings, callbacks: Playback, nextTitle?: string) {
    const id = ++serial
    const valid = () => id === serial && callbacks.allowed()
    const first = pending
    pending = undefined
    // 两段之间暂停时，下一句可能还没合成，续播游标不能退回已播完的句子。
    let next = afterClip ?? from
    let filling = false
    let failed = false
    let length = 0
    let marks: Mark[] = []
    let parts: Pcm[] = []

    function fail(message = '无法播放内置语音，请检查浏览器的音频权限或切换系统语音。') {
      if (id !== serial) return
      stop()
      callbacks.failed(message)
    }

    function listen(samples: Pcm[] | null) {
      const timeline = clip!
      let last = -1
      audio.play(samples, {
        progress(seconds) {
          if (!valid()) return
          // 后台可能合并 timeupdate；以实际播到的时间定位，避免逐句补写旧进度。
          let pos = timeline.length - 1
          while (pos > 0 && timeline[pos].seconds > seconds) pos--
          const index = timeline[pos].index
          if (last === index) return
          last = index
          callbacks.started(index)
        },
        ended() {
          if (id !== serial) return
          clip = undefined
          if (!valid()) return
          const finalIndex = timeline[timeline.length - 1].index
          if (last !== finalIndex) callbacks.started(finalIndex)
          callbacks.preparing?.(!parts.length && filling)
          advance()
        },
        interrupted: callbacks.interrupted,
        failed: fail,
      })
    }

    // 首句就绪就播。播放期间持续合成，换源时将已就绪的短句合为一段，不等待慢设备填满。
    function advance() {
      if (!valid()) return
      if (!clip && parts.length) {
        clip = marks
        afterClip = marks[marks.length - 1].index + 1
        const samples = parts
        marks = []
        parts = []
        length = 0
        try { listen(samples) } catch { fail(); return }
      }
      if (filling) return
      if (!failed && next < lines.length && length < bufferLimit) {
        void fill()
      } else if (!clip) {
        afterClip = undefined
        if (failed) fail('语音合成失败，请重试或切换系统语音。')
        else callbacks.ended()
      }
    }

    async function fill() {
      filling = true
      try {
        while (next < lines.length && length < bufferLimit) {
          const index = next++
          const text = lines[index].text
          const pcm = await (index === from && first?.key === text ? first.samples : render(text, settings))
          if (id !== serial) return
          if (!pcm) continue
          marks.push({ index, seconds: length / sampleRate })
          parts.push(pcm)
          length += pcm.length
          if (!clip) advance()
          if (id !== serial) return
        }
        // 提前合成下一章标题，跨章仍由播放器检查定时和完读状态。
        if (next === lines.length && nextTitle) {
          const samples = render(nextTitle, settings)
          void samples.catch(() => {})
          pending = { key: nextTitle, samples }
        }
      } catch {
        failed = true
      }
      if (id !== serial) return
      filling = false
      if (!clip) advance()
    }

    try {
      audio.prepare(fail)
      if (clip) listen(null)
      else if (!first) callbacks.preparing?.(true)
      advance()
    } catch { fail() }
  }

  return { play, pause, stop, checkPlayback: audio.checkPlayback }
}
