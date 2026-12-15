<script setup lang="ts">
import { onMounted, onBeforeUnmount } from 'vue'
import Sidebar from './Sidebar.vue'
import AccountList from './AccountList.vue'
import AccountDetail from './AccountDetail.vue'
import ClipboardBar from './ClipboardBar.vue'
import ModalHost from './ModalHost.vue'
import WindowControls from './base/WindowControls.vue'
import { clipboardBar } from '../composables/clipboard'
import {
  addAccount,
  editAccount,
  addCategory,
  askRemove,
  toggleFavorite,
  openSync,
  openBackup,
  openSettings,
  lockNow,
  handleGlobalKey
} from '../composables/modals'

function onKeydown(e: KeyboardEvent): void {
  handleGlobalKey(e, {
    onSearch: () => window.dispatchEvent(new CustomEvent('focus-search'))
  })
}

onMounted(() => window.addEventListener('keydown', onKeydown))
onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown))
</script>

<template>
  <div class="view">
    <div class="titlebar">
      <span class="tb-title mono">账号管理器</span>
      <WindowControls />
    </div>
    <div class="main" :class="{ 'with-bar': clipboardBar.visible }">
      <Sidebar
        @add-account="addAccount"
        @add-category="addCategory"
        @open-sync="openSync"
        @open-backup="openBackup"
        @open-settings="openSettings"
        @lock="lockNow"
      />
      <AccountList @add-account="addAccount" @edit="editAccount" @remove="askRemove" />
      <AccountDetail
        @add-account="addAccount"
        @edit="editAccount"
        @remove="askRemove"
        @toggle-favorite="toggleFavorite"
      />
    </div>

    <ClipboardBar />
    <ModalHost />
  </div>
</template>

<style scoped>
.view {
  display: flex;
  flex-direction: column;
  height: 100%;
  width: 100%;
}
.titlebar {
  height: 32px;
  flex: none;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 0 0 14px;
  background: var(--bg-rail);
  border-bottom: 1px solid var(--line);
  -webkit-app-region: drag;
}
.tb-title {
  font-size: var(--fs-micro);
  letter-spacing: 0.08em;
  color: var(--text-4);
}
.main {
  position: relative;
  display: flex;
  flex: 1;
  min-height: 0;
  width: 100%;
  overflow: hidden;
  background: var(--bg-app);
}
.main.with-bar {
  padding-bottom: 36px;
}
</style>
