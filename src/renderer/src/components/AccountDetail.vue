<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from 'vue'
import Icon from './base/Icon.vue'
import BButton from './base/BButton.vue'
import {
  state,
  selectedAccount,
  stats,
  audit,
  recentlyUpdated,
  categoryById,
  selectAccount,
  setFilter,
  AUDIT,
  STALE_DAYS,
  WEAK_LEN
} from '../composables/store'
import { copySecret, copyPlain } from '../composables/clipboard'
import { relativeTime, absoluteMonth, daysSince } from '../composables/time'
import { toastSuccess } from '../composables/toast'
import type { Account } from '../../../shared/types'

const emit = defineEmits<{
  (e: 'edit', account: Account): void
  (e: 'remove', account: Account): void
  (e: 'toggle-favorite', account: Account): void
  (e: 'add-account'): void
}>()

const account = selectedAccount
const category = computed(() => (account.value ? categoryById(account.value.categoryId) : undefined))

/* ---------- 状态台 ---------- */
const dupText = computed(() => {
  const d = audit.value.duplicate
  return d.count === 0 ? '无' : `${d.groups} 组 · ${d.count} 个`
})
const weakText = computed(() => {
  const c = audit.value.weak.count
  return c === 0 ? '无' : `${c} 个`
})
const staleText = computed(() => {
  const c = audit.value.stale.count
  return c === 0 ? '无' : `${c} 个 · >${STALE_DAYS} 天`
})

function catOf(id: string): { name: string; color: string; icon: string } {
  const c = categoryById(id)
  return { name: c?.name ?? '其他', color: c?.color ?? 'var(--text-3)', icon: c?.icon ?? 'folder' }
}

/* ---------- 复制：按钮 1.6s 变勾，密码走安全条 ---------- */
const copiedKey = ref('')
let copyTimer: number | null = null

function flashCopied(key: string): void {
  copiedKey.value = key
  if (copyTimer !== null) clearTimeout(copyTimer)
  copyTimer = window.setTimeout(() => {
    copiedKey.value = ''
    copyTimer = null
  }, 1600)
}

async function copyField(text: string, key: string, secret = false): Promise<void> {
  if (!text) return
  if (secret) {
    await copySecret(text, '密码')
  } else {
    await copyPlain(text)
    toastSuccess('已复制')
  }
  flashCopied(key)
}

/* ---------- 密码明文：8s 自动遮蔽，最后 2s 眼睛转 warning ---------- */
const revealed = ref(false)
const maskExpiring = ref(false)
let revealTimer: number | null = null
let warnTimer: number | null = null

function clearRevealTimers(): void {
  if (revealTimer !== null) {
    clearTimeout(revealTimer)
    revealTimer = null
  }
  if (warnTimer !== null) {
    clearTimeout(warnTimer)
    warnTimer = null
  }
}

function hideSecret(): void {
  clearRevealTimers()
  revealed.value = false
  maskExpiring.value = false
}

function toggleReveal(): void {
  if (revealed.value) {
    hideSecret()
    return
  }
  clearRevealTimers()
  revealed.value = true
  maskExpiring.value = false
  warnTimer = window.setTimeout(() => {
    maskExpiring.value = true
  }, 6000)
  revealTimer = window.setTimeout(hideSecret, 8000)
}

watch(
  () => account.value?.id,
  () => {
    hideSecret()
    copiedKey.value = ''
  }
)

/* ---------- 密码健康：强度 + 重复 / 过短 / 久未更新 ---------- */
const strength = ref(0)
let strengthSeq = 0
watch(
  () => [account.value?.id, account.value?.password] as const,
  async ([, pw]) => {
    const seq = ++strengthSeq
    if (!pw) {
      strength.value = 0
      return
    }
    const s = await window.api.passwordStrength(pw).catch(() => 0)
    if (seq === strengthSeq) strength.value = Math.max(1, Math.min(4, s))
  },
  { immediate: true }
)
const STRENGTH_LABEL = ['', '弱', '一般', '良好', '很强']
const STRENGTH_COLOR = ['', 'var(--danger)', 'var(--warning)', 'var(--info)', 'var(--success)']

