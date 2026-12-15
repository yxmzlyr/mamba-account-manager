<script setup lang="ts">
import { onMounted, onBeforeUnmount } from 'vue'
import Sidebar from './Sidebar.vue'
import AccountList from './AccountList.vue'
import AccountDetail from './AccountDetail.vue'
import ClipboardBar from './ClipboardBar.vue'
import ModalHost from './ModalHost.vue'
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
  height: 100%;
  width: 100%;
}
.main {
  position: relative;
  display: flex;
  height: 100%;
  width: 100%;
  overflow: hidden;
  background: var(--bg-app);
}
.main.with-bar {
  padding-bottom: 36px;
}
</style>
