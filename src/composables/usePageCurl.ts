import { shallowRef, type CSSProperties } from 'vue'

// 将纸页绕折线卷成半圆。纸背按圆弧分带投影，越接近卷边，文字压缩得越窄。
const angles = [0, .45, 1, Math.PI / 2]
const clamp = (value: number, min = 0, max = 1) => Math.min(max, Math.max(min, value))

// 水平拖动时纸页卷得宽，斜向拖动时收紧为三角形的页角。
function radiusRatio(slope: number) {
  return .06 + .76 / (1 + (slope / .22) ** 2)
}

// 从手指拉出的距离反推折线位置，补偿纸角沿圆弧转过后在屏幕上的缩短量。
function foldProgress(pull: number, slope: number) {
  const radius = radiusRatio(slope)
  const arc = radius * Math.PI / 2
  const distance = 1 + radius - arc
  const projected = distance < arc ? arc - radius * Math.cos(distance / radius) : distance
  return clamp(pull * (1 + slope * slope) / (distance + projected))
}

function layers(width: number, height: number, step: number, progress: number, slope: number) {
  const nx = 1 / Math.hypot(1, slope)
  const ny = slope * nx
  const depth = width * progress * nx
  const radius = Math.max(.01, depth * radiusRatio(slope))
  const arc = radius * Math.PI / 2
  const edge = width * (1 - progress) + Math.max(0, slope * height)
  const axis = edge * nx + arc - radius
  const angle = Math.atan(slope)
  const shade = Math.min(1, progress * 9, (1 - progress + Math.abs(slope)) * 10)
  const fold = (x: number) => `translateX(${x}px) rotate(${angle}rad)`

  // 折线两端与纸张边界相交处也沿圆弧收拢，避免纸角在屏幕上下边缘被直线切断。
  function silhouette(side: -1 | 1) {
    const outline: string[] = []
    const corners = [[0, 0], [width, 0], [width, height], [0, height]]
    for (let i = 0; i < corners.length; i++) {
      const [x, y] = corners[i]
      const [u, v] = corners[(i + 1) % corners.length]
      const start = side * (nx * x + ny * y - axis)
      const end = side * (nx * u + ny * v - axis)
      function point(t: number, d: number) {
        const projected = d < arc ? radius * Math.cos(d / radius) - arc : -d
        const shift = projected - side * d
        outline.push(`${x + (u - x) * t + nx * shift}px ${y + (v - y) * t + ny * shift}px`)
      }
      if (start >= 0) point(0, start)
      if (start === end) continue
      for (let j = 0; j < angles.length; j++) {
        const d = radius * angles[start < end ? j : angles.length - 1 - j]
        const t = (d - start) / (end - start)
        if (t > 0 && t < 1) point(t, d)
      }
    }
    return outline.length < 3 ? 'inset(50%)' : `polygon(${outline.join(',')})`
  }

  const front = { zIndex: 1, clipPath: silhouette(-1) }
  const under = {
    zIndex: 0, '--fold': fold(edge), '--shade': shade,
    '--shadow-width': `${Math.min(width * .17, 12 + radius * .42)}px`,
  }
  // 书脊固定在左侧。回翻时，上一页的正面和纸背从左侧一起铺回当前页上方。
  const result: CSSProperties[] = step > 0 ? [front, under] : [under, front]
  for (let i = 0; i < angles.length; i++) {
    const start = radius * angles[i]
    if (start > depth + radius - arc) {
      result.push({ visibility: 'hidden' })
      continue
    }
    const flat = i === angles.length - 1
    const end = flat ? width * 2 + height : radius * angles[i + 1]
    const offset = radius * Math.cos(angles[i]) - arc
    const scale = flat ? 1
      : radius * (Math.cos(angles[i]) - Math.cos(angles[i + 1])) / (end - start)
    const k = 1 + scale
    const shift = k * axis + offset + scale * start
    // 每段之间轻微重叠，避免移动端裁切抗锯齿留下亮线。
    const left = (axis + start - .8 / scale) / nx
    const right = (axis + end) / nx
    const band = (x: number, y: number) => `${x - slope * y}px ${y}px`
    result.push({
      zIndex: 2,
      clipPath: `polygon(${band(left, 0)}, ${band(right, 0)}, ${band(right, height)}, ${band(left, height)})`,
      transform: `matrix(${1 - k * nx * nx},${-k * nx * ny},${-k * nx * ny},${1 - k * ny * ny},${shift * nx},${shift * ny})`,
      '--fold': fold(axis / nx), '--shade': shade, '--arc': `${Math.max(26, arc)}px`,
    })
  }
  return { sheets: result, shadow: { '--outline': silhouette(1), opacity: shade } }
}

export function usePageCurl() {
  const styles = shallowRef<ReturnType<typeof layers>>()
  let frame = 0
  let width = 0
  let height = 0
  let step = 1
  let progress = 0
  let initialLean = 0
  let inset = 0
  let lean = 0
  let speed = 0
  let lastX = 0
  let lastTime = 0

  function draw(value: number, slope: number) {
    styles.value = layers(width, height, step, value, slope)
  }

  function start(element: HTMLElement, direction: number, y: number, x?: number) {
    width = element.clientWidth
    height = element.clientHeight
    step = direction
    progress = step > 0 ? 0 : 1
    const origin = clamp(y / height) * 2 - 1
    inset = x === undefined ? 0 : clamp(1 - x / width, 0, .2)
    initialLean = Math.sign(origin) * Math.max(0, Math.abs(origin) - .16) * .18
    lean = lastX = speed = 0
    lastTime = performance.now()
    draw(progress, 0)
  }

  function drag(dx: number, dy: number) {
    const x = clamp(-step * dx, 0, width)
    const now = performance.now()
    speed = (x - lastX) / Math.max(12, now - lastTime)
    lastTime = now
    lastX = x
    const travel = x / width
    const tilt = initialLean - dy / Math.max(width * .55, x)
    if (step > 0) {
      lean = clamp(tilt, -1, 1) * Math.min(1, travel * 3)
      progress = foldProgress(travel + inset * Math.min(1, Math.abs(lean), travel * 2), lean)
    } else {
      // 回翻时手指带动的是卷边，限制另一端的位移，避免刚起手就铺开整页。
      lean = clamp(tilt, -x / height, x / height)
      progress = 1 - travel
    }
    if (!frame) frame = requestAnimationFrame(() => {
      frame = 0
      draw(progress, lean)
    })
  }

  function settle(advance: boolean, finish: () => void) {
    cancelAnimationFrame(frame)
    const from = progress
    const to = advance === (step > 0) ? 1 : 0
    const startTime = performance.now()
    const velocity = startTime - lastTime < 90 ? clamp((advance ? speed : -speed) / 1.6) : 0
    const remaining = Math.min(1, Math.abs(to - from) + to * Math.abs(lean) * height / width)
    const duration = (118 + remaining * 200) * (1 - .32 * velocity)
    const tap = lastX === 0 && advance
    function tick(now: number) {
      const t = Math.max(0, (now - startTime) / duration)
      if (t >= 1) { finish(); return }
      const eased = tap ? t * t * (3 - 2 * t) : 1 - (1 - t) ** (2 + velocity)
      const slope = tap ? initialLean * Math.sin(Math.PI * eased) : lean * (1 - eased)
      draw(from + (to - from) * eased, slope)
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
  }

  function reset() {
    cancelAnimationFrame(frame)
    frame = 0
    styles.value = undefined
  }

  return { styles, bandCount: angles.length, start, drag, settle, reset }
}