const issues = computed(() => {
  const a = account.value
  if (!a) return []
  const out: { tone: 'warn' | 'danger'; text: string; filter: string }[] = []
  if (audit.value.duplicate.ids.includes(a.id)) {
    const same = state.accounts.filter((x) => x.id !== a.id && x.password && x.password === a.password).length
    out.push({ tone: 'warn', text: `与另外 ${same} 个账号使用相同密码`, filter: AUDIT.duplicate })
  }
  if (audit.value.weak.ids.includes(a.id)) {
    out.push({ tone: 'danger', text: `密码只有 ${a.password.length} 位，建议至少 ${WEAK_LEN} 位`, filter: AUDIT.weak })
  }
  if (audit.value.stale.ids.includes(a.id)) {
    out.push({ tone: 'warn', text: `${daysSince(a.updatedAt)} 天未更新，建议定期更换`, filter: AUDIT.stale })
  }
  return out
})

onUnmounted(() => {
  clearRevealTimers()
  if (copyTimer !== null) clearTimeout(copyTimer)
})

/* ---------- 网址与时间 ---------- */
function openUrl(url: string): void {
  const withProto = /^https?:\/\//i.test(url) ? url : `https://${url}`
  window.open(withProto, '_blank')
}

function stamp(ts: number): string {
  const d = new Date(ts)
  const p = (n: number) => String(n).padStart(2, '0')
  return `${absoluteMonth(ts)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`
}
</script>

