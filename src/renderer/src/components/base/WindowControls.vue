<script setup lang="ts">
import { ref, onMounted, onBeforeUnmount } from 'vue'

const maximized = ref(false)
let offMax: (() => void) | null = null

onMounted(async () => {
  try {
    maximized.value = await window.api.windowIsMaximized()
  } catch {
    /* ignore */
  }
  offMax = window.api.onWindowMaximized((v) => {
    maximized.value = v
  })
})

onBeforeUnmount(() => {
  if (offMax) offMax()
})

function minimize(): void {
  void window.api.windowMinimize()
}

async function toggleMaximize(): Promise<void> {
  maximized.value = await window.api.windowToggleMaximize()
}

function close(): void {
  void window.api.windowClose()
}
</script>

<template>
  <div class="win-controls">
    <button class="win-btn" type="button" title="最小化" aria-label="最小化" @click="minimize">
      <svg width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="currentColor" stroke-width="1.2">
        <path d="M1 5h8" />
      </svg>
    </button>
    <button
      class="win-btn"
      type="button"
      :title="maximized ? '还原' : '最大化'"
      :aria-label="maximized ? '还原' : '最大化'"
      @click="toggleMaximize"
    >
      <svg v-if="maximized" width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="currentColor" stroke-width="1.15">
        <rect x="1.5" y="3" width="5.5" height="5.5" rx="0.8" />
        <path d="M3 3V2a0.8 0.8 0 0 1 .8-.8H8a0.8 0.8 0 0 1 .8.8v4.2a0.8 0.8 0 0 1-.8.8H7" />
      </svg>
      <svg v-else width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="currentColor" stroke-width="1.15">
        <rect x="1.5" y="1.5" width="7" height="7" rx="0.8" />
      </svg>
    </button>
    <button class="win-btn close" type="button" title="关闭" aria-label="关闭" @click="close">
      <svg width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="currentColor" stroke-width="1.2">
        <path d="M2 2l6 6M8 2L2 8" />
      </svg>
    </button>
  </div>
</template>

<style scoped>
.win-controls {
  display: inline-flex;
  align-items: center;
  height: 100%;
  flex: none;
  -webkit-app-region: no-drag;
}
.win-btn {
  width: 38px;
  height: 100%;
  min-height: 32px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: var(--text-3);
  transition:
    background-color var(--dur-1) var(--ease-out),
    color var(--dur-1) var(--ease-out);
}
.win-btn:hover {
  background: var(--bg-hover);
  color: var(--text-1);
}
.win-btn.close:hover {
  background: var(--danger);
  color: #ffffff;
}
</style>
