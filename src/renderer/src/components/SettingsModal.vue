<script setup lang="ts">
import { ref, reactive, computed, onMounted, onUnmounted } from 'vue'
import BModal from './base/BModal.vue'
import BButton from './base/BButton.vue'
import BInput from './base/BInput.vue'
import BToggle from './base/BToggle.vue'
import Icon from './base/Icon.vue'
import CategoryModal from './CategoryModal.vue'
import ChangePasswordModal from './ChangePasswordModal.vue'
import { state, refreshData, patchSettings } from '../composables/store'
import { toastSuccess, toastError } from '../composables/toast'
import type { Category, UpdateStatus } from '../../../shared/types'
import { BUILTIN_UPDATE_URL } from '../../../shared/types'

const emit = defineEmits<{ (e: 'close'): void }>()

const VERSION = '1.1.0'

/** 子弹窗打开时，Esc 只关子弹窗，不连带上层设置 */
const catModal = ref(false)
const showChangePwd = ref(false)

function requestClose(): void {
  if (catModal.value || showChangePwd.value) return
  emit('close')
}

const lockOptions = [
  { v: 1, label: '1 分钟' },
  { v: 5, label: '5 分钟' },
  { v: 15, label: '15 分钟' },
  { v: 30, label: '30 分钟' },
  { v: 0, label: '从不' }
]
const clipOptions = [
  { v: 0, label: '不清空' },
  { v: 15, label: '15 秒' },
  { v: 30, label: '30 秒' },
  { v: 60, label: '60 秒' }
]

const cfg = reactive({
  autoLockMinutes: state.settings?.autoLockMinutes ?? 5,
  clipboardClearSeconds: state.settings?.clipboardClearSeconds ?? 15,
  privacyMode: state.settings?.privacyMode ?? false,
  updateAutoCheck: state.settings?.updateAutoCheck ?? false,
  updateFeedUrl: state.settings?.updateFeedUrl || BUILTIN_UPDATE_URL
})

async function save(patch: Partial<typeof cfg>): Promise<void> {
  Object.assign(cfg, patch)
  try {
    await window.api.updateSettings(patch)
    patchSettings(patch)
  } catch {
    toastError('设置保存失败')
  }
}

function setAutoCheck(v: boolean): void {
  void save({ updateAutoCheck: v })
}
function setPrivacy(v: boolean): void {
  void save({ privacyMode: v })
}
function setFeedUrl(): void {
  void save({ updateFeedUrl: cfg.updateFeedUrl.trim() })
}

/* ---------- 分类管理 ---------- */
const catEditing = ref<Category | null>(null)
const deletingId = ref<string | null>(null)

const counts = computed(() => {
  const m = new Map<string, number>()
  for (const a of state.accounts) m.set(a.categoryId, (m.get(a.categoryId) ?? 0) + 1)
  return m
})

function addCat(): void {
  catEditing.value = null
  catModal.value = true
}
function editCat(c: Category): void {
  catEditing.value = c
  catModal.value = true
}
async function removeCat(c: Category): Promise<void> {
  deletingId.value = null
  try {
    await window.api.deleteCategory(c.id)
    await refreshData()
    toastSuccess('分类已删除')
  } catch {
    toastError('删除失败，请重试')
  }
}

/* ---------- 软件更新 ---------- */
const updStatus = ref<UpdateStatus>({ state: 'idle' })
const checking = ref(false)
let offUpdate: (() => void) | null = null

onMounted(() => {
  offUpdate = window.api.onUpdateStatus((s) => {
    updStatus.value = s
    checking.value = s.state === 'checking' || s.state === 'downloading'
  })
})
onUnmounted(() => {
  if (offUpdate) offUpdate()
})

async function checkUpdate(): Promise<void> {
  // 留空时自动回退到内置更新源，无需手动输入
  const feed = cfg.updateFeedUrl.trim() || BUILTIN_UPDATE_URL
  checking.value = true
  updStatus.value = { state: 'checking' }
  try {
    const r = await window.api.checkUpdate(feed)
    // 主进程会同步返回终态（占位地址/开发模式等），事件也可能同时推送，这里兜底
    if (r && (r.state === 'error' || r.state === 'not-available' || r.state === 'idle')) {
      updStatus.value = r
      checking.value = false
    }
  } catch {
    checking.value = false
    updStatus.value = { state: 'error', message: '请求失败' }
  }
}