<template>
  <div class="panel">
    <!-- ============ 未选中：账号库状态台 ============ -->
    <div v-if="!account" class="console">
      <div class="chead">
        <span class="eyebrow">账号库</span>
        <span class="total mono">共 {{ stats.accounts }} 项</span>
      </div>

      <div class="trio">
        <div><div class="metric-value mono">{{ stats.accounts }}</div><div class="metric-label">账号</div></div>
        <div><div class="metric-value mono">{{ stats.favorites }}</div><div class="metric-label">收藏</div></div>
        <div><div class="metric-value mono">{{ stats.categories }}</div><div class="metric-label">分类</div></div>
      </div>

      <div class="rule" />
      <div class="section-title eyebrow">安全体检</div>
      <button class="check" type="button" @click="setFilter(AUDIT.duplicate)">
        <span class="dot" :class="audit.duplicate.count > 0 ? 'warn' : 'ok'" />
        <span class="check-label">重复密码</span>
        <span class="check-value mono" :class="{ muted: audit.duplicate.count === 0 }">{{ dupText }}</span>
      </button>
      <button class="check" type="button" @click="setFilter(AUDIT.weak)">
        <span class="dot" :class="audit.weak.count > 0 ? 'warn' : 'ok'" />
        <span class="check-label">短密码</span>
        <span class="check-value mono" :class="{ muted: audit.weak.count === 0 }">{{ weakText }}</span>
      </button>
      <button class="check" type="button" @click="setFilter(AUDIT.stale)">
        <span class="dot" :class="audit.stale.count > 0 ? 'warn' : 'ok'" />
        <span class="check-label">长期未更新</span>
        <span class="check-value mono" :class="{ muted: audit.stale.count === 0 }">{{ staleText }}</span>
      </button>

      <template v-if="recentlyUpdated.length">
        <div class="rule" />
        <div class="section-title eyebrow">最近改动</div>
        <div class="recent">
          <button v-for="a in recentlyUpdated" :key="a.id" class="recent-row" type="button" @click="selectAccount(a.id)">
            <span class="rdot" :style="{ background: catOf(a.categoryId).color }" />
            <span class="recent-name ellipsis">{{ a.title || '未命名' }}</span>
            <span class="recent-time mono">{{ relativeTime(a.updatedAt) }}</span>
          </button>
        </div>
      </template>

      <div class="console-foot">
        <p v-if="state.settings" class="policy mono">
          自动锁定 {{ state.settings.autoLockMinutes }} 分钟 · 剪贴板 {{ state.settings.clipboardClearSeconds }} 秒清空
        </p>
        <div class="add-row">
          <BButton variant="primary" class="add-btn" @click="emit('add-account')">新增账号</BButton>
          <span class="kbd mono">Ctrl N</span>
        </div>
      </div>
    </div>

    <!-- ============ 选中：账号详情 ============ -->
    <div v-else class="detail">
      <div class="dbody">
        <header class="dhead">
          <div class="cat-line">
            <span class="cat-ico" :style="{ color: category?.color || 'var(--text-3)' }">
              <Icon :name="category?.icon || 'folder'" :size="15" />
            </span>
            <span class="cat-name">{{ category?.name || '其他' }}</span>
          </div>
          <h2 class="title">{{ account.title || '未命名' }}</h2>
          <div class="actions">
            <BButton variant="secondary" size="sm" @click="emit('edit', account)">
              <Icon name="edit" :size="13" />
              编辑
            </BButton>
            <BButton
              variant="ghost"
              size="sm"
              class="fav-btn"
              :class="{ on: account.favorite }"
              @click="emit('toggle-favorite', account)"
            >
              <Icon :name="account.favorite ? 'star-filled' : 'star'" :size="13" />
              {{ account.favorite ? '已收藏' : '收藏' }}
            </BButton>
            <button class="act danger" type="button" title="删除（Ctrl ⌫）" @click="emit('remove', account)">
              <Icon name="trash" :size="14" />
              <span class="sr-only">删除</span>
            </button>
          </div>
        </header>

        <div class="fields">
          <div class="field-row">
            <span class="field-label">账号</span>
            <div class="value-box">
              <span class="value mono ellipsis" :class="{ empty: !account.username }">{{ account.username || '—' }}</span>
            </div>
            <button v-if="account.username" class="copy-btn" type="button" title="复制账号"
              @click="copyField(account.username, 'username')">
              <Icon :name="copiedKey === 'username' ? 'check' : 'copy'" :size="13" />
            </button>
          </div>

          <div class="field-row">
            <span class="field-label">密码</span>
            <div class="value-box">
              <span v-if="account.password" class="value mono ellipsis" :class="{ secret: !revealed }">
                {{ revealed ? account.password : '••••••••••' }}
              </span>
              <span v-else class="value empty">—</span>
              <button v-if="account.password" class="mini" :class="{ warn: maskExpiring }" type="button"
                :title="revealed ? '隐藏密码' : '显示密码（8 秒后自动遮蔽）'" @click="toggleReveal">
                <Icon :name="revealed ? 'eye-off' : 'eye'" :size="13" />
              </button>
            </div>
            <button v-if="account.password" class="copy-btn" type="button" title="复制密码"
              @click="copyField(account.password, 'password', true)">
              <Icon :name="copiedKey === 'password' ? 'check' : 'copy'" :size="13" />
            </button>
          </div>

          <div v-if="account.url" class="field-row">
            <span class="field-label">网址</span>
            <div class="value-box">
              <span class="value ellipsis link" title="打开网址" @click="openUrl(account.url)">{{ account.url }}</span>
              <button class="mini" type="button" title="在浏览器中打开" @click="openUrl(account.url)">
                <Icon name="external" :size="13" />
              </button>
            </div>
            <button class="copy-btn" type="button" title="复制网址" @click="copyField(account.url, 'url')">
              <Icon :name="copiedKey === 'url' ? 'check' : 'copy'" :size="13" />
            </button>
          </div>

          <div v-if="account.email" class="field-row">
            <span class="field-label">邮箱</span>
            <div class="value-box"><span class="value ellipsis">{{ account.email }}</span></div>
            <button class="copy-btn" type="button" title="复制邮箱" @click="copyField(account.email, 'email')">
              <Icon :name="copiedKey === 'email' ? 'check' : 'copy'" :size="13" />
            </button>
          </div>

          <div v-if="account.phone" class="field-row">
            <span class="field-label">手机</span>
            <div class="value-box"><span class="value ellipsis">{{ account.phone }}</span></div>
            <button class="copy-btn" type="button" title="复制手机" @click="copyField(account.phone, 'phone')">
              <Icon :name="copiedKey === 'phone' ? 'check' : 'copy'" :size="13" />
            </button>
          </div>

          <div v-if="account.tags.length" class="field-row">
            <span class="field-label">标签</span>
            <span class="tag-value">
              <span v-for="t in account.tags" :key="t" class="tag-text">#{{ t }}</span>
            </span>
          </div>
        </div>

        <section v-if="account.password" class="health">
          <div class="health-head">
            <span class="eyebrow">密码健康</span>
            <span class="health-label mono" :style="{ color: STRENGTH_COLOR[strength] }">{{ STRENGTH_LABEL[strength] }}</span>
          </div>
          <div class="health-bars">
            <span
              v-for="i in 4"
              :key="i"
              class="hbar"
              :style="{ background: i <= strength ? STRENGTH_COLOR[strength] : 'var(--line)' }"
            />
          </div>
          <button
            v-for="it in issues"
            :key="it.filter"
            class="issue"
            :class="it.tone"
            type="button"
            title="在列表中查看同类账号"
            @click="setFilter(it.filter)"
          >
            <Icon name="warning" :size="12" />
            <span class="ellipsis">{{ it.text }}</span>
          </button>
          <p v-if="!issues.length" class="issue ok">
            <Icon name="check" :size="12" />
            <span>未发现重复、过短或长期未更新</span>
          </p>
        </section>

        <section v-if="account.note" class="note-sec">
          <span class="eyebrow">备注</span>
          <p class="note">{{ account.note }}</p>
        </section>
      </div>

      <footer class="dfoot">
        <span class="updated mono">创建于 {{ stamp(account.createdAt) }}</span>
        <span class="updated mono">更新于 {{ stamp(account.updatedAt) }}</span>
      </footer>
    </div>
  </div>
