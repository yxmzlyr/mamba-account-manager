<script setup lang="ts">
import { onMounted, onBeforeUnmount, watch } from 'vue'
import { state, init, refreshData } from './composables/store'
import { resetClipboardBar } from './composables/clipboard'
import { closeAll } from './composables/modals'
import { ui } from './composables/ui'
import SetupScreen from './components/SetupScreen.vue'
import LockScreen from './components/LockScreen.vue'
import MainView from './components/MainView.vue'
import StudioSetup from './components/studio/StudioSetup.vue'
import StudioLock from './components/studio/StudioLock.vue'
import StudioView from './components/studio/StudioView.vue'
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

// 锁定时收起所有弹窗，避免解锁后旧弹窗重新弹出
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

    <template v-else-if="ui.mode === 'studio'">
      <StudioSetup v-if="!state.initialized" @done="onSetupDone" />
      <StudioLock v-else-if="!state.unlocked" @unlocked="state.unlocked = true" />
      <Transition v-else name="rise" appear>
        <StudioView />
      </Transition>
    </template>

    <template v-else>
      <SetupScreen v-if="!state.initialized" @done="onSetupDone" />
      <LockScreen v-else-if="!state.unlocked" @unlocked="state.unlocked = true" />
      <Transition v-else name="rise" appear>
        <MainView />
      </Transition>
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
