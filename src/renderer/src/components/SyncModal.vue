<script setup lang="ts">
import { ref, reactive, computed, onMounted } from 'vue'
import BModal from './base/BModal.vue'
import BButton from './base/BButton.vue'
import BToggle from './base/BToggle.vue'
import { state, patchSettings } from '../composables/store'
import { toastSuccess, toastError, toastWarning } from '../composables/toast'
import { relativeTime } from '../composables/time'
import type { SyncResult, SyncStatus } from '../../shared/types'

const emit = defineEmits<{ (e: 'close'): void }>()

const cfg = reactive({ enabled: false, dir: '', autoSync: false })
const status = reactive<{ lastSyncAt: number | null; message: string; state: SyncStatus['state'] }>({
  lastSyncAt: null,
  message: '',
  state: 'disabled'
})
const syncing = ref(false)

onMounted(async () => {
  cfg.enabled = state.settings?.syncEnabled ?? false
  cfg.dir = state.settings?.syncDir ?? ''
  cfg.autoSync = state.settings?.autoSync ?? false
  const s = await window.api.syncStatus()
  status.lastSyncAt = s.lastSyncAt
  status.message = s.message
  status.state = s.state
})

async function persist(): Promise<void> {
  const patch = { syncEnabled: cfg.enabled, syncDir: cfg.dir, autoSync: cfg.autoSync }
  await window.api.updateSettings(patch)
  patchSettings(patch)
}

async function pickDir(): Promise<void> {
  const dir = await window.api.chooseDir()
  if (!dir) return
  cfg.dir = dir
  await persist()
  toastSuccess('同步目录已设置')
}

async function toggleEnabled(v: boolean): Promise<void> {
  cfg.enabled = v
  if (v && !cfg.dir) {
    const dir = await window.api.chooseDir()
    if (!dir) {
      cfg.enabled = false
      toastWarning('未选择目录，同步未启用')
      return
    }
    cfg.dir = dir
  }
  await persist()
  status.state = v ? 'idle' : 'disabled'
  status.message = ''
}

async function toggleAuto(v: boolean): Promise<void> {
  cfg.autoSync = v
  await persist()
}

async function runSync(): Promise<void> {
  if (!cfg.enabled || !cfg.dir) {
    toastWarning('请先启用同步并选择目录')
    return
  }
  syncing.value = true
  status.message = ''
  status.state = 'syncing'
  try {
    const r: SyncResult = await window.api.syncNow()
    status.message = r.message
    status.lastSyncAt = r.ok ? Date.now() : status.lastSyncAt
    status.state = r.ok ? 'synced' : r.action === 'conflict' ? 'conflict' : 'error'
    if (r.action === 'conflict') toastWarning(r.message)
    else if (r.ok) toastSuccess(r.message)
    else toastError(r.message)
  } catch {
    status.state = 'error'
    status.message = '同步失败'
    toastError('同步失败')
  } finally {
    syncing.value = false
  }
}

const statusText = computed(() => {
  if (status.state === 'error' || status.state === 'conflict') return status.message || '同步失败'
  if (status.lastSyncAt) return `上一次同步 ${relativeTime(status.lastSyncAt)}`
  return '未同步过'
})
const statusTone = computed(() => (status.state === 'error' ? 'error' : status.lastSyncAt ? 'ok' : 'idle'))
</script>

<template>
  <BModal title="云同步" :width="480" hint="通过共享目录同步已加密的账号库文件" @close="emit('close')">
    <div class="s">
      <div class="row">
        <div class="row-main">
          <span class="row-title">启用云同步</span>
          <span class="row-desc">选一个云盘目录，跨设备共用同一份密文</span>
        </div>
        <BToggle :model-value="cfg.enabled" @update:model-value="toggleEnabled" />
      </div>

      <template v-if="cfg.enabled">
        <div class="stack">
          <span class="label">同步目录</span>
          <div class="dir-row">
            <span class="dir mono ellipsis">{{ cfg.dir || '未选择' }}</span>
            <BButton variant="secondary" size="sm" @click="pickDir">选择目录</BButton>
          </div>
        </div>

        <div class="row">
          <div class="row-main">
            <span class="row-title">自动同步</span>
            <span class="row-desc">每次修改后立即写入同步目录</span>
          </div>
          <BToggle :model-value="cfg.autoSync" @update:model-value="toggleAuto" />
        </div>
      </template>

      <div class="status">
        <span class="dot" :class="statusTone" />
        <span class="status-text" :class="{ error: statusTone === 'error' }">{{ statusText }}</span>
        <BButton
          v-if="cfg.enabled"
          class="sync-btn"
          variant="secondary"
          size="sm"
          :loading="syncing"
          @click="runSync"
        >
          立即同步
        </BButton>
      </div>
    </div>
  </BModal>
</template>

<style scoped>
.s {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
}
.row-main {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
}
.row-title {
  font-size: var(--fs-base);
  color: var(--text-1);
}
.row-desc {
  font-size: var(--fs-meta);
  line-height: 1.5;
  color: var(--text-3);
}
.stack {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.label {
  font-size: var(--fs-meta);
  line-height: 1;
  color: var(--text-3);
}
.dir-row {
  display: flex;
  align-items: center;
  gap: 8px;
}
.dir {
  flex: 1;
  min-width: 0;
  height: 32px;
  padding: 0 10px;
  display: flex;
  align-items: center;
  font-size: var(--fs-meta);
  color: var(--text-2);
  background: var(--bg-input);
  border: 1px solid var(--line-strong);
  border-radius: var(--r-sm);
}
.status {
  display: flex;
  align-items: center;
  gap: 8px;
  padding-top: 14px;
  border-top: 1px solid var(--line);
}
.dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--text-4);
  flex: none;
}
.dot.ok {
  background: var(--success);
}
.dot.error {
  background: var(--danger);
}
.status-text {
  flex: 1;
  min-width: 0;
  font-size: var(--fs-meta);
  color: var(--text-3);
}
.status-text.error {
  color: var(--danger);
}
.sync-btn {
  flex: none;
}
</style>