</template>

<style scoped>
.panel { width: 380px; flex: none; height: 100%; display: flex; flex-direction: column; background: var(--bg-panel); border-left: 1px solid var(--line); overflow: hidden; }

/* 状态台 */
.console { flex: 1; min-height: 0; overflow-y: auto; padding: 28px 24px; display: flex; flex-direction: column; }
.chead { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; }
.total { font-size: 11px; color: var(--text-3); }
.trio { display: grid; grid-template-columns: repeat(3, 1fr); gap: 24px; margin-top: 20px; }
.metric-value { font-size: 26px; font-weight: 500; line-height: 1; color: var(--text-1); font-variant-numeric: tabular-nums; }
.metric-label { margin-top: 4px; font-size: 11px; color: var(--text-3); }
.rule { height: 1px; background: var(--line); margin: 24px 0; }
.section-title { margin-bottom: 6px; }
.check { display: flex; align-items: center; gap: 8px; width: 100%; height: 30px; text-align: left; }
.dot { width: 6px; height: 6px; border-radius: 50%; flex: none; }
.dot.warn { background: var(--warning); }
.dot.ok { background: var(--success); }
.check-label { font-size: 13px; color: var(--text-3); transition: color var(--dur-1) var(--ease-out); }
.check:hover .check-label { color: var(--text-1); }
.check-value { margin-left: auto; font-size: 12px; color: var(--text-2); }
.check-value.muted { color: var(--text-4); }
.recent { display: flex; flex-direction: column; }
.recent-row { display: flex; align-items: center; gap: 8px; width: 100%; height: 34px; text-align: left; }
.rdot { width: 5px; height: 5px; border-radius: 50%; flex: none; }
.recent-name { flex: 1; min-width: 0; font-size: 13px; color: var(--text-2); transition: color var(--dur-1) var(--ease-out); }
.recent-row:hover .recent-name { color: var(--text-1); }
.recent-time { flex: none; font-size: 11px; color: var(--text-3); }
.console-foot { margin-top: auto; padding-top: 16px; border-top: 1px solid var(--line); }
.policy { margin-bottom: 12px; font-size: 11px; color: var(--text-3); }
.add-row { display: flex; align-items: center; gap: 10px; }
.add-btn { flex: 1; height: 36px; }
.kbd { flex: none; font-size: 11px; color: var(--text-4); }

