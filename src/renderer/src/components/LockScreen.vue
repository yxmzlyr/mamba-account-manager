<script setup lang="ts">
import { ref, watch } from 'vue'
import BInput from './base/BInput.vue'
import BButton from './base/BButton.vue'
import WindowControls from './base/WindowControls.vue'
import { unlock } from '../composables/store'
import { useClock } from '../composables/clock'

const emit = defineEmits<{ (e: 'unlocked'): void }>()

const { time, date } = useClock()
const SHORTCUTS = [
  ['Ctrl K', '搜索账号'],
  ['Enter', '复制选中密码'],
  ['Ctrl N', '新增账号'],
  ['Ctrl L', '立即锁定']
]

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
      <WindowControls />
    </div>
    <div class="corner tl">账号管理器 / VAULT</div>
    <div class="corner bl">AES-256-GCM · 仅本地存储</div>
    <div v-if="attempts > 1" class="corner br">第 {{ attempts }} 次尝试</div>

    <div class="block">
      <h1 class="title">已锁定</h1>
      <p class="desc">输入主密码以解锁本地加密库</p>

      <div class="rule" />

      <BInput
        v-model="password"
        bare
        type="password"
        monospace
        placeholder="主密码"
        :error="error || undefined"
        autofocus
        @enter="submit"
      />

      <div class="actions">
        <BButton variant="primary" size="md" :loading="submitting" :disabled="!password" @click="submit">
          解锁
          <span class="arrow" aria-hidden="true">→</span>
        </BButton>
      </div>
    </div>

    <aside class="side" aria-hidden="true">
      <div class="clock mono">{{ time }}</div>
      <div class="date">{{ date }}</div>
      <dl class="facts">
        <div><dt>账号库</dt><dd>已加密</dd></div>
        <div><dt>算法</dt><dd class="mono">AES-256-GCM · scrypt</dd></div>
        <div><dt>存储</dt><dd>仅本机，不联网上传</dd></div>
      </dl>
      <div class="keys">
        <div v-for="k in SHORTCUTS" :key="k[0]" class="key-row">
          <kbd class="mono">{{ k[0] }}</kbd>
          <span>{{ k[1] }}</span>
        </div>
      </div>
    </aside>
  </div>
</template>

<style scoped>
.screen {
  position: relative;
  height: 100%;
  width: 100%;
  overflow: hidden;
  background: radial-gradient(120% 90% at 50% 42%, #0e0f12 0%, #08090b 100%);
}
.dragbar {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 36px;
  display: flex;
  justify-content: flex-end;
  -webkit-app-region: drag;
  z-index: 2;
}

.corner {
  position: absolute;
  font-family: var(--font-mono);
  font-size: var(--fs-micro);
  line-height: 1;
  letter-spacing: 0.16em;
  color: var(--text-4);
  white-space: nowrap;
}
.tl {
  left: 24px;
  top: 24px;
}
.bl {
  left: 24px;
  bottom: 24px;
  letter-spacing: 0.08em;
}
.br {
  right: 24px;
  bottom: 24px;
  letter-spacing: 0.08em;
}

.block {
  position: absolute;
  left: 12vw;
  top: 50%;
  width: 320px;
  transform: translateY(-46%);
}

.title {
  font-size: var(--fs-display);
  font-weight: 600;
  line-height: var(--lh-tight);
  color: var(--text-1);
}
.desc {
  margin-top: var(--s-4);
  font-size: var(--fs-sm);
  color: var(--text-3);
}

.rule {
  width: 32px;
  height: 1px;
  margin: 22px 0;
  background: var(--copper-line);
}

.actions {
  margin-top: var(--s-7);
  display: flex;
  justify-content: flex-end;
}
.arrow {
  font-family: var(--font-mono);
  font-size: var(--fs-meta);
}

/* 错误只改底线颜色；不使用抖动、Toast 或整屏变色 */
.side {
  position: absolute;
  right: 12vw;
  top: 50%;
  width: 260px;
  transform: translateY(-50%);
  padding-left: 28px;
  border-left: 1px solid var(--line);
}
.clock {
  font-size: 44px;
  font-weight: 300;
  line-height: 1;
  letter-spacing: 0.02em;
  color: var(--text-2);
}
.date {
  margin-top: 10px;
  font-size: var(--fs-sm);
  color: var(--text-3);
}
.facts {
  margin-top: 28px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.facts div {
  display: flex;
  gap: 12px;
  font-size: var(--fs-meta);
}
.facts dt {
  width: 48px;
  flex: none;
  color: var(--text-4);
}
.facts dd {
  color: var(--text-2);
}
.keys {
  margin-top: 24px;
  padding-top: 18px;
  border-top: 1px solid var(--line);
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.key-row {
  display: flex;
  align-items: center;
  gap: 12px;
  font-size: var(--fs-meta);
  color: var(--text-3);
}
.key-row kbd {
  min-width: 56px;
  font-size: var(--fs-micro);
  color: var(--text-2);
}
@media (max-width: 1000px) {
  .side {
    display: none;
  }
}
.screen :deep(.bare.error .field) {
  border-bottom-color: var(--danger);
}
.screen :deep(.bare.error .field:focus-within) {
  border-bottom-color: var(--danger);
}
</style>
