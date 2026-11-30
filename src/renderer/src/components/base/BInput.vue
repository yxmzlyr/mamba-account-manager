<script setup lang="ts">
import { ref, computed } from 'vue'
import Icon from './Icon.vue'

const props = withDefaults(
  defineProps<{
    modelValue: string
    label?: string
    placeholder?: string
    type?: 'text' | 'password'
    icon?: string
    error?: string
    disabled?: boolean
    autofocus?: boolean
    monospace?: boolean
    /** 无外框的裸样式，用于锁屏/内嵌行 */
    bare?: boolean
  }>(),
  { type: 'text' }
)

const emit = defineEmits<{
  (e: 'update:modelValue', v: string): void
  (e: 'enter'): void
}>()

const reveal = ref(false)
const inputType = computed(() => (props.type === 'password' && !reveal.value ? 'password' : 'text'))

function onInput(e: Event): void {
  emit('update:modelValue', (e.target as HTMLInputElement).value)
}
</script>

<template>
  <label class="binput" :class="{ error: !!error, disabled, bare }">
    <span v-if="label" class="label">{{ label }}</span>
    <div class="field">
      <span v-if="icon" class="lead"><Icon :name="icon" :size="15" /></span>
      <input
        :type="inputType"
        :value="modelValue"
        :placeholder="placeholder"
        :disabled="disabled"
        :autofocus="autofocus"
        :class="{ mono: monospace }"
        @input="onInput"
        @keydown.enter="emit('enter')"
      />
      <button
        v-if="type === 'password'"
        class="reveal"
        type="button"
        tabindex="-1"
        :aria-label="reveal ? '隐藏密码' : '显示密码'"
        @click="reveal = !reveal"
      >
        <Icon :name="reveal ? 'eye-off' : 'eye'" :size="15" />
      </button>
    </div>
    <span v-if="error" class="msg">{{ error }}</span>
  </label>
</template>

<style scoped>
.binput {
  display: flex;
  flex-direction: column;
  gap: var(--s-3);
  min-width: 0;
}
.label {
  font-size: var(--fs-meta);
  line-height: 1;
  color: var(--text-3);
}
.field {
  display: flex;
  align-items: center;
  gap: var(--s-3);
  height: 34px;
  padding: 0 10px;
  background: var(--bg-input);
  border: 1px solid var(--line-strong);
  border-radius: var(--r-sm);
  transition:
    border-color var(--dur-2) var(--ease-out),
    background-color var(--dur-2) var(--ease-out);
}
.field:focus-within {
  border-color: var(--copper);
}
.binput.error .field {
  border-color: var(--danger-line);
}
.binput.error .field:focus-within {
  border-color: var(--danger);
}
.binput.disabled .field {
  background: var(--bg-app);
  opacity: 0.55;
}
.lead {
  display: inline-flex;
  color: var(--text-3);
  flex: none;
}
input {
  flex: 1;
  min-width: 0;
  height: 100%;
  font-size: var(--fs-base);
  color: var(--text-1);
}
/* 焦点反馈由 .field 承担，输入框自身不再叠加 outline */
input:focus-visible {
  outline: none;
}
input::placeholder {
  color: var(--text-4);
}
.reveal {
  display: inline-flex;
  width: 24px;
  height: 24px;
  align-items: center;
  justify-content: center;
  color: var(--text-3);
  border-radius: var(--r-xs);
  flex: none;
  transition: color var(--dur-1) var(--ease-out);
}
.reveal:hover {
  color: var(--text-1);
}
.msg {
  font-size: var(--fs-meta);
  color: var(--danger);
}

/* 裸样式：只有一条底线 */
.bare .field {
  background: transparent;
  border: none;
  border-bottom: 1px solid var(--line-strong);
  border-radius: 0;
  height: 42px;
  padding: 0;
}
.bare .field:focus-within {
  border-bottom-color: var(--copper);
}
.bare input {
  font-size: var(--fs-lg);
}
</style>
