<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import BInput from '../base/BInput.vue'
import BButton from '../base/BButton.vue'
import Icon from '../base/Icon.vue'
import WindowControls from '../base/WindowControls.vue'
import { effectiveTheme, toggleStudioTheme } from '../../composables/ui'

const emit = defineEmits<{ (e: 'done'): void }>()

const MIN_LEN = 8
const LABELS = ['', '弱', '一般', '良好', '很强']
const COLORS = ['', 'var(--danger)', 'var(--warning)', 'var(--info)', 'var(--success)']

const password = ref('')
const confirm = ref('')
const submitting = ref(false)
const level = ref(0)
const failMsg = ref('')

let query = 0
watch(password, async (p) => {
  const token = ++query
  if (!p) {
    level.value = 0
    return
  }
  const l = await window.api.passwordStrength(p).catch(() => 1)
  if (token === query) level.value = Math.min(4, Math.max(1, l))
})

const levels = computed(() => (password.value ? level.value : 0))
const levelLabel = computed(() => LABELS[levels.value] ?? '')
const levelColor = computed(() => COLORS[levels.value] ?? 'var(--text-4)')

const pwError = computed(() =>
  password.value && password.value.length < MIN_LEN ? `主密码至少 ${MIN_LEN} 位` : ''
)
const confirmError = computed(() =>
  confirm.value.length >= MIN_LEN && password.value !== confirm.value ? '两次输入不一致' : ''
)
const valid = computed(
  () => password.value.length >= MIN_LEN && password.value === confirm.value
)

async function submit(): Promise<void> {
  if (submitting.value || !valid.value) return
  failMsg.value = ''
  submitting.value = true
  try {
    await window.api.setupVault(password.value)
    emit('done')
  } catch {
    failMsg.value = '创建失败，请重试'
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <div class="screen">
    <div class="dragbar">
      <button
        class="theme-btn"
        type="button"
        :title="effectiveTheme === 'dark' ? '切换浅色' : '切换暗色'"
        aria-label="切换明暗主题"
        @click="toggleStudioTheme"
      >
        <Icon :name="effectiveTheme === 'dark' ? 'sun' : 'moon'" :size="15" />
      </button>
      <WindowControls />
    </div>

    <div class="center">
      <div class="card">
        <div class="logo-badge">
          <Icon name="logo" :size="22" />
        </div>
        <h1 class="title">创建账号库</h1>
        <p class="desc">主密码用于加密整个账号库，无法找回，请务必记住</p>

        <div class="form">
          <BInput
            v-model="password"
            type="password"
            monospace
            placeholder="主密码"
            :error="pwError || undefined"
            autofocus
            @enter="submit"
          />

          <div class="strength" :class="{ idle: !password }">
            <div class="bars">
              <span
                v-for="i in 4"
                :key="i"
                class="bar"
                :style="{ background: i <= levels ? levelColor : 'var(--line)' }"
              />
            </div>
            <span class="strength-text mono" :style="{ color: levelColor }">{{ levelLabel }}</span>
          </div>

          <BInput
            v-model="confirm"
            type="password"
            monospace
            placeholder="确认主密码"
            :error="confirmError || undefined"
            @enter="submit"
          />

          <BButton
            variant="primary"
            size="lg"
            block
            :loading="submitting"
            :disabled="!valid"
            @click="submit"
          >
            创建账号库
          </BButton>
          <p v-if="failMsg" class="fail">{{ failMsg }}</p>
        </div>
      </div>

      <p class="foot mono">AES-256-GCM · scrypt · 仅本地存储</p>
    </div>
  </div>
</template>

<style scoped>
.screen {
  position: relative;
  height: 100%;
  width: 100%;
  background: var(--bg-void);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
}
.dragbar {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 36px;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 4px;
  -webkit-app-region: drag;
  z-index: 2;
}
.theme-btn {
  width: 32px;
  height: 28px;
  border-radius: var(--r-sm);
  color: var(--text-3);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  -webkit-app-region: no-drag;
}
.theme-btn:hover {
  background: var(--bg-hover);
  color: var(--text-1);
}
.center {
  width: 380px;
  max-width: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 20px;
}
.card {
  width: 100%;
  padding: 28px 26px;
  border-radius: var(--r-lg);
  background: var(--bg-panel);
  box-shadow: var(--shadow-pop);
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
}
.logo-badge {
  width: 44px;
  height: 44px;
  border-radius: var(--r-md);
  background: var(--copper-soft);
  color: var(--copper);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 14px;
}
.title {
  font-size: var(--fs-xl);
  font-weight: 600;
  color: var(--text-1);
}
.desc {
  margin-top: 4px;
  font-size: var(--fs-sm);
  color: var(--text-3);
}
.form {
  width: 100%;
  margin-top: 20px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  text-align: left;
}
.strength {
  display: flex;
  align-items: center;
  gap: 8px;
  height: 12px;
}
.strength.idle {
  visibility: hidden;
}
.bars {
  display: flex;
  gap: 4px;
  flex: 1;
}
.bar {
  flex: 1;
  height: 3px;
  border-radius: var(--r-xs);
}
.strength-text {
  font-size: var(--fs-micro);
  width: 26px;
  text-align: right;
  line-height: 1;
}
.fail {
  font-size: var(--fs-meta);
  color: var(--danger);
  text-align: center;
}
.foot {
  font-size: var(--fs-micro);
  color: var(--text-4);
}
</style>
