<script setup lang="ts">
import Icon from './Icon.vue'
import { useToasts } from '../../composables/toast'

const items = useToasts()
const iconMap: Record<string, string> = {
  success: 'check',
  error: 'warning',
  info: 'info',
  warning: 'warning'
}
</script>

<template>
  <Teleport to="#app-frame">
    <div class="toasts" role="status" aria-live="polite">
      <TransitionGroup name="toast">
        <div v-for="t in items" :key="t.id" class="toast" :class="t.type">
          <span class="ic"><Icon :name="iconMap[t.type]" :size="14" /></span>
          <span class="txt">{{ t.text }}</span>
        </div>
      </TransitionGroup>
    </div>
  </Teleport>
</template>

<style scoped>
.toasts {
  position: absolute;
  right: var(--s-6);
  /* 抬高到 68px：避开右栏状态台底部那枚「新增账号」主按钮 */
  bottom: 68px;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: var(--s-3);
  z-index: 2000;
  pointer-events: none;
}
.toast {
  display: flex;
  align-items: center;
  gap: var(--s-3);
  padding: 8px 12px;
  border-radius: var(--r-md);
  background: var(--bg-raised);
  box-shadow: var(--shadow-pop);
  font-size: var(--fs-sm);
  color: var(--text-1);
  max-width: 380px;
}
.ic {
  display: inline-flex;
  flex: none;
}
.success .ic {
  color: var(--success);
}
.error .ic {
  color: var(--danger);
}
.info .ic {
  color: var(--text-3);
}
.warning .ic {
  color: var(--warning);
}
.toast-enter-active,
.toast-leave-active {
  transition:
    opacity var(--dur-2) var(--ease-out),
    transform var(--dur-2) var(--ease-out);
}
.toast-enter-from,
.toast-leave-to {
  opacity: 0;
  transform: translateY(6px);
}
</style>
