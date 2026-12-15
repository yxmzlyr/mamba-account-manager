<script setup lang="ts">
import { onMounted, onUnmounted } from 'vue'
import Icon from './Icon.vue'

withDefaults(
  defineProps<{
    title?: string
    width?: number
    closable?: boolean
    /** 副标题/说明，紧贴标题下方一行 */
    hint?: string
  }>(),
  { width: 480, closable: true }
)

const emit = defineEmits<{ (e: 'close'): void }>()

function onOverlay(e: MouseEvent): void {
  if (e.target === e.currentTarget) emit('close')
}

function onKey(e: KeyboardEvent): void {
  if (e.key === 'Escape') {
    e.stopPropagation()
    emit('close')
  }
}

onMounted(() => window.addEventListener('keydown', onKey, true))
onUnmounted(() => window.removeEventListener('keydown', onKey, true))
</script>

<template>
  <Teleport to="#app-frame">
    <div class="overlay" @mousedown.self="onOverlay">
      <div
        class="panel"
        :style="{ maxWidth: width + 'px' }"
        role="dialog"
        aria-modal="true"
        :aria-label="title"
      >
        <header class="head">
          <div class="titles">
            <h2 v-if="title" class="title">{{ title }}</h2>
            <p v-if="hint" class="hint">{{ hint }}</p>
          </div>
          <button v-if="closable" class="close" type="button" aria-label="关闭" @click="emit('close')">
            <Icon name="close" :size="15" />
          </button>
        </header>
        <div class="body">
          <slot />
        </div>
        <footer v-if="$slots.footer" class="foot">
          <slot name="footer" />
        </footer>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.overlay {
  position: absolute;
  inset: 0;
  background: var(--overlay);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
  padding: 32px;
  animation: fade var(--dur-3) var(--ease-out);
}
@keyframes fade {
  from {
    opacity: 0;
  }
}
.panel {
  width: 100%;
  background: var(--bg-panel);
  border-radius: var(--r-lg);
  box-shadow: var(--shadow-pop);
  display: flex;
  flex-direction: column;
  max-height: 86vh;
  animation: rise var(--dur-3) var(--ease-out);
}
@keyframes rise {
  from {
    opacity: 0;
    transform: translateY(8px);
  }
}
.head {
  display: flex;
  align-items: flex-start;
  gap: var(--s-5);
  padding: 18px 20px 0;
}
.titles {
  min-width: 0;
}
.title {
  font-size: var(--fs-lg);
  font-weight: 500;
  line-height: var(--lh-tight);
  color: var(--text-1);
}
.hint {
  margin-top: 6px;
  font-size: var(--fs-meta);
  color: var(--text-3);
}
.close {
  display: inline-flex;
  width: 26px;
  height: 26px;
  align-items: center;
  justify-content: center;
  color: var(--text-3);
  border-radius: var(--r-sm);
  margin-left: auto;
  flex: none;
  transition:
    color var(--dur-1) var(--ease-out),
    background-color var(--dur-1) var(--ease-out);
}
.close:hover {
  background: var(--bg-hover);
  color: var(--text-1);
}
.body {
  padding: 18px 20px;
  overflow-y: auto;
}
.foot {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: var(--s-4);
  padding: 0 20px 18px;
}
</style>
