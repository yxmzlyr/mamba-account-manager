<script setup lang="ts">
import { onMounted, onBeforeUnmount } from 'vue'
import { state, init, refreshData } from './composables/store'
import { resetClipboardBar } from './composables/clipboard'
import SetupScreen from './components/SetupScreen.vue'
import LockScreen from './components/LockScreen.vue'
import MainView from './components/MainView.vue'
import Toast from './components/base/Toast.vue'

let offLock: (() => void) | null = null

onMounted(async () => {
  await init()
  offLock = window.api.onLock(() => {
    state.unlocked = false
    resetClipboardBar()
  })
})

onBeforeUnmount(() => {
  if (offLock) offLock()
})

async function onSetupDone(): Promise<void> {
  state.initialized = true
  state.unlocked = true
  await refreshData()
}
</script>

<template>
  <div class="root">
    <div v-if="!state.ready" class="boot mono">账号管理器</div>

    <SetupScreen v-else-if="!state.initialized" @done="onSetupDone" />

    <LockScreen v-else-if="!state.unlocked" @unlocked="state.unlocked = true" />

    <Transition v-else name="rise" appear>
      <MainView />
    </Transition>

    <Toast />
  </div>
</template>

<style scoped>
.root {
  height: 100%;
  width: 100%;
  background: var(--bg-app);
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