const updText = computed(() => {
  switch (updStatus.value.state) {
    case 'checking':
      return '正在检查更新'
    case 'available':
      return `发现新版本 ${updStatus.value.version}`
    case 'not-available':
      return '当前已是最新版本'
    case 'downloading':
      return `正在下载 ${updStatus.value.percent ?? 0}%`
    case 'downloaded':
      return '更新已下载，重启后生效'
    case 'error':
      return `检查失败：${updStatus.value.message || '未知错误'}`
    default:
      return ''
  }
})
</script>

<template>
  <BModal title="设置" :width="520" @close="requestClose">
    <div class="settings">
      <section class="sec">
        <span class="sec-title">安全</span>

        <div class="opt">
          <span class="opt-name">自动锁定</span>
          <span class="opt-desc">闲置指定时长后锁定账号库</span>
          <div class="chips">
            <button
              v-for="o in lockOptions"
              :key="o.v"
              class="chip"
              :class="{ active: cfg.autoLockMinutes === o.v }"
              type="button"
              @click="save({ autoLockMinutes: o.v })"
            >
              {{ o.label }}
            </button>
          </div>
        </div>

        <div class="opt">
          <span class="opt-name">剪贴板清空</span>
          <span class="opt-desc">复制密码后按此秒数自动清空</span>
          <div class="chips">
            <button
              v-for="o in clipOptions"
              :key="o.v"
              class="chip"
              :class="{ active: cfg.clipboardClearSeconds === o.v }"
              type="button"
              @click="save({ clipboardClearSeconds: o.v })"
            >
              {{ o.label }}
            </button>
          </div>
        </div>

        <div class="opt inline">
          <div class="opt-main">
            <span class="opt-name">隐私模式（防截屏）</span>
            <span class="opt-desc">开启后本窗口无法被截图/录屏，你自己也截不了；默认关闭</span>
          </div>
          <BToggle :model-value="cfg.privacyMode" @update:model-value="setPrivacy" />
        </div>

        <div class="opt inline">
          <div class="opt-main">
            <span class="opt-name">主密码</span>
            <span class="opt-desc">修改后旧备份文件仍需用旧主密码打开</span>
          </div>
          <BButton variant="secondary" size="sm" @click="showChangePwd = true">修改主密码</BButton>
        </div>
      </section>

      <section class="sec">
        <span class="sec-title">分类管理</span>
        <div class="cat-list">
          <div v-for="c in state.categories" :key="c.id" class="cat-row">
            <span class="cat-icon" :style="{ color: c.color }"><Icon :name="c.icon" :size="15" /></span>
            <span class="cat-name ellipsis">{{ c.name }}</span>
            <span v-if="c.builtin" class="cat-tag">内置</span>
            <span class="cat-count mono">{{ counts.get(c.id) ?? 0 }}</span>

            <template v-if="deletingId === c.id">
              <span class="cat-confirm">删除？账号移到「其他」</span>
              <button class="mini danger" type="button" @click="removeCat(c)">删除</button>
              <button class="mini" type="button" @click="deletingId = null">取消</button>
            </template>
            <template v-else>
              <button class="icon-btn" type="button" :aria-label="`编辑 ${c.name}`" @click="editCat(c)">
                <Icon name="edit" :size="13" />
              </button>
              <button
                v-if="!c.builtin"
                class="icon-btn danger"
                type="button"
                :aria-label="`删除 ${c.name}`"
                @click="deletingId = c.id"
              >
                <Icon name="trash" :size="13" />
              </button>
            </template>
          </div>
          <button class="cat-add" type="button" @click="addCat">
            <Icon name="plus" :size="14" />
            新建分类
          </button>
        </div>
      </section>

      <section class="sec">
        <span class="sec-title">软件更新</span>

        <div class="opt inline">
          <div class="opt-main">
            <span class="opt-name">当前版本</span>
            <span class="opt-desc">本地构建，不含自动更新签名</span>
          </div>
          <span class="ver mono">{{ VERSION }}</span>
        </div>

        <div class="opt inline">
          <div class="opt-main">
            <span class="opt-name">启动时检查更新</span>
            <span class="opt-desc">使用下方更新源，留空则用内置源</span>
          </div>
          <BToggle :model-value="cfg.updateAutoCheck" @update:model-value="setAutoCheck" />
        </div>

        <BInput
          v-model="cfg.updateFeedUrl"
          label="更新源地址（留空使用内置源）"
          :placeholder="BUILTIN_UPDATE_URL"
          monospace
          @enter="setFeedUrl"
        />

        <div class="upd">
          <BButton variant="secondary" size="sm" :loading="checking" @click="checkUpdate">检查更新</BButton>
          <span v-if="updText" class="upd-text" :class="{ error: updStatus.state === 'error' }">{{ updText }}</span>
        </div>
      </section>
    </div>

    <CategoryModal v-if="catModal" :editing="catEditing" @close="catModal = false" />
    <ChangePasswordModal v-if="showChangePwd" @close="showChangePwd = false" />
  </BModal>
