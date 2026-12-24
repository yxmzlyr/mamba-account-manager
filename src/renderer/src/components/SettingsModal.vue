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
import { ui, setPrismBg, setCardSkin, type PrismBgMode, type CardSkin } from '../composables/ui'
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

const BG_MODES: { id: PrismBgMode; name: string; desc: string }[] = [
  { id: 'nebula', name: '影棚点阵', desc: '建筑微点阵 + 光标柔光' },
  { id: 'aurora', name: '丝绸暗幕', desc: '低饱和柔光流幕漫射' },
  { id: 'rays', name: '美术馆光束', desc: '斜向展厅聚光光束' },
  { id: 'topo', name: '等高线地形', desc: '精密地图等高线纹路' },
  { id: 'mesh', name: '建筑经纬网', desc: '地平线 + 3D 透视网格' }
]

const CARD_SKINS: { id: CardSkin; name: string; desc: string }[] = [
  { id: 'titanium', name: '曜石钛金', desc: '阳极拉丝钛金属 + 银白扫光' },
  { id: 'obsidian-gold', name: '黑金锻造', desc: '哑光黑金 + 香槟金切边' },
  { id: 'frosted-glass', name: '冰川磨砂', desc: '通透磨砂玻璃 + 冰晶高光' },
  { id: 'carbon', name: '碳纤编织', desc: '2×2 斜纹碳纤维 + 竞速饰条' },
  { id: 'pearl', name: '珠光镀铬', desc: '缎面珠光贝母 + 柔和色散' }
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
    checking.value = s.state === 'checking'
  })
  try {
    const cur = await window.api.getUpdateStatus()
    if (cur && cur.state !== 'idle') {
      updStatus.value = cur
      checking.value = cur.state === 'checking'
    }
  } catch {
    /* 静默降级 */
  }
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
    if (r) updStatus.value = r
  } catch {
    updStatus.value = { state: 'error', message: '请求失败' }
  } finally {
    checking.value = false
  }
}

async function startDownload(): Promise<void> {
  updStatus.value = { state: 'downloading', percent: 0, version: updStatus.value.version }
  try {
    const r = await window.api.downloadUpdate()
    if (r && r.state !== 'idle') updStatus.value = r
  } catch {
    updStatus.value = { state: 'error', message: '下载失败' }
  }
}

function dismissUpdate(): void {
  updStatus.value = { state: 'idle' }
}

function installNow(): void {
  void window.api.installUpdate()
}

