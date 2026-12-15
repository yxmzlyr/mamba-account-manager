<script setup lang="ts">
import { computed } from 'vue'
import AccountFormModal from './AccountFormModal.vue'
import CategoryModal from './CategoryModal.vue'
import SyncModal from './SyncModal.vue'
import BackupModal from './BackupModal.vue'
import SettingsModal from './SettingsModal.vue'
import ConfirmModal from './ConfirmModal.vue'
import { modals, doDelete } from '../composables/modals'
import { useTxtDrop } from '../composables/txtImport'

const { dragging } = useTxtDrop()

const deleteMessage = computed(
  () => `删除后无法恢复，确定删除「${modals.pendingDelete?.title || '未命名'}」？`
)

function fromSettings(target: 'sync' | 'backup'): void {
  modals.settings = false
  modals[target] = true
}
</script>

<template>
  <Transition name="fade">
    <div v-if="dragging" class="drop-mask">
      <span class="drop-tag">松开以导入 TXT 账号文件</span>
      <span class="drop-sub">文件名将作为分类名 · 支持【标题】+ 字段=值</span>
    </div>
  </Transition>

  <AccountFormModal v-if="modals.form" :editing="modals.editing" @close="modals.form = false" />
  <CategoryModal v-if="modals.category" :editing="modals.categoryEditing" @close="modals.category = false" />
  <SyncModal v-if="modals.sync" @close="modals.sync = false" />
  <BackupModal v-if="modals.backup" @close="modals.backup = false" />
  <SettingsModal
    v-if="modals.settings"
    @close="modals.settings = false"
    @open-sync="fromSettings('sync')"
    @open-backup="fromSettings('backup')"
  />

  <ConfirmModal
    v-if="modals.pendingDelete"
    title="删除账号"
    :message="deleteMessage"
    confirm-text="删除"
    @confirm="doDelete"
    @close="modals.pendingDelete = null"
  />
</template>

<style scoped>
.drop-mask {
  position: absolute;
  inset: 0;
  z-index: 1500;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  background: var(--mask);
  pointer-events: none;
}
.drop-mask::before {
  content: '';
  position: absolute;
  inset: 14px;
  border: 1px dashed var(--copper-line);
  border-radius: var(--r-md);
}
.drop-tag {
  font-size: var(--fs-lg);
  font-weight: 500;
  color: var(--text-1);
}
.drop-sub {
  font-size: var(--fs-meta);
  color: var(--text-3);
}
</style>
