<script setup lang="ts">
import { computed, nextTick, onMounted, ref } from 'vue'
import { CircleCheck, Eye, EyeOff } from '@lucide/vue'
import { clearGithubToken, loadGithubToken, saveGithubToken } from '../../services/tokenStorage'
import AppDialog from '../common/AppDialog.vue'
import AppInput from '../common/AppInput.vue'
import AppToast from '../common/AppToast.vue'
import IconButton from '../common/IconButton.vue'

type TokenAction = 'edit' | 'clear'
const hasToken = ref(false)
const loadError = ref('')
const action = ref<TokenAction | null>(null)
const tokenInput = ref('')
const showToken = ref(false)
const error = ref('')
const toast = ref<InstanceType<typeof AppToast>>()
const editButton = ref<HTMLButtonElement>()
const editLabel = computed(() => hasToken.value ? '替换 Token' : '导入 Token')

onMounted(() => {
  const result = loadGithubToken()
  if (result.ok) hasToken.value = !!result.value
  else loadError.value = result.error
})

function openDialog(event: MouseEvent, type: TokenAction) {
  toast.value?.hide()
  if (event.currentTarget instanceof HTMLButtonElement) event.currentTarget.focus({ preventScroll: true })
  action.value = type
}

function closeDialog() {
  action.value = null
  tokenInput.value = ''
  showToken.value = false
  error.value = ''
}

async function submit() {
  const clearing = action.value === 'clear'
  const value = tokenInput.value.trim()
  if (!clearing && !value) {
    error.value = '请输入 GitHub Token。'
    return
  }

  const result = clearing ? clearGithubToken() : saveGithubToken(value)
  if (!result.ok) {
    error.value = result.error
    return
  }

  hasToken.value = !clearing
  loadError.value = ''
  closeDialog()
  await nextTick()
  if (clearing) editButton.value?.focus({ preventScroll: true })
  toast.value?.show(clearing ? 'Token 已清除' : 'Token 已保存')
}
</script>

<template>
  <div class="token-settings">
    <div class="token-summary" role="status">
      <strong>
        <CircleCheck v-if="hasToken" :size="16" aria-hidden="true" />
        {{ loadError ? '状态未知' : hasToken ? '已设置' : '未设置' }}
      </strong>
      <p v-if="!loadError">{{ hasToken ? '仅保存在当前浏览器' : '公开仓库可直接访问' }}</p>
    </div>
    <div class="token-actions">
      <button v-if="hasToken || loadError" class="button token-clear" type="button" aria-label="清除 Token"
        aria-haspopup="dialog" @click="openDialog($event, 'clear')">清除</button>
      <button ref="editButton" class="button button-primary" type="button" :aria-label="editLabel"
        aria-haspopup="dialog" @click="openDialog($event, 'edit')">
        {{ hasToken ? '替换' : '导入 Token' }}
      </button>
    </div>
    <p v-if="loadError" class="token-feedback" role="alert">{{ loadError }}</p>
    <AppDialog class="token-dialog" :open="!!action" :title="action === 'clear' ? '清除 Token？' : editLabel" @close="closeDialog">
      <form @submit.prevent="submit">
        <p v-if="action === 'clear'">清除后仍可访问 GitHub 公开仓库。</p>
        <template v-else>
          <AppInput id="github-token-input" v-model="tokenInput" class="token-input" aria-label="GitHub Token"
            :type="showToken ? 'text' : 'password'" :placeholder="hasToken ? '粘贴新的 Token' : '粘贴 GitHub Token'"
            autocomplete="off" autocapitalize="none" :spellcheck="false" :invalid="!!error && !tokenInput.trim()"
            :aria-describedby="error ? 'token-description token-error' : 'token-description'" @update:model-value="error = ''">
            <template #suffix>
              <IconButton plain class="token-visibility icon-swap" :label="showToken ? '隐藏输入的 Token' : '显示输入的 Token'"
                :aria-pressed="showToken" @pointerdown.prevent @click="showToken = !showToken">
                <EyeOff v-if="showToken" :size="18" aria-hidden="true" />
                <Eye v-else :size="18" aria-hidden="true" />
              </IconButton>
            </template>
          </AppInput>
          <p id="token-description" class="token-description">仅保存在当前浏览器，用于访问 GitHub。</p>
        </template>
        <p v-if="error" id="token-error" class="token-feedback" role="alert">{{ error }}</p>
        <div class="dialog-actions">
          <button class="button" type="button" @click="closeDialog">取消</button>
          <button class="button" :class="action === 'clear' ? 'button-danger' : 'button-primary'" type="submit">
            {{ action === 'clear' ? '清除' : hasToken ? '替换' : '保存' }}
          </button>
        </div>
      </form>
    </AppDialog>
    <AppToast ref="toast" success />
  </div>
</template>

<style scoped src="./TokenSettings.css"></style>
