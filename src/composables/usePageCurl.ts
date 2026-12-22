import { shallowRef, type CSSProperties } from 'vue'

// 沿斜折线裁开纸面，再把翻过的部分关于折线镜像。用同一条线定位卷边高光和投影。
function layers(width: number, height: number, step: number, progress: number, lean: number): CSSProperties[] {
  const bend = Math.sin(Math.PI * progress)
  const rise = Math.min(width * .7, height * .38) * bend * lean
  const middle = width * (step > 0 ? 1 - progress : progress)
  const top = middle + step * rise / 2
  const bottom = middle - step * rise / 2
  const slope = (top - bottom) / height
  const k = 2 / (1 + slope * slope)
  const edge = `${top}px 0, ${bottom}px 100%`
  const spine = step > 0 ? '0%' : '100%'
  const outside = step > 0 ? 'calc(100% + 40px)' : '-40px'
  const light = {
    '--fold': `translateX(${middle}px) rotate(${Math.atan(slope)}rad) scaleX(${step})`,
    '--shade': Math.min(1, bend * 4),
  }
  return [
    { zIndex: 1, clipPath: `polygon(${spine} 0, ${edge}, ${spine} 100%)` },
    { zIndex: 0, ...light },
    {
      zIndex: 2, ...light,
      clipPath: `polygon(${outside} -40px, ${edge}, ${outside} calc(100% + 40px))`,
      transform: `matrix(${1 - k}, ${-k * slope}, ${-k * slope}, ${k - 1}, ${k * top}, ${k * slope * top})`,
    },
  ]
}

export function usePageCurl() {
  const styles = shallowRef<CSSProperties[]>()
  let frame = 0
  let width = 0
  let height = 0
  let step = 1
  let progress = 0
  let initialLean = 0
  let lean = 0

  function draw(value: number) {
    styles.value = layers(width, height, step, value, lean)
  }

  function start(element: HTMLElement, direction: number, y: number) {
    width = element.clientWidth
    height = element.clientHeight
    step = direction
    progress = 0
    const origin = y / height - .5
    initialLean = Math.sign(origin || 1) * (.34 + 1.32 * Math.abs(origin))
    lean = initialLean
    draw(0)
  }

  function drag(dx: number, dy: number) {
    // 纸背上的点移动约两倍折线距离，折线跟随手势走一半。
    progress = Math.min(.5, Math.max(0, -step * dx / (2 * width)))
    lean = Math.max(-1, Math.min(1, initialLean - dy / height))
    if (!frame) frame = requestAnimationFrame(() => {
      frame = 0
      draw(progress)
    })
  }

  function settle(advance: boolean, finish: () => void) {
    cancelAnimationFrame(frame)
    const from = progress
    const to = advance ? 1 : 0
    const startTime = performance.now()
    const duration = 125 + Math.abs(to - from) * 205
    function tick(now: number) {
      const t = Math.max(0, (now - startTime) / duration)
      if (t >= 1) { finish(); return }
      const eased = from === 0 ? t * t * (3 - 2 * t) : 1 - (1 - t) ** 2
      draw(from + (to - from) * eased)
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
  }

  function reset() {
    cancelAnimationFrame(frame)
    frame = 0
    styles.value = undefined
  }

  return { styles, start, drag, settle, reset }
}