const updText = computed(() => {
  switch (updStatus.value.state) {
    case 'checking':
      return '正在检查更新'
    case 'available':
      return `发现新版本 v${updStatus.value.version || ''}`
    case 'not-available':
      return '当前已是最新版本'
    case 'downloading':
      return `正在下载 ${updStatus.value.percent ?? 0}%`
    case 'downloaded':
      return `新版本 ${updStatus.value.version ? `v${updStatus.value.version} ` : ''}已下载就绪`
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

        <!-- 界面：背景皮肤 & 卡片材质皮肤 -->
        <section v-else-if="activeTab === 'appearance'" class="sec">
          <span class="sec-title">空间背景皮肤</span>
          <span class="opt-desc">作用于主界面、锁屏与建库页，也可在顶栏星芒按钮切换或为单个账号上传壁纸</span>

          <div class="bg-grid">
            <button
              v-for="b in BG_MODES"
              :key="b.id"
              class="mode-card"
              :class="{ active: ui.bg === b.id }"
              type="button"
              @click="setPrismBg(b.id)"
            >
              <div class="wire" :class="`wire-${b.id}`" aria-hidden="true">
                <span class="wlamp" />
                <span v-if="b.id === 'nebula'" class="wdots" />
                <span v-else-if="b.id === 'aurora'" class="waurora" />
                <span v-else-if="b.id === 'rays'" class="wrays" />
                <span v-else-if="b.id === 'topo'" class="wtopo" />
                <span v-else class="wfloor" />
              </div>
              <div class="mode-meta">
                <span class="mode-name">{{ b.name }}</span>
                <span class="mode-desc">{{ b.desc }}</span>
              </div>
            </button>
          </div>

          <span class="sec-title" style="margin-top: 10px">卡片材质皮肤</span>
          <span class="opt-desc">全局默认卡面材质；翻转任意卡片背面也可单独指定或上传卡图</span>

          <div class="skin-grid">
            <button
              v-for="s in CARD_SKINS"
              :key="s.id"
              class="mode-card"
              :class="{ active: ui.cardSkin === s.id }"
              type="button"
              @click="setCardSkin(s.id)"
            >
              <div class="skin-preview" :class="`sp-${s.id}`" aria-hidden="true">
                <span class="sp-chip" />
                <span class="sp-line" />
              </div>
              <div class="mode-meta">
                <span class="mode-name">{{ s.name }}</span>
                <span class="mode-desc">{{ s.desc }}</span>
              </div>
            </button>
          </div>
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
            <template v-if="updStatus.state === 'available'">
              <BButton variant="primary" size="sm" @click="startDownload">立即下载</BButton>
              <BButton variant="secondary" size="sm" @click="dismissUpdate">暂不更新</BButton>
            </template>
            <template v-else-if="updStatus.state === 'downloading'">
              <div class="upd-bar" aria-hidden="true">
                <div class="upd-fill" :style="{ width: `${updStatus.percent ?? 0}%` }" />
              </div>
            </template>
            <template v-else-if="updStatus.state === 'downloaded'">
              <BButton variant="primary" size="sm" @click="installNow">立即重启并更新</BButton>
            </template>
            <template v-else>
              <BButton variant="secondary" size="sm" :loading="checking" @click="checkUpdate">检查更新</BButton>
            </template>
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

/* 背景氛围切换卡 */
.bg-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 10px;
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
  gap: 3px;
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
.wire {
  position: relative;
  width: 100%;
  height: 76px;
  border-radius: var(--r-sm);
  background: #06070b;
  border: 1px solid var(--line-strong);
  overflow: hidden;
}
.wlamp {
  position: absolute;
  top: 0;
  left: 50%;
  transform: translateX(-50%);
  width: 55%;
  height: 2px;
  background: linear-gradient(90deg, transparent, #7dd3fc, #c084fc, transparent);
}
.wfloor {
  position: absolute;
  inset: auto -10% -6px -10%;
  height: 36px;
  background-image:
    linear-gradient(to right, rgba(125, 211, 252, 0.25) 1px, transparent 1px),
    linear-gradient(to bottom, rgba(125, 211, 252, 0.25) 1px, transparent 1px);
  background-size: 14px 10px;
  mask-image: linear-gradient(to top, #000 10%, transparent);
}
.waurora {
  position: absolute;
  inset: 14px -10% 8px -10%;
  background: radial-gradient(circle at 30% 45%, rgba(56, 189, 248, 0.35), transparent 55%),
    radial-gradient(circle at 75% 55%, rgba(192, 132, 252, 0.35), transparent 55%);
  filter: blur(8px);
}
.wrays {
  position: absolute;
  inset: 0;
  background:
    linear-gradient(155deg, transparent 35%, rgba(125, 211, 252, 0.22) 48%, transparent 60%),
    linear-gradient(205deg, transparent 35%, rgba(192, 132, 252, 0.2) 48%, transparent 60%);
}
.wdots {
  position: absolute;
  inset: 8px;
  background-image: radial-gradient(rgba(255, 255, 255, 0.16) 1px, transparent 1px);
  background-size: 10px 10px;
}
.wtopo {
  position: absolute;
  inset: 0;
  opacity: 0.36;
  background-image: radial-gradient(ellipse 48px 26px at 55% 52%, transparent 60%, rgba(255, 255, 255, 0.4) 64%, transparent 68%),
    radial-gradient(ellipse 76px 42px at 55% 52%, transparent 72%, rgba(255, 255, 255, 0.26) 75%, transparent 78%);
}

/* 卡片材质皮肤预览 */
.skin-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 10px;
}
.skin-preview {
  position: relative;
  width: 100%;
  height: 54px;
  border-radius: 8px;
  border: 1px solid rgba(255, 255, 255, 0.18);
  padding: 8px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  overflow: hidden;
}
.sp-chip {
  width: 12px;
  height: 9px;
  border-radius: 2px;
  background: rgba(255, 255, 255, 0.28);
}
.sp-line {
  width: 56%;
  height: 4px;
  border-radius: 99px;
  background: rgba(255, 255, 255, 0.28);
}
.sp-titanium {
  background: linear-gradient(145deg, #21242e, #0d0f14);
}
.sp-obsidian-gold {
  border-color: rgba(230, 197, 135, 0.42);
  background: linear-gradient(145deg, #1b1812, #090806);
}
.sp-obsidian-gold .sp-chip {
  background: rgba(230, 197, 135, 0.52);
}
.sp-frosted-glass {
  border-color: rgba(255, 255, 255, 0.35);
  background: linear-gradient(145deg, rgba(255, 255, 255, 0.2), rgba(255, 255, 255, 0.05));
}
.sp-carbon {
  background:
    repeating-linear-gradient(45deg, rgba(255, 255, 255, 0.06) 0 2px, transparent 2px 5px),
    repeating-linear-gradient(-45deg, rgba(0, 0, 0, 0.4) 0 2px, transparent 2px 5px),
    #13151a;
}
.sp-pearl {
  background: linear-gradient(135deg, #232738, #12141e 55%, #1d1b2e);
}
.sp-pearl::after {
  content: '';
  position: absolute;
  inset: 0;
  background: linear-gradient(120deg, transparent 25%, rgba(186, 230, 253, 0.22) 48%, rgba(221, 214, 254, 0.22) 58%, transparent 80%);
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
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}
.upd-bar {
  width: 140px;
  height: 6px;
  border-radius: 99px;
  background: rgba(255, 255, 255, 0.08);
  overflow: hidden;
}
.upd-fill {
  height: 100%;
  border-radius: 99px;
  background: var(--copper);
  transition: width 180ms ease;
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
