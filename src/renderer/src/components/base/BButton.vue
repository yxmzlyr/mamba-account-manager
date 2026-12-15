<script setup lang="ts">
withDefaults(
  defineProps<{
    variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'soft'
    size?: 'sm' | 'md' | 'lg'
    block?: boolean
    loading?: boolean
    disabled?: boolean
  }>(),
  { variant: 'primary', size: 'md' }
)
</script>

<template>
  <button
    class="bbtn"
    :class="[variant, size, { block, loading }]"
    :disabled="disabled || loading"
    type="button"
  >
    <span v-if="loading" class="spinner" />
    <span class="content"><slot /></span>
  </button>
</template>

<style scoped>
.bbtn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--s-3);
  border-radius: var(--r-sm);
  font-weight: 500;
  font-size: var(--fs-sm);
  line-height: 1;
  letter-spacing: 0.01em;
  white-space: nowrap;
  flex: none;
  transition:
    background-color var(--dur-1) var(--ease-out),
    border-color var(--dur-1) var(--ease-out),
    color var(--dur-1) var(--ease-out);
}
.bbtn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}
.bbtn.block {
  width: 100%;
}
.content {
  display: inline-flex;
  align-items: center;
  gap: var(--s-3);
}

.sm {
  height: 28px;
  padding: 0 10px;
  font-size: var(--fs-meta);
}
.md {
  height: 34px;
  padding: 0 14px;
}
.lg {
  height: 40px;
  padding: 0 18px;
  font-size: var(--fs-base);
}

/* 主按钮：铜底 + 深暖棕字。全站铜色的主要落点。 */
.primary {
  background: var(--copper);
  color: var(--text-invert);
  font-weight: 500;
}
.primary:hover:not(:disabled) {
  background: var(--copper-hover);
}
.primary:active:not(:disabled) {
  background: var(--copper-active);
}

.secondary {
  background: var(--bg-surface);
  color: var(--text-1);
  border: 1px solid var(--line-strong);
}
.secondary:hover:not(:disabled) {
  border-color: var(--line-emphasis);
  background: var(--bg-raised);
}

.ghost {
  background: transparent;
  color: var(--text-2);
}
.ghost:hover:not(:disabled) {
  background: var(--bg-hover);
  color: var(--text-1);
}

.danger {
  background: transparent;
  color: var(--danger);
  border: 1px solid var(--danger-line);
}
.danger:hover:not(:disabled) {
  background: var(--danger-soft);
}

.soft {
  background: var(--copper-soft);
  color: var(--copper-text);
}
.soft:hover:not(:disabled) {
  background: var(--copper-soft-hover);
}

.spinner {
  width: 13px;
  height: 13px;
  border: 1.5px solid currentColor;
  border-top-color: transparent;
  border-radius: 50%;
  animation: spin 0.7s linear infinite;
}
@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}
</style>
