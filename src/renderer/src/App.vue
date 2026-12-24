<script setup lang="ts">
import { onMounted, onBeforeUnmount, watch } from 'vue'
import { state, init, refreshData } from './composables/store'
import { resetClipboardBar } from './composables/clipboard'
import { closeAll } from './composables/modals'
import PrismView from './components/themes/PrismView.vue'
import PrismLock from './components/themes/PrismLock.vue'
import PrismSetup from './components/themes/PrismSetup.vue'
import ClipboardBar from './components/ClipboardBar.vue'
import ModalHost from './components/ModalHost.vue'
import Toast from './components/base/Toast.vue'

let offLock: (() => void) | null = null
let offMax: (() => void) | null = null

function syncMaximized(v: boolean): void {
  document.documentElement.classList.toggle('maximized', v)
}

onMounted(async () => {
  await init()
  try {
    syncMaximized(await window.api.windowIsMaximized())
  } catch {
    /* ignore */
  }
  offMax = window.api.onWindowMaximized(syncMaximized)
  offLock = window.api.onLock(() => {
    state.unlocked = false
    resetClipboardBar()
  })
})

onBeforeUnmount(() => {
  if (offLock) offLock()
  if (offMax) offMax()
})

watch(
  () => state.unlocked,
  (v) => {
    if (!v) closeAll()
  }
)

async function onSetupDone(): Promise<void> {
  state.initialized = true
  state.unlocked = true
  await refreshData()
}
</script>

<template>
  <div id="app-frame" class="app-frame">
    <div v-if="!state.ready" class="boot mono">账号管理器</div>

    <PrismSetup v-else-if="!state.initialized" @done="onSetupDone" />
    <PrismLock v-else-if="!state.unlocked" @unlocked="state.unlocked = true" />
    <template v-else>
      <PrismView />
      <ClipboardBar />
      <ModalHost />
    </template>

    <Toast />
  </div>
</template>

<style scoped>
.app-frame {
  position: relative;
  height: 100%;
  width: 100%;
  overflow: hidden;
  background: var(--bg-app);
  border-radius: 10px;
  border: 1px solid var(--line-strong);
  box-shadow: var(--shadow-frame);
}
:global(html.maximized) .app-frame {
  border-radius: 0;
  border: none;
  box-shadow: none;
}
.boot {
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: var(--fs-micro);
  letter-spacing: 0.16em;
  color: var(--text-4);
}
</style>