</template>

<style scoped>
.settings {
  display: flex;
  flex-direction: column;
}
.sec {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding-bottom: 20px;
}
.sec + .sec {
  padding-top: 20px;
  border-top: 1px solid var(--line);
}
.sec:last-child {
  padding-bottom: 0;
}
.sec-title {
  font-size: var(--fs-micro);
  font-weight: 500;
  line-height: 1;
  letter-spacing: var(--tracking-label);
  color: var(--text-4);
}
.opt {
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.opt.inline {
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}
.opt-main {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
}
.opt-name {
  font-size: var(--fs-base);
  color: var(--text-1);
}
.opt-desc {
  font-size: var(--fs-meta);
  line-height: 1.5;
  color: var(--text-3);
}
.chips {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin-top: 5px;
}
.chip {
  height: 26px;
  padding: 0 9px;
  font-size: var(--fs-micro);
  color: var(--text-2);
  background: var(--bg-surface);
  border: 1px solid var(--line);
  border-radius: var(--r-sm);
  transition:
    background-color var(--dur-1) var(--ease-out),
    border-color var(--dur-1) var(--ease-out),
    color var(--dur-1) var(--ease-out);
}
.chip:hover {
  border-color: var(--line-emphasis);
  color: var(--text-1);
}
.chip.active {
  background: var(--copper-soft);
  border-color: var(--copper-line);
  color: var(--text-1);
}

/* 分类列表 */
.cat-list {
  display: flex;
  flex-direction: column;
}
.cat-row {
  display: flex;
  align-items: center;
  gap: 8px;
  height: 34px;
  padding: 0 2px;
  box-shadow: inset 0 -1px 0 var(--line);
}
.cat-icon {
  display: inline-flex;
  flex: none;
}
.cat-name {
  flex: 1;
  min-width: 0;
  font-size: var(--fs-sm);
  color: var(--text-1);
}
.cat-tag {
  flex: none;
  font-size: var(--fs-micro);
  color: var(--text-4);
}
.cat-count {
  flex: none;
  width: 24px;
  text-align: right;
  font-size: var(--fs-micro);
  color: var(--text-4);
}
.cat-confirm {
  flex: none;
  font-size: var(--fs-micro);
  color: var(--text-3);
}
.icon-btn {
  display: inline-flex;
  width: 24px;
  height: 24px;
  align-items: center;
  justify-content: center;
  border-radius: var(--r-xs);
  color: var(--text-3);
  flex: none;
  transition:
    color var(--dur-1) var(--ease-out),
    background-color var(--dur-1) var(--ease-out);
}
.icon-btn:hover {
  color: var(--text-1);
  background: var(--bg-hover);
}
.icon-btn.danger:hover {
  color: var(--danger);
  background: var(--danger-soft);
}
.mini {
  height: 22px;
  padding: 0 8px;
  font-size: var(--fs-micro);
  color: var(--text-2);
  border: 1px solid var(--line-strong);
  border-radius: var(--r-xs);
  flex: none;
}
.mini:hover {
  color: var(--text-1);
  border-color: var(--line-emphasis);
}
.mini.danger {
  color: var(--danger);
  border-color: var(--danger-line);
}
.cat-add {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  align-self: flex-start;
  height: 30px;
  margin-top: 8px;
  padding: 0 6px;
  font-size: var(--fs-sm);
  color: var(--text-2);
  border-radius: var(--r-sm);
  transition:
    color var(--dur-1) var(--ease-out),
    background-color var(--dur-1) var(--ease-out);
}
.cat-add:hover {
  color: var(--text-1);
  background: var(--bg-hover);
}

/* 更新 */
.ver {
  font-size: var(--fs-meta);
  color: var(--text-2);
  flex: none;
}
.upd {
  display: flex;
  align-items: center;
  gap: 10px;
}
.upd-text {
  font-size: var(--fs-meta);
  color: var(--text-3);
}
.upd-text.error {
  color: var(--danger);
}
</style>
