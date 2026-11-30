<script setup lang="ts">
defineProps<{
  modelValue: string
  label?: string
  placeholder?: string
  rows?: number
  error?: string
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', v: string): void
}>()

function onInput(e: Event): void {
  emit('update:modelValue', (e.target as HTMLTextAreaElement).value)
}
</script>

<template>
  <label class="btextarea" :class="{ error: !!error }">
    <span v-if="label" class="label">{{ label }}</span>
    <textarea
      :value="modelValue"
      :placeholder="placeholder"
      :rows="rows ?? 3"
      @input="onInput"
    />
    <span v-if="error" class="msg">{{ error }}</span>
  </label>
</template>

<style scoped>
.btextarea {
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
textarea {
  padding: 8px 10px;
  background: var(--bg-input);
  border: 1px solid var(--line-strong);
  border-radius: var(--r-sm);
  resize: vertical;
  min-height: 64px;
  font-size: var(--fs-sm);
  line-height: var(--lh-normal);
  color: var(--text-1);
  transition:
    border-color var(--dur-2) var(--ease-out),
    background-color var(--dur-2) var(--ease-out);
}
textarea:focus {
  border-color: var(--copper);
  outline: none;
}
.btextarea.error textarea {
  border-color: var(--danger-line);
}
.msg {
  font-size: var(--fs-meta);
  color: var(--danger);
}
</style>
