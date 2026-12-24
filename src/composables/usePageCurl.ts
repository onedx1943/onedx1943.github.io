import { shallowRef, type CSSProperties } from 'vue'

// 将纸页绕折线卷成半圆。纸背按圆弧分带投影，越接近卷边，文字压缩得越窄。
const angles = [0, .45, 1, Math.PI / 2]
const pickupDuration = 118
const clamp = (value: number, min = 0, max = 1) => Math.min(max, Math.max(min, value))

// 水平拖动时纸页卷得宽，斜向拖动时收紧为三角形的页角。
function radiusRatio(slope: number) {
  return .06 + .76 / (1 + (slope / .22) ** 2)
}

// edge 是卷脊在纸页上下两端中更靠左的横坐标。
interface Fold { edge: number; slope: number; radius: number }

function roll(width: number, edge: number, slope: number): Fold {
  const radius = Math.min(edge, (width - edge) * radiusRatio(slope)) / Math.hypot(1, slope)
  return { edge, slope, radius }
}

function dragFold(width: number, height: number, step: number, originY: number, x: number, y: number): Fold {
  const pull = step > 0 ? width - x : x
  if (!pull) return roll(width, x, 0)
  const tilt = clamp(step * (originY - y) / Math.max(width * .55, pull), -1, 1) * Math.min(1, pull * 3 / width)
  const gap = tilt > 0 ? height - y : y
  if (step < 0) {
    // 回翻抓住的是上一页的卷脊。让直线经过触点，另一端不能越过书脊。
    const slope = tilt * x / Math.hypot(x, tilt * gap)
    return roll(width, x - Math.abs(slope) * gap, slope)
  }

  // 前翻抓住右边缘。沿拉动方向展开半圆弧，得到纸面开始弯曲处的镜像点。
  const offset = gap - Math.abs(tilt) * pull
  const arcRatio = Math.min(1, radiusRatio(tilt) * Math.PI / 2)
  const span = pull * (1 + arcRatio)
  const u = width - span
  const v = offset + Math.abs(tilt) * span
  // 以书脊同侧端点为圆心约束纸长。每次都从实际触点投影，拉回时不会卡在边界。
  const scale = Math.min(1, Math.hypot(width, offset) / Math.hypot(u, v))
  const dx = width - u * scale
  const dy = v * scale - offset
  const slope = Math.sign(tilt) * dy / dx
  const length = Math.hypot(dx, dy)
  const radius = length * arcRatio / (Math.PI * (1 + arcRatio))
  const edge = width - Math.abs(slope) * offset - (length / 2 - radius) * Math.hypot(1, slope)
  return { edge, slope, radius }
}

function layers(width: number, height: number, step: number, shape: Fold) {
  const { slope } = shape
  const nx = 1 / Math.hypot(1, slope)
  const ny = slope * nx
  const depth = (width - shape.edge) * nx
  const radius = Math.max(.01, shape.radius)
  const arc = radius * Math.PI / 2
  const edge = shape.edge + Math.max(0, slope * height)
  const axis = edge * nx + arc - radius
  const angle = Math.atan(slope)
  const progress = 1 - shape.edge / width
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
  let originY = 0
  let initialEdge = 0
  let pickupOffset = 0
  let startTime = 0
  let touch: { x: number; y: number } | undefined

  function draw(shape: Fold) {
    styles.value = layers(width, height, step, shape)
  }

  function start(element: HTMLElement, direction: number, y: number, x?: number) {
    width = element.clientWidth
    height = element.clientHeight
    step = direction
    originY = clamp(y, 0, height)
    initialEdge = step > 0 ? width : 0
    pickupOffset = x === undefined ? 0 : initialEdge - x
    startTime = performance.now()
    touch = undefined
    draw(roll(width, initialEdge, 0))
  }

  // 从页内起滑时，先把纸边卷到手指下。起卷期间目标随触点更新，到位后逐帧直接跟手。
  function position(now: number) {
    if (!touch) return roll(width, initialEdge, 0)
    const lag = pickupOffset * (1 - clamp((now - startTime) / pickupDuration)) ** 3
    return dragFold(width, height, step, originY, clamp(touch.x + lag, 0, width), clamp(touch.y, 0, height))
  }

  function follow(now: number) {
    draw(position(now))
    frame = pickupOffset && now - startTime < pickupDuration ? requestAnimationFrame(follow) : 0
  }

  function drag(x: number, y: number) {
    touch = { x, y }
    if (!frame) frame = requestAnimationFrame(follow)
  }

  function settle(advance: boolean, finish: () => void) {
    cancelAnimationFrame(frame)
    const released = performance.now()
    const from = position(released)
    const to = advance === (step > 0) ? 0 : width
    const remaining = Math.min(1, (Math.abs(to - from.edge) + Math.abs(from.slope) * height) / width)
    const duration = 118 + remaining * 200
    const tap = !touch
    const origin = originY / height * 2 - 1
    const initialLean = Math.sign(origin) * Math.max(0, Math.abs(origin) - .16) * .18
    function tick(now: number) {
      const t = Math.max(0, (now - released) / duration)
      if (t >= 1) { finish(); return }
      const eased = tap ? t * t * (3 - 2 * t) : 1 - (1 - t) ** 2
      const slope = tap ? initialLean * Math.sin(Math.PI * eased) : from.slope * (1 - eased)
      const shape = roll(width, from.edge + (to - from.edge) * eased, slope)
      if (!tap) shape.radius = from.radius * (1 - eased)
      draw(shape)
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
