import { nextTick, readonly, ref } from 'vue'

export type PlayerPanel = 'music-settings' | 'listening-settings' | 'reading-settings' | 'queue'

const activePanel = ref<PlayerPanel | null>(null)
let trigger: HTMLElement | null = null

function closePanel() {
  if (!activePanel.value) return
  activePanel.value = null
  const target = trigger
  void nextTick(() => {
    const destination = target?.isConnected ? target : document.querySelector<HTMLElement>('#main-content')
    destination?.focus({ preventScroll: true })
  })
}

function togglePanel(panel: PlayerPanel) {
  if (activePanel.value === panel) { closePanel(); return }
  trigger = document.activeElement instanceof HTMLElement ? document.activeElement : null
  activePanel.value = panel
}

export function usePlayerPanel() {
  return { activePanel: readonly(activePanel), togglePanel, closePanel }
}
