import { onBeforeUnmount } from 'vue'

// 字体和人声列表共用长按、右键和键盘删除，滚动列表时取消长按。
export function useOptionPress(removable: () => boolean, select: () => void, remove: () => void) {
  let timer: number | undefined
  let held = false
  let origin = { x: 0, y: 0 }

  function cancelHold() {
    window.clearTimeout(timer)
    timer = undefined
  }

  function openRemoval(trigger: EventTarget | null) {
    held = true
    if (trigger instanceof HTMLElement) trigger.focus({ preventScroll: true })
    remove()
  }

  function press(event: PointerEvent) {
    if (!event.isPrimary || event.button !== 0) return
    cancelHold()
    held = false
    if (!removable()) return
    const trigger = event.currentTarget
    origin = { x: event.clientX, y: event.clientY }
    timer = window.setTimeout(() => openRemoval(trigger), 500)
  }

  function move(event: PointerEvent) {
    if (timer !== undefined && Math.hypot(origin.x - event.clientX, origin.y - event.clientY) > 9) cancelHold()
  }

  function click(event: MouseEvent) {
    cancelHold()
    if (!held || !event.detail) select()
  }

  function endTouch(event: TouchEvent) {
    // 长按后不让松手产生的点击落到新弹出的确认按钮上。
    if (held) event.preventDefault()
  }

  function requestRemove(event: Event) {
    if (!removable()) return
    event.preventDefault()
    cancelHold()
    openRemoval(event.currentTarget)
  }

  onBeforeUnmount(cancelHold)
  return { press, move, cancelHold, endTouch, click, requestRemove }
}
