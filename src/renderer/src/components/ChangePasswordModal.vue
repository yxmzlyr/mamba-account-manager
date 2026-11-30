<script setup lang="ts">
import { ref, computed, watch, onMounted } from 'vue'
import BModal from './base/BModal.vue'
import BInput from './base/BInput.vue'
import BButton from './base/BButton.vue'
import { toastSuccess } from '../composables/toast'

const emit = defineEmits<{ (e: 'close'): void }>()

const oldPwd = ref('')
const newPwd = ref('')
const confirmPwd = ref('')
const oldError = ref('')
const newError = ref('')
const confirmError = ref('')
const saving = ref(false)

/* ---------- 密码强度（4 段 3px） ---------- */
const strength = ref(0)
let seq = 0

async function refreshStrength(): Promise<void> {
  const n = ++seq
  if (!newPwd.value) {
    strength.value = 0
    return
  }
  const s = await window.api.passwordStrength(newPwd.value)
  if (n === seq) strength.value = s
}

watch(newPwd, () => {
  newError.value = ''
  void refreshStrength()
})
watch(oldPwd, () => (oldError.value = ''))
watch(confirmPwd, () => (confirmError.value = ''))

const level = computed(() => Math.max(1, Math.min(4, strength.value)))
const levelText = computed(() => ['', '弱', '一般', '良好', '很强'][level.value])

onMounted(refreshStrength)

async function submit(): Promise<void> {
  oldError.value = ''
  newError.value = ''
  confirmError.value = ''
  if (newPwd.value.length < 8) {
    newError.value = '至少 8 位'
    return
  }
  if (newPwd.value !== confirmPwd.value) {
    confirmError.value = '两次输入不一致'
    return
  }
  saving.value = true
  try {
    const ok = await window.api.changePassword(oldPwd.value, newPwd.value)
    if (ok) {
      toastSuccess('主密码已修改')
      emit('close')
    } else {
      oldError.value = '当前主密码不正确'
    }
  } catch {
    oldError.value = '修改失败，请重试'
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <BModal title="修改主密码" :width="420" hint="修改后旧备份文件仍需用旧主密码打开" @close="emit('close')">
    <div class="form">
      <BInput
        v-model="oldPwd"
        type="password"
        label="当前主密码"
        :error="oldError || undefined"
        autofocus
        @enter="submit"
      />

      <div class="new">
        <BInput
          v-model="newPwd"
          type="password"
          label="新主密码"
          placeholder="至少 8 位"
          :error="newError || undefined"
          @enter="submit"
        />
        <div v-if="newPwd" class="meter">
          <div class="bars">
            <span v-for="i in 4" :key="i" class="bar" :class="[`lv${level}`, { on: i <= level }]" />
          </div>
          <span class="meter-text mono">{{ levelText }}</span>
        </div>
      </div>

      <BInput
        v-model="confirmPwd"
        type="password"
        label="确认新密码"
        :error="confirmError || undefined"
        @enter="submit"
      />
    </div>

    <template #footer>
      <BButton variant="ghost" @click="emit('close')">取消</BButton>
      <BButton :loading="saving" @click="submit">确认修改</BButton>
    </template>
  </BModal>
</template>

<style scoped>
.form {
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.new {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.meter {
  display: flex;
  align-items: center;
  gap: 8px;
}
.bars {
  flex: 1;
  display: flex;
  gap: 4px;
}
.bar {
  flex: 1;
  height: 3px;
  border-radius: 2px;
  background: var(--line);
  transition: background-color var(--dur-2) var(--ease-out);
}
.bar.on.lv1 {
  background: var(--danger);
}
.bar.on.lv2 {
  background: var(--warning);
}
.bar.on.lv3 {
  background: var(--info);
}
.bar.on.lv4 {
  background: var(--success);
}
.meter-text {
  flex: none;
  width: 26px;
  text-align: right;
  font-size: var(--fs-micro);
  color: var(--text-3);
}
</style>
