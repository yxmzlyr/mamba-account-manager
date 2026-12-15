<script setup lang="ts">
import { computed } from 'vue'
import Icon from './base/Icon.vue'
import BButton from './base/BButton.vue'
import { clipboardBar, clearClipboardNow, dismissClipboardBar } from '../composables/clipboard'

const progress = computed(() => {
  if (clipboardBar.cleared || clipboardBar.total <= 0) return 0
  return Math.max(0, Math.min(100, (clipboardBar.remaining / clipboardBar.total) * 100))
})
</script>

<template>
  <Transition name="fade">
    <div v-if="clipboardBar.visible" class="cbar" role="status" aria-live="polite">
      <span class="lead"><Icon name="lock" :size="14" /></span>

      <span v-if="clipboardBar.overlapped" class="msg warn">剪贴板已有新内容，未清空</span>
      <span v-else-if="clipboardBar.cleared" class="msg dim">剪贴板已清空</span>
      <span v-else class="msg">
        {{ clipboardBar.label }}已复制到剪贴板 ·
        <span class="mono num">{{ clipboardBar.remaining }}s</span> 后自动清空
      </span>

      <span class="right">
        <BButton variant="ghost" size="sm" class="clear-btn" @click="clearClipboardNow()">立即清空</BButton>
        <button class="close-btn" type="button" title="关闭" @click="dismissClipboardBar()">
          <Icon name="close" :size="13" />
        </button>
      </span>

      <span class="progress" :style="{ width: progress + '%' }" />
    </div>
  </Transition>
</template>

<style scoped>
.cbar {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 36px;
  z-index: 900;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 0 16px;
  background: var(--bg-raised);
  border-top: 1px solid var(--line-strong);
  overflow: hidden;
}
.lead {
  display: inline-flex;
  flex: none;
  color: var(--copper);
}
.msg {
  font-size: 12px;
  color: var(--text-2);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.msg.warn {
  color: var(--warning);
}
.msg.dim {
  color: var(--text-3);
}
.right {
  margin-left: auto;
  display: flex;
  align-items: center;
  gap: 4px;
  flex: none;
}
.cbar :deep(.clear-btn) {
  color: var(--copper-text);
}
.cbar :deep(.clear-btn:hover) {
  color: var(--copper-hover);
  background: transparent;
}
.close-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  border-radius: var(--r-xs);
  color: var(--text-3);
  transition:
    background-color var(--dur-1) var(--ease-out),
    color var(--dur-1) var(--ease-out);
}
.close-btn:hover {
  background: var(--bg-hover);
  color: var(--text-1);
}
.progress {
  position: absolute;
  left: 0;
  bottom: 0;
  height: 2px;
  background: var(--copper);
  transition: width 1s linear;
}
</style>
