<script setup lang="ts">
import { ref, watch } from 'vue'
import BInput from '../base/BInput.vue'
import BButton from '../base/BButton.vue'
import Icon from '../base/Icon.vue'
import WindowControls from '../base/WindowControls.vue'
import { unlock } from '../../composables/store'
import { useClock } from '../../composables/clock'
import { effectiveTheme, toggleStudioTheme } from '../../composables/ui'

const emit = defineEmits<{ (e: 'unlocked'): void }>()

const { time, date } = useClock()
const password = ref('')
const error = ref('')
const submitting = ref(false)
const attempts = ref(0)

watch(password, () => {
  if (error.value) error.value = ''
})

async function submit(): Promise<void> {
  if (submitting.value || !password.value) return
  error.value = ''
  submitting.value = true
  try {
    const ok = await unlock(password.value)
    if (ok) {
      password.value = ''
      attempts.value = 0
      emit('unlocked')
    } else {
      attempts.value++
      error.value = '主密码不正确'
    }
  } catch {
    attempts.value++
    error.value = '主密码不正确'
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
      <div class="clock-box">
        <div class="clock mono">{{ time }}</div>
        <div class="date">{{ date }}</div>
      </div>

      <div class="card">
        <div class="logo-badge">
          <Icon name="logo" :size="22" />
        </div>
        <h1 class="title">账号管理器</h1>
        <p class="desc">输入主密码以解锁加密库</p>

        <div class="form">
          <BInput
            v-model="password"
            type="password"
            monospace
            placeholder="主密码"
            :error="error || undefined"
            autofocus
            @enter="submit"
          />
          <BButton
            variant="primary"
            size="lg"
            block
            :loading="submitting"
            :disabled="!password"
            @click="submit"
          >
            解锁账号库
          </BButton>
        </div>

        <p v-if="attempts > 1" class="attempts mono">第 {{ attempts }} 次尝试</p>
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
.clock-box {
  text-align: center;
}
.clock {
  font-size: 40px;
  font-weight: 500;
  line-height: 1;
  color: var(--text-1);
}
.date {
  margin-top: 6px;
  font-size: var(--fs-sm);
  color: var(--text-3);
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
  gap: 12px;
  text-align: left;
}
.attempts {
  margin-top: 12px;
  font-size: var(--fs-micro);
  color: var(--text-4);
}
.foot {
  font-size: var(--fs-micro);
  color: var(--text-4);
}
</style>
