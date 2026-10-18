import { readonly, ref } from 'vue'

const immersive = ref(false)

function toggle() {
  immersive.value = !immersive.value
}

function exit() {
  immersive.value = false
}

export function useReadingMode() {
  return { immersive: readonly(immersive), toggle, exit }
}
