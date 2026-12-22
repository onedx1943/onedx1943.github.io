<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { Eye, EyeOff, KeyRound } from '@lucide/vue'
import { clearGithubToken, loadGithubToken, saveGithubToken } from '../../services/tokenStorage'
import AppInput from '../common/AppInput.vue'

const tokenInput = ref('')
const showToken = ref(false)
const tokenStatus = ref<'unknown' | 'set' | 'empty'>('unknown')
const feedback = ref('')
const isError = ref(false)

onMounted(() => {
  const result = loadGithubToken()
  if (result.ok) {
    tokenStatus.value = result.value ? 'set' : 'empty'
  } else {
    feedback.value = result.error
    isError.value = true
  }
})

function saveToken() {
  const value = tokenInput.value.trim()
  if (!value) {
    feedback.value = '请先输入 GitHub Token。'
    isError.value = true
    return
  }

  const result = saveGithubToken(value)
  if (!result.ok) {
    feedback.value = result.error
    isError.value = true
    return
  }

  tokenStatus.value = 'set'
  tokenInput.value = ''
  showToken.value = false
  feedback.value = 'Token 已保存在当前浏览器。'
  isError.value = false
}

function clearToken() {
  const result = clearGithubToken()
  if (!result.ok) {
    feedback.value = result.error
    isError.value = true
    return
  }

  tokenStatus.value = 'empty'
  tokenInput.value = ''
  showToken.value = false
  feedback.value = '已清除当前浏览器保存的 Token。'
  isError.value = false
}
</script>

<template>
  <section class="token-panel" aria-labelledby="token-heading">
    <div class="token-heading-row">
      <div class="token-heading-icon"><KeyRound :size="19" aria-hidden="true" /></div>
      <div class="token-heading-copy">
        <h2 id="token-heading">GitHub Token</h2>
        <p>配置后，检查公开仓库、读取书籍及封面、同步歌单、下载音频和歌词都会使用 Token。</p>
      </div>
      <span class="token-status" :class="{ 'token-status-set': tokenStatus === 'set' }">
        {{ tokenStatus === 'set' ? '已设置' : tokenStatus === 'empty' ? '未设置' : '状态未知' }}
      </span>
    </div>

    <form class="token-form" @submit.prevent="saveToken">
      <label class="field-label" for="github-token-input">访问令牌</label>
      <div class="token-input-row">
        <AppInput
          id="github-token-input"
          v-model="tokenInput"
          class="token-input"
          :type="showToken ? 'text' : 'password'"
          :placeholder="tokenStatus === 'set' ? '输入新的 Token 以替换已保存的凭据' : '输入 GitHub Token'"
          autocomplete="off"
          autocapitalize="none"
          :spellcheck="false"
          aria-describedby="token-description"
        />
        <button
          class="button button-secondary token-visibility"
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
        Token 只保存在当前浏览器。
      </p>
      <div class="token-actions">
        <button class="button button-primary" type="submit">保存 Token</button>
        <button
          class="button button-secondary"
          type="button"
          :disabled="tokenStatus === 'empty'"
          @click="clearToken"
        >
          清除已保存的 Token
        </button>
      </div>
      <p class="token-feedback" :class="{ 'token-feedback-error': isError }" role="status" aria-live="polite">
        {{ feedback }}
      </p>
    </form>
  </section>
</template>

<style scoped src="./TokenSettings.css"></style>
