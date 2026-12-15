<script setup lang="ts">
withDefaults(
  defineProps<{
    modelValue: boolean
    disabled?: boolean
  }>(),
  { disabled: false }
)

const emit = defineEmits<{ (e: 'update:modelValue', v: boolean): void }>()
</script>

<template>
  <button
    class="btoggle"
    :class="{ on: modelValue, disabled }"
    type="button"
    role="switch"
    :aria-checked="modelValue"
    :disabled="disabled"
    @click="emit('update:modelValue', !modelValue)"
  >
    <span class="knob" />
  </button>
</template>

<style scoped>
.btoggle {
  width: 38px;
  height: 22px;
  border-radius: var(--r-pill);
  background: var(--line-strong);
  position: relative;
  flex: none;
  transition: background-color var(--dur-2) var(--ease-out);
}
.btoggle.on {
  background: var(--copper);
}
.btoggle.disabled {
  opacity: 0.45;
  cursor: not-allowed;
}
.knob {
  position: absolute;
  top: 3px;
  left: 3px;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: var(--toggle-knob);
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.18);
  transition:
    transform var(--dur-2) var(--ease-out),
    background-color var(--dur-2) var(--ease-out);
}
.btoggle.on .knob {
  transform: translateX(16px);
  background: var(--toggle-knob-on);
}
</style>
