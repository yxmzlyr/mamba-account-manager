<script setup lang="ts">
import { ref } from 'vue'
import BModal from './base/BModal.vue'
import BButton from './base/BButton.vue'
import { refreshData } from '../composables/store'
import { toastSuccess, toastError, toastWarning } from '../composables/toast'
import type { FileFilter } from '../../shared/api'

const emit = defineEmits<{ (e: 'close'): void }>()

const mbbFilter: FileFilter[] = [{ name: '账号库备份', extensions: ['mbb'] }]
const jsonFilter: FileFilter[] = [{ name: 'JSON 文件', extensions: ['json'] }]
const csvFilter: FileFilter[] = [{ name: 'CSV 文件', extensions: ['csv'] }]
const txtFilter: FileFilter[] = [{ name: 'TXT 文本文件', extensions: ['txt'] }]

const confirmImport = ref(false)
const pendingImport = ref('')

function stamp(): string {
  const d = new Date()
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`
}

async function exportEncrypted(): Promise<void> {
  try {
    const path = await window.api.exportEncrypted()
    toastSuccess(`已导出加密备份：${path}`)
  } catch (e: any) {
    toastError(e?.message || '导出失败')
  }
}

async function pickImport(): Promise<void> {
  const path = await window.api.chooseOpen('选择加密备份文件', mbbFilter)
  if (!path) return
  pendingImport.value = path
  confirmImport.value = true
}

async function doImport(): Promise<void> {
  confirmImport.value = false
  try {
    await window.api.importEncrypted(pendingImport.value)
    await refreshData()
    toastSuccess('已从备份恢复数据')
  } catch (e: any) {
    toastError(e?.message || '导入失败')
  }
}

async function exportPlaintext(format: 'json' | 'csv'): Promise<void> {
  const path = await window.api.chooseSave(
    `导出为 ${format.toUpperCase()}`,
    `账号明文导出-${stamp()}.${format}`,
    format === 'json' ? jsonFilter : csvFilter
  )
  if (!path) return
  try {
    await window.api.exportPlaintext(path, format)
    toastWarning('已导出明文文件，请及时删除')
  } catch (e: any) {
    toastError(e?.message || '导出失败')
  }
}

async function importPlaintext(format: 'json' | 'csv'): Promise<void> {
  const path = await window.api.chooseOpen(`导入 ${format.toUpperCase()} 文件`, format === 'json' ? jsonFilter : csvFilter)
  if (!path) return
  try {
    const r = await window.api.importPlaintext(path, format)
    await refreshData()
    toastSuccess(`已导入 ${r.imported} 条${r.skipped ? `，跳过 ${r.skipped} 条` : ''}`)
  } catch (e: any) {
    toastError(e?.message || '导入失败')
  }
}

async function importTxt(): Promise<void> {
  const path = await window.api.chooseOpen('导入 TXT 账号文件', txtFilter)
  if (!path) return
  try {
    const r = await window.api.importPlaintext(path, 'txt')
    await refreshData()
    toastSuccess(`已导入 ${r.imported} 条${r.skipped ? `，跳过 ${r.skipped} 条` : ''}`)
  } catch (e: any) {
    toastError(e?.message || '导入失败')
  }
}

async function downloadTemplate(): Promise<void> {
  const path = await window.api.chooseSave('导出 TXT 导入模板', '账号导入模板.txt', txtFilter)
  if (!path) return
  try {
    await window.api.exportTxtTemplate(path)
    toastSuccess('模板已导出，按说明填写后拖进软件即可导入')
  } catch (e: any) {
    toastError(e?.message || '导出失败')
  }
}
</script>

<template>
  <BModal title="备份与导出" :width="480" @close="emit('close')">
    <div class="b">
      <section class="block">
        <span class="block-title">加密备份</span>
        <p class="desc">导出完整账号库的密文，导入时需要相同的主密码。用于换机或重装恢复。</p>
        <div class="btns">
          <BButton variant="secondary" @click="exportEncrypted">导出加密备份</BButton>
          <BButton variant="secondary" @click="pickImport">导入加密备份</BButton>
        </div>

        <div v-if="confirmImport" class="confirm">
          <span class="confirm-text">导入会覆盖当前全部数据，且无法撤销</span>
          <BButton variant="ghost" size="sm" @click="confirmImport = false">取消</BButton>
          <BButton variant="danger" size="sm" @click="doImport">覆盖并导入</BButton>
        </div>
      </section>

      <section class="block plain">
        <span class="block-title">明文导出</span>
        <p class="warn">明文导出不加密，请妥善保管</p>
        <div class="btns">
          <BButton variant="secondary" @click="exportPlaintext('json')">导出 JSON</BButton>
          <BButton variant="secondary" @click="exportPlaintext('csv')">导出 CSV</BButton>
        </div>
        <div class="btns sub">
          <span class="sub-label">从明文文件导入</span>
          <BButton variant="ghost" size="sm" @click="importPlaintext('json')">JSON</BButton>
          <BButton variant="ghost" size="sm" @click="importPlaintext('csv')">CSV</BButton>
        </div>
      </section>

      <section class="block">
        <span class="block-title">TXT 批量导入</span>
        <p class="desc">把写好的 .txt 直接拖进窗口即可导入；文件名（如「游戏账号.txt」）会自动作为分类名，段内「分类=xxx」可覆盖。</p>
        <div class="btns">
          <BButton variant="secondary" @click="importTxt">导入 TXT 文件</BButton>
          <BButton variant="secondary" @click="downloadTemplate">下载导入模板</BButton>
        </div>
      </section>
    </div>
  </BModal>
</template>

<style scoped>
.b {
  display: flex;
  flex-direction: column;
}
.block {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-bottom: 18px;
}
.block + .block {
  padding-top: 18px;
  padding-bottom: 0;
  border-top: 1px solid var(--line);
}
.block-title {
  font-size: var(--fs-micro);
  font-weight: 500;
  line-height: 1;
  letter-spacing: var(--tracking-label);
  color: var(--text-4);
}
.desc {
  font-size: var(--fs-meta);
  line-height: 1.6;
  color: var(--text-3);
}
.warn {
  font-size: var(--fs-meta);
  line-height: 1.6;
  color: var(--warning);
}
.btns {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 2px;
}
.sub {
  align-items: center;
  padding-top: 4px;
}
.sub-label {
  margin-right: 2px;
  font-size: var(--fs-meta);
  color: var(--text-4);
}
.confirm {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 4px;
  padding: 8px 10px;
  background: var(--danger-soft);
  border: 1px solid var(--danger-line);
  border-radius: var(--r-sm);
}
.confirm-text {
  flex: 1;
  min-width: 0;
  font-size: var(--fs-meta);
  color: var(--text-1);
}
</style>
