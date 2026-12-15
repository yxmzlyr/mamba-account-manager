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
import { ui, setUiMode, type StudioTheme, type StudioLayout } from '../composables/ui'
import { relativeTime } from '../composables/time'
import { toastSuccess, toastError } from '../composables/toast'
import type { Category, UpdateStatus } from '../../../shared/types'
import { BUILTIN_UPDATE_URL } from '../../../shared/types'

const emit = defineEmits<{
  (e: 'close'): void
  (e: 'open-sync'): void
  (e: 'open-backup'): void
}>()

const VERSION = __APP_VERSION__

type TabId = 'security' | 'appearance' | 'categories' | 'data' | 'update' | 'about'

const TABS: { id: TabId; label: string; icon: string }[] = [
  { id: 'security', label: '安全', icon: 'shield' },
  { id: 'appearance', label: '界面', icon: 'palette' },
  { id: 'categories', label: '分类', icon: 'folder' },
  { id: 'data', label: '同步与备份', icon: 'sync' },
  { id: 'update', label: '更新', icon: 'download' },
  { id: 'about', label: '关于', icon: 'info' }
]

const activeTab = ref<TabId>('security')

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

const themeOptions: { v: StudioTheme; label: string }[] = [
  { v: 'light', label: '浅色' },
  { v: 'dark', label: '暗色' },
  { v: 'system', label: '跟随系统' }
]

