<script setup lang="ts">
import { ref, watch } from 'vue'
import BInput from '../base/BInput.vue'
import BButton from '../base/BButton.vue'
import Icon from '../base/Icon.vue'
import WindowControls from '../base/WindowControls.vue'
import PrismBg from './PrismBg.vue'
import { unlock } from '../../composables/store'
import { useClock } from '../../composables/clock'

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
  <div class="prism-lock">
    <PrismBg />

    <div class="dragbar">
      <span class="tag mono">PRISM // LOCKED</span>
      <WindowControls />
    </div>

    <div class="center">
      <div class="clock-box">
        <div class="clock mono">{{ time }}</div>
        <div class="date">{{ date }}</div>
      </div>

      <div class="passcard">
        <div class="pc-head">
          <span class="pc-badge"><Icon name="logo" :size="20" /></span>
          <span class="pc-mono mono">PASSKEY VAULT</span>
        </div>

        <h1 class="title">验证主密码</h1>
        <p class="desc">解锁本地 AES-256-GCM 加密棱镜库</p>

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
            解锁通行证库
          </BButton>
        </div>

        <p v-if="attempts > 1" class="attempts mono">第 {{ attempts }} 次尝试</p>
      </div>
    </div>
  </div>
</template>

<style scoped>
.prism-lock {
  position: relative;
  height: 100%;
  width: 100%;
  background: var(--bg-app);
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
}
.dragbar {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 38px;
  padding: 0 0 0 18px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  -webkit-app-region: drag;
  z-index: 2;
}
.tag {
  font-size: 11px;
  letter-spacing: 0.14em;
  color: var(--text-3);
}
.center {
  position: relative;
  z-index: 1;
  width: 380px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 20px;
}
.clock-box {
  text-align: center;
}
.clock {
  font-size: 42px;
  font-weight: 500;
  line-height: 1;
  color: var(--text-1);
}
.date {
  margin-top: 6px;
  font-size: var(--fs-sm);
  color: var(--text-3);
}
.passcard {
  width: 100%;
  padding: 26px;
  border-radius: 18px;
  background: linear-gradient(145deg, rgba(22, 26, 43, 0.86), rgba(12, 14, 23, 0.92));
  border: 1px solid var(--line-strong);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.18), var(--shadow-pop);
  backdrop-filter: blur(20px);
}
.pc-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 16px;
}
.pc-badge {
  width: 36px;
  height: 36px;
  border-radius: 10px;
  background: var(--copper-soft);
  border: 1px solid var(--copper-line);
  color: var(--copper);
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
.pc-mono {
  font-size: 10px;
  letter-spacing: 0.14em;
  color: var(--copper-text);
}
.title {
  font-size: var(--fs-xl);
  font-weight: 600;
  color: var(--text-1);
}
.desc {
  margin-top: 4px;
  font-size: var(--fs-meta);
  color: var(--text-3);
}
.form {
  margin-top: 18px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.attempts {
  margin-top: 12px;
  text-align: center;
  font-size: 11px;
  color: var(--text-4);
}
</style>