/* 详情 */
.detail { flex: 1; min-height: 0; display: flex; flex-direction: column; }
.dbody { flex: 1; min-height: 0; overflow-y: auto; padding-bottom: 4px; }
.dhead { padding: 24px 24px 0; }
.cat-line { display: flex; align-items: center; gap: 6px; }
.cat-ico { display: inline-flex; flex: none; opacity: 0.8; }
.cat-name { font-size: 11px; letter-spacing: 0.04em; color: var(--text-3); }
.title { margin-top: 10px; font-size: 20px; font-weight: 500; line-height: 1.3; color: var(--text-1); word-break: break-word; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.actions { display: flex; align-items: center; gap: 6px; margin-top: 14px; }
.actions .act.danger { margin-left: auto; }
.fav-btn.on { color: var(--copper-text); }
.fav-btn.on:hover { color: var(--copper-text); }
.act { display: inline-flex; align-items: center; justify-content: center; width: 28px; height: 28px; border-radius: var(--r-sm); color: var(--text-3); transition: background-color var(--dur-1) var(--ease-out), color var(--dur-1) var(--ease-out); }
.act:hover { background: var(--bg-hover); color: var(--text-1); }
.act.on { color: var(--copper); }
.act.danger:hover { background: var(--danger-soft); color: var(--danger); }
.fields { padding: 18px 24px 0; display: flex; flex-direction: column; gap: 10px; }
.field-row { display: flex; align-items: center; gap: 8px; min-height: 32px; }
.field-label { width: 56px; flex: none; font-size: 12px; color: var(--text-3); }
.cat-value { display: flex; align-items: center; gap: 6px; font-size: 13px; color: var(--text-2); }
.value-box { flex: 1; min-width: 0; height: 32px; padding: 0 10px; display: flex; align-items: center; gap: 8px; background: var(--bg-input); border-radius: var(--r-sm); }
.value { flex: 1; min-width: 0; font-size: 13px; color: var(--text-1); }
.value.empty { color: var(--text-4); }
.secret { letter-spacing: 0.12em; }
.link { cursor: pointer; color: var(--text-2); transition: color var(--dur-1) var(--ease-out); }
.link:hover { color: var(--text-1); text-decoration: underline; }
.mini { display: inline-flex; align-items: center; justify-content: center; width: 24px; height: 24px; flex: none; border-radius: var(--r-xs); color: var(--text-3); transition: color var(--dur-1) var(--ease-out); }
.mini:hover { color: var(--text-1); }
.mini.warn { color: var(--warning); }
.copy-btn { display: inline-flex; align-items: center; justify-content: center; width: 24px; height: 24px; flex: none; border-radius: var(--r-xs); color: var(--text-3); transition: color var(--dur-1) var(--ease-out); }
.copy-btn:hover { color: var(--text-1); }
.tag-value { flex: 1; min-width: 0; font-size: 11px; color: var(--text-3); line-height: 32px; word-break: break-word; }
.tag-text { margin-right: 6px; }
.note-sec { margin: 22px 24px 0; display: flex; flex-direction: column; gap: 8px; }
.note { padding: 8px 10px; background: var(--bg-input); border-radius: var(--r-sm); font-size: 13px; line-height: var(--lh-normal); color: var(--text-2); white-space: pre-wrap; word-break: break-word; user-select: text; }
.health { margin: 22px 24px 0; padding-top: 18px; border-top: 1px solid var(--line); display: flex; flex-direction: column; gap: 8px; }
.health-head { display: flex; align-items: center; justify-content: space-between; }
.health-label { font-size: 11px; }
.health-bars { display: flex; gap: 4px; margin-bottom: 2px; }
.hbar { flex: 1; height: 3px; border-radius: var(--r-xs); transition: background-color var(--dur-2) var(--ease-out); }
.issue { display: flex; align-items: center; gap: 6px; min-height: 22px; font-size: 12px; color: var(--text-2); text-align: left; }
.issue.warn :deep(svg) { color: var(--warning); flex: none; }
.issue.danger :deep(svg) { color: var(--danger); flex: none; }
.issue.ok { color: var(--text-3); }
.issue.ok :deep(svg) { color: var(--success); flex: none; }
button.issue:hover { color: var(--text-1); }
.dfoot { flex: none; padding: 16px 24px 20px; display: flex; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
.updated { font-size: 11px; color: var(--text-3); }
</style>