const layoutOptions: { v: StudioLayout; label: string }[] = [
  { v: 'grid', label: '卡片网格' },
  { v: 'list', label: '紧凑列表' }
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

/* ---------- 同步状态 ---------- */
const syncSummary = ref('本地模式 · 未开启云同步')

/* ---------- 软件更新 ---------- */
const updStatus = ref<UpdateStatus>({ state: 'idle' })
const checking = ref(false)
let offUpdate: (() => void) | null = null

onMounted(async () => {
  offUpdate = window.api.onUpdateStatus((s) => {
    updStatus.value = s
    checking.value = s.state === 'checking' || s.state === 'downloading'
  })
  try {
    const s = await window.api.syncStatus()
    if (s.enabled) {
      syncSummary.value = s.lastSyncAt
        ? `已开启 · 上次同步 ${relativeTime(s.lastSyncAt)}`
        : '已开启 · 尚未同步'
    } else {
      syncSummary.value = '本地模式 · 未开启云同步'
    }
  } catch {
    syncSummary.value = '本地模式'
  }
})
onUnmounted(() => {
  if (offUpdate) offUpdate()
})

async function checkUpdate(): Promise<void> {
  const feed = cfg.updateFeedUrl.trim() || BUILTIN_UPDATE_URL
  checking.value = true
  updStatus.value = { state: 'checking' }
  try {
    const r = await window.api.checkUpdate(feed)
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

const SHORTCUTS = [
  ['Ctrl K', '搜索 / 命令面板'],
  ['Ctrl N', '新增账号'],
  ['Ctrl E', '编辑选中账号'],
  ['Ctrl ⌫', '删除选中账号'],
  ['Ctrl L', '锁定账号库'],
  ['Ctrl ,', '打开设置'],
  ['Esc', '逐层关闭 / 清空']
]
</script>

<template>
  <BModal title="设置" :width="680" @close="requestClose">
    <div class="split">
      <nav class="nav" aria-label="设置分组">
        <button
          v-for="t in TABS"
          :key="t.id"
          class="nav-item"
          :class="{ active: activeTab === t.id }"
          type="button"
          @click="activeTab = t.id"
        >
          <Icon :name="t.icon" :size="15" />
          <span>{{ t.label }}</span>
        </button>
      </nav>

      <div class="pane">
        <!-- 安全 -->
        <section v-if="activeTab === 'security'" class="sec">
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

        <!-- 界面 -->
        <section v-else-if="activeTab === 'appearance'" class="sec">
          <span class="sec-title">界面风格</span>

          <div class="mode-grid">
            <button
              class="mode-card"
              :class="{ active: ui.mode === 'classic' }"
              type="button"
              @click="setUiMode('classic')"
            >
              <div class="wire wire-classic" aria-hidden="true">
                <span class="w-rail" />
                <span class="w-list">
                  <i /><i class="on" /><i />
                </span>
                <span class="w-panel">
                  <i /><i />
                </span>
              </div>
              <div class="mode-meta">
                <span class="mode-name">经典</span>
                <span class="mode-desc">暗色铜橙 · 三栏键盘流</span>
              </div>
            </button>

            <button
              class="mode-card"
              :class="{ active: ui.mode === 'studio' }"
              type="button"
              @click="setUiMode('studio')"
            >
              <div class="wire wire-studio" aria-hidden="true">
                <span class="w-top" />
                <span class="w-cards">
                  <i /><i /><i /><i />
                </span>
              </div>
              <div class="mode-meta">
                <span class="mode-name">工作室</span>
                <span class="mode-desc">浅/暗靛蓝 · 卡片网格与命令面板</span>
              </div>
            </button>
          </div>

          <template v-if="ui.mode === 'studio'">
            <div class="rule" />
            <span class="sec-title">工作室选项</span>

            <div class="opt">
              <span class="opt-name">主题配色</span>
              <span class="opt-desc">可在工作室顶栏随时快速切换明暗</span>
              <div class="chips">
                <button
                  v-for="o in themeOptions"
                  :key="o.v"
                  class="chip"
                  :class="{ active: ui.theme === o.v }"
                  type="button"
                  @click="ui.theme = o.v"
                >
                  {{ o.label }}
                </button>
              </div>
            </div>

            <div class="opt">
              <span class="opt-name">默认视图</span>
              <div class="chips">
                <button
                  v-for="o in layoutOptions"
                  :key="o.v"
                  class="chip"
                  :class="{ active: ui.layout === o.v }"
                  type="button"
                  @click="ui.layout = o.v"
                >
                  {{ o.label }}
                </button>
              </div>
            </div>

            <div class="opt inline">
              <div class="opt-main">
                <span class="opt-name">显示安全评分概览条</span>
                <span class="opt-desc">在列表上方展示 0–100 安全评分与可点击体检项</span>
              </div>
              <BToggle :model-value="ui.showHealth" @update:model-value="(v) => (ui.showHealth = v)" />
            </div>
          </template>
        </section>

        <!-- 分类 -->
        <section v-else-if="activeTab === 'categories'" class="sec">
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

        <!-- 同步与备份 -->
        <section v-else-if="activeTab === 'data'" class="sec">
          <span class="sec-title">同步与备份</span>

          <div class="opt inline">
            <div class="opt-main">
              <span class="opt-name">云盘文件夹同步</span>
              <span class="opt-desc">{{ syncSummary }}</span>
            </div>
            <BButton variant="secondary" size="sm" @click="emit('open-sync')">打开云同步</BButton>
          </div>

          <div class="rule" />

          <div class="opt inline">
            <div class="opt-main">
              <span class="opt-name">备份与导入</span>
              <span class="opt-desc">支持加密备份、明文 JSON / CSV 迁移与 TXT 批量导入</span>
            </div>
            <BButton variant="secondary" size="sm" @click="emit('open-backup')">打开备份与导入</BButton>
          </div>
        </section>

        <!-- 更新 -->
        <section v-else-if="activeTab === 'update'" class="sec">
          <span class="sec-title">软件更新</span>

          <div class="opt inline">
            <div class="opt-main">
              <span class="opt-name">当前版本</span>
              <span class="opt-desc">本地构建或安装版</span>
            </div>
            <span class="ver mono">v{{ VERSION }}</span>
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

        <!-- 关于 -->
        <section v-else-if="activeTab === 'about'" class="sec">
          <span class="sec-title">关于</span>

          <div class="about-head">
            <Icon name="logo" :size="22" class="about-logo" />
            <div>
              <div class="opt-name">账号管理器</div>
              <div class="opt-desc mono">v{{ VERSION }} · 本地优先加密金库</div>
            </div>
          </div>

          <p class="opt-desc">
            账号库使用 scrypt 派生密钥与 AES-256-GCM 加密存储于本地磁盘，不主动上传任何明文数据。
          </p>

          <div class="rule" />
          <span class="sec-title">快捷键速查</span>
          <div class="kbd-grid">
            <div v-for="s in SHORTCUTS" :key="s[0]" class="kbd-item">
              <kbd class="mono">{{ s[0] }}</kbd>
              <span>{{ s[1] }}</span>
            </div>
          </div>
        </section>
      </div>
    </div>

    <CategoryModal v-if="catModal" :editing="catEditing" @close="catModal = false" />
    <ChangePasswordModal v-if="showChangePwd" @close="showChangePwd = false" />
  </BModal>
</template>

<style scoped>
.split {
  display: flex;
  gap: 20px;
  height: 440px;
}

.nav {
  width: 148px;
  flex: none;
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding-right: 14px;
  border-right: 1px solid var(--line);
}
.nav-item {
  display: flex;
  align-items: center;
  gap: 9px;
  height: 34px;
  padding: 0 10px;
  border-radius: var(--r-sm);
  font-size: var(--fs-sm);
  color: var(--text-2);
  text-align: left;
  transition:
    background-color var(--dur-1) var(--ease-out),
    color var(--dur-1) var(--ease-out);
}
.nav-item:hover {
  background: var(--bg-hover);
  color: var(--text-1);
}
.nav-item.active {
  background: var(--bg-nav-active);
  color: var(--text-1);
  font-weight: 500;
  box-shadow: inset 2px 0 0 var(--copper);
}
.nav-item.active :deep(svg) {
  color: var(--copper);
}

.pane {
  flex: 1;
  min-width: 0;
  overflow-y: auto;
  padding-right: 4px;
}

.sec {
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.sec-title {
  font-size: var(--fs-micro);
  font-weight: 500;
  line-height: 1;
  letter-spacing: var(--tracking-label);
  color: var(--text-4);
}
.rule {
  height: 1px;
  background: var(--line);
  margin: 4px 0;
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

/* 界面风格切换卡 */
.mode-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 12px;
}
.mode-card {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 10px;
  border-radius: var(--r-md);
  background: var(--bg-surface);
  border: 1px solid var(--line-strong);
  text-align: left;
  transition:
    border-color var(--dur-1) var(--ease-out),
    background-color var(--dur-1) var(--ease-out);
}
.mode-card:hover {
  border-color: var(--line-emphasis);
}
.mode-card.active {
  border-color: var(--copper);
  background: var(--copper-soft);
}
.mode-meta {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.mode-name {
  font-size: var(--fs-sm);
  font-weight: 500;
  color: var(--text-1);
}
.mode-desc {
  font-size: var(--fs-micro);
  color: var(--text-3);
}

/* 线框缩略图 */
.wire {
  width: 100%;
  height: 74px;
  border-radius: var(--r-sm);
  overflow: hidden;
  padding: 6px;
  display: flex;
  gap: 5px;
}
.wire-classic {
  background: #131417;
  border: 1px solid #2e3138;
}
.wire-classic .w-rail {
  width: 22%;
  background: #0d0e11;
  border-radius: 3px;
}
.wire-classic .w-list {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.wire-classic .w-list i {
  display: block;
  height: 12px;
  border-radius: 2px;
  background: #1a1b1f;
}
.wire-classic .w-list i.on {
  background: #24262c;
  box-shadow: inset 2px 0 0 #d98a50;
}
.wire-classic .w-panel {
  width: 34%;
  background: #17181c;
  border-radius: 3px;
  padding: 5px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.wire-classic .w-panel i {
  display: block;
  height: 8px;
  border-radius: 2px;
  background: #23252b;
}

.wire-studio {
  background: #f4f5f8;
  border: 1px solid #d8dbe3;
  flex-direction: column;
}
.wire-studio .w-top {
  height: 12px;
  border-radius: 3px;
  background: #ffffff;
  border: 1px solid #e6e8ee;
}
.wire-studio .w-cards {
  flex: 1;
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 4px;
}
.wire-studio .w-cards i {
  display: block;
  border-radius: 4px;
  background: #ffffff;
  border: 1px solid #e6e8ee;
}
.wire-studio .w-cards i:first-child {
  border-color: #5b5bd6;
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

/* 关于 */
.about-head {
  display: flex;
  align-items: center;
  gap: 12px;
}
.about-logo {
  color: var(--copper);
}
.kbd-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 8px 16px;
}
.kbd-item {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: var(--fs-meta);
  color: var(--text-2);
}
.kbd-item kbd {
  min-width: 58px;
  padding: 2px 6px;
  border-radius: var(--r-xs);
  background: var(--bg-input);
  border: 1px solid var(--line-strong);
  font-size: var(--fs-micro);
  color: var(--text-1);
  text-align: center;
}
</style>
