<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import BInput from '../base/BInput.vue'
import BButton from '../base/BButton.vue'
import Icon from '../base/Icon.vue'
import WindowControls from '../base/WindowControls.vue'
import PrismBg from './PrismBg.vue'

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
  <div class="prism-setup">
    <PrismBg />

    <div class="dragbar">
      <span class="tag mono">PRISM // SETUP</span>
      <WindowControls />
    </div>

    <div class="passcard">
      <div class="pc-head">
        <span class="pc-badge"><Icon name="logo" :size="20" /></span>
        <span class="pc-mono mono">INITIALIZE VAULT</span>
      </div>

      <h1 class="title">创建棱镜加密库</h1>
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
  </div>
</template>

<style scoped>
.prism-setup {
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
.passcard {
  position: relative;
  z-index: 1;
  width: 380px;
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
  gap: 10px;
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
  border-radius: 999px;
}
.strength-text {
  font-size: 11px;
  width: 26px;
  text-align: right;
}
.fail {
  font-size: var(--fs-meta);
  color: var(--danger);
  text-align: center;
}
</style>
