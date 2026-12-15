<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import BInput from './base/BInput.vue'
import BButton from './base/BButton.vue'
import WindowControls from './base/WindowControls.vue'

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
      <WindowControls />
    </div>
    <div class="corner tl">账号管理器 / SETUP</div>
    <div class="corner bl">AES-256-GCM · 仅本地存储</div>

    <div class="block">
      <h1 class="title">设置主密码</h1>
      <p class="desc">主密码用于加密整个账号库，无法找回，请务必记住</p>

      <div class="rule" />

      <div class="fields">
        <BInput
          v-model="password"
          bare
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
          bare
          type="password"
          monospace
          placeholder="确认主密码"
          :error="confirmError || undefined"
          @enter="submit"
        />
      </div>

      <div class="actions">
        <BButton
          variant="primary"
          size="md"
          :loading="submitting"
          :disabled="!valid"
          @click="submit"
        >
          创建账号库
          <span class="arrow" aria-hidden="true">→</span>
        </BButton>
      </div>
      <p v-if="failMsg" class="fail">{{ failMsg }}</p>
    </div>

    <aside class="side" aria-hidden="true">
      <div class="side-eyebrow mono">SECURITY SPEC</div>
      <dl class="facts">
        <div><dt>加密算法</dt><dd class="mono">AES-256-GCM</dd></div>
        <div><dt>密钥派生</dt><dd class="mono">scrypt</dd></div>
        <div><dt>存储方式</dt><dd>仅本机文件，不联网上传</dd></div>
      </dl>
      <ul class="tips">
        <li>主密码至少 8 位，建议混合大小写、数字与符号</li>
        <li>主密码不落盘、无法找回，请妥善保管</li>
        <li>建库后可随时在「备份」中导出加密副本</li>
      </ul>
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
  line-height: var(--lh-normal);
  color: var(--text-3);
}

.rule {
  width: 32px;
  height: 1px;
  margin: 22px 0;
  background: var(--copper-line);
}

.fields {
  display: flex;
  flex-direction: column;
  gap: var(--s-4);
}

.strength {
  display: flex;
  align-items: center;
  gap: var(--s-2);
  height: 12px;
}
.strength.idle {
  visibility: hidden;
}
.bars {
  display: flex;
  gap: var(--s-2);
  flex: 1;
}
.bar {
  flex: 1;
  height: 3px;
  border-radius: var(--r-xs);
  transition: background-color var(--dur-2) var(--ease-out);
}
.strength-text {
  font-size: var(--fs-micro);
  width: 26px;
  text-align: right;
  line-height: 1;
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
.fail {
  margin-top: var(--s-3);
  font-size: var(--fs-meta);
  text-align: right;
  color: var(--danger);
}

.screen :deep(.bare.error .field) {
  border-bottom-color: var(--danger);
}
.screen :deep(.bare.error .field:focus-within) {
  border-bottom-color: var(--danger);
}

.side {
  position: absolute;
  right: 12vw;
  top: 50%;
  width: 260px;
  transform: translateY(-50%);
  padding-left: 28px;
  border-left: 1px solid var(--line);
}
.side-eyebrow {
  font-size: var(--fs-micro);
  letter-spacing: 0.14em;
  color: var(--text-4);
}
.facts {
  margin-top: 18px;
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
  width: 60px;
  flex: none;
  color: var(--text-4);
}
.facts dd {
  color: var(--text-2);
}
.tips {
  margin-top: 22px;
  padding-top: 18px;
  border-top: 1px solid var(--line);
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 8px;
  font-size: var(--fs-meta);
  line-height: 1.55;
  color: var(--text-3);
}
.tips li {
  position: relative;
  padding-left: 12px;
}
.tips li::before {
  content: '·';
  position: absolute;
  left: 0;
  color: var(--copper-text);
}
@media (max-width: 1000px) {
  .side {
    display: none;
  }
}
</style>
