<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { Eye, EyeOff } from '@lucide/vue'
import { clearGithubToken, loadGithubToken, saveGithubToken } from '../../services/tokenStorage'
import AppInput from '../common/AppInput.vue'
import AppToast from '../common/AppToast.vue'

const tokenInput = ref('')
const showToken = ref(false)
const tokenStatus = ref<'unknown' | 'set' | 'empty'>('unknown')
const error = ref('')
const toast = ref<InstanceType<typeof AppToast>>()
const saveButton = ref<HTMLButtonElement>()

onMounted(() => {
  const result = loadGithubToken()
  if (result.ok) {
    tokenStatus.value = result.value ? 'set' : 'empty'
  } else {
    error.value = result.error
  }
})

function saveToken() {
  const value = tokenInput.value.trim()
  if (!value) {
    toast.value?.hide()
    error.value = '请输入 GitHub Token。'
    return
  }

  const result = saveGithubToken(value)
  if (!result.ok) {
    toast.value?.hide()
    error.value = result.error
    return
  }

  tokenStatus.value = 'set'
  tokenInput.value = ''
  showToken.value = false
  error.value = ''
  toast.value?.show('Token 已保存在当前浏览器。')
}

function clearToken(event: MouseEvent) {
  const result = clearGithubToken()
  if (!result.ok) {
    toast.value?.hide()
    error.value = result.error
    return
  }

  tokenStatus.value = 'empty'
  if (document.activeElement === event.currentTarget) saveButton.value?.focus({ preventScroll: true })
  tokenInput.value = ''
  showToken.value = false
  error.value = ''
  toast.value?.show('已清除本机 Token。')
}
</script>

<template>
  <form class="token-form" @submit.prevent="saveToken">
    <div class="token-heading-row">
      <label class="field-label" for="github-token-input">访问令牌</label>
      <span class="token-status" :class="{ 'token-status-set': tokenStatus === 'set' }">
        {{ tokenStatus === 'set' ? '已设置' : tokenStatus === 'empty' ? '未设置' : '状态未知' }}
      </span>
    </div>
    <div class="token-input-row">
      <AppInput
        id="github-token-input"
        v-model="tokenInput"
        class="token-input"
        :type="showToken ? 'text' : 'password'"
        :placeholder="tokenStatus === 'set' ? '输入新的 Token' : '输入 GitHub Token'"
        autocomplete="off"
        autocapitalize="none"
        :spellcheck="false"
        :aria-describedby="error ? 'token-description token-error' : 'token-description'"
      />
      <button
        class="button token-visibility icon-swap"
        type="button"
        :aria-label="showToken ? '隐藏输入的 Token' : '显示输入的 Token'"
        :aria-pressed="showToken"
        @click="showToken = !showToken"
      >
        <EyeOff v-if="showToken" :size="18" aria-hidden="true" />
        <Eye v-else :size="18" aria-hidden="true" />
      </button>
    </div>
    <p id="token-description" class="token-description">
      Token 仅保存在当前浏览器。保存后，访问 GitHub 仓库、书籍、封面、歌单、音频和歌词都会使用此令牌。
    </p>
    <div class="token-actions">
      <button
        class="button"
        type="button"
        :disabled="tokenStatus === 'empty'"
        @click="clearToken"
      >
        清除 Token
      </button>
      <button ref="saveButton" class="button button-primary" type="submit">{{ tokenStatus === 'set' ? '替换 Token' : '保存 Token' }}</button>
    </div>
    <p v-if="error" id="token-error" class="token-feedback" role="alert">{{ error }}</p>
    <AppToast ref="toast" success />
  </form>
</template>

<style scoped src="./TokenSettings.css"></style>
