<script setup lang="ts">
import { computed, onUnmounted, reactive, ref, watch } from 'vue'
import Icon from '../base/Icon.vue'
import BButton from '../base/BButton.vue'
import BInput from '../base/BInput.vue'
import BTextarea from '../base/BTextarea.vue'
import PasswordGenerator from '../PasswordGenerator.vue'
import {
  state,
  selectedAccount,
  audit,
  categoryById,
  selectAccount,
  setFilter,
  refreshData,
  AUDIT,
  STALE_DAYS,
  WEAK_LEN
} from '../../composables/store'
import { askRemove, toggleFavorite } from '../../composables/modals'
import { copySecret, copyPlain } from '../../composables/clipboard'
import { absoluteMonth, daysSince } from '../../composables/time'
import { toastSuccess, toastError } from '../../composables/toast'

const account = selectedAccount
const category = computed(() => (account.value ? categoryById(account.value.categoryId) : undefined))

function avatarChar(title: string, url: string, username: string): string {
  const raw = (title || url || username || '?').trim().replace(/^https?:\/\/(www\.)?/i, '')
  return (raw[0] || '?').toUpperCase()
}

/* ---------- 复制反馈 ---------- */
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

/* ---------- 密码明文 8s 自动遮蔽 ---------- */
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

/* ---------- 密码强度 ---------- */
const strength = ref(0)
let strengthSeq = 0
const STRENGTH_LABEL = ['', '弱', '一般', '良好', '很强']
const STRENGTH_COLOR = ['', 'var(--danger)', 'var(--warning)', 'var(--info)', 'var(--success)']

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

/* ---------- 原地编辑态 ---------- */
const editing = ref(false)
const saving = ref(false)
const showGen = ref(false)
const titleError = ref('')
const form = reactive({
  title: '',
  categoryId: 'platform',
  username: '',
  password: '',
  url: '',
  email: '',
  phone: '',
  tags: '',
  note: ''
})

const editStrength = ref(0)
let editStrengthSeq = 0
watch(
  () => form.password,
  async (pw) => {
    const seq = ++editStrengthSeq
    if (!pw) {
      editStrength.value = 0
      return
    }
    const r = await window.api.passwordAnalysis(pw).catch(() => null)
    if (seq === editStrengthSeq) editStrength.value = Math.max(1, Math.min(4, r?.score ?? 1))
  }
)

function startEdit(): void {
  const a = account.value
  if (!a) return
  form.title = a.title
  form.categoryId = a.categoryId
  form.username = a.username
  form.password = a.password
  form.url = a.url
  form.email = a.email
  form.phone = a.phone
  form.tags = a.tags.join(', ')
  form.note = a.note
  titleError.value = ''
  showGen.value = false
  editing.value = true
}

function cancelEdit(): void {
  editing.value = false
  showGen.value = false
  titleError.value = ''
}

async function saveEdit(): Promise<void> {
  const a = account.value
  if (!a || saving.value) return
  if (!form.title.trim()) {
    titleError.value = '请填写名称'
    return
  }
  titleError.value = ''
  saving.value = true
  try {
    await window.api.updateAccount(a.id, {
      title: form.title.trim(),
      categoryId: form.categoryId,
      username: form.username.trim(),
      password: form.password,
      url: form.url.trim(),
      email: form.email.trim(),
      phone: form.phone.trim(),
      tags: form.tags
        .split(/[,，、;；]+/)
        .map((t) => t.trim())
        .filter(Boolean),
      note: form.note.trim(),
      favorite: a.favorite
    })
    await refreshData()
    editing.value = false
    showGen.value = false
    toastSuccess('已保存修改')
  } catch {
    toastError('保存失败，请重试')
  } finally {
    saving.value = false
  }
}

function onEditKey(e: KeyboardEvent): void {
  if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
    e.preventDefault()
    void saveEdit()
  } else if (e.key === 'Escape') {
    e.stopPropagation()
    cancelEdit()
  }
}

watch(
  () => account.value?.id,
  () => {
    hideSecret()
    copiedKey.value = ''
    editing.value = false
    showGen.value = false
  }
)

onUnmounted(() => {
  clearRevealTimers()
  if (copyTimer !== null) clearTimeout(copyTimer)
})

function openUrl(url: string): void {
  const withProto = /^https?:\/\//i.test(url) ? url : `https://${url}`
  window.open(withProto, '_blank')
}

function stamp(ts: number): string {
  const d = new Date(ts)
  const p = (n: number) => String(n).padStart(2, '0')
  return `${absoluteMonth(ts)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`
}

function filterIssue(f: string): void {
  setFilter(f)
  selectAccount(null)
}
</script>

<template>
  <Transition name="fade">
    <div v-if="account" class="drawer-mask" @mousedown.self="selectAccount(null)">
      <aside class="drawer" role="dialog" aria-label="账号详情" @keydown="editing ? onEditKey($event) : undefined">
        <!-- 顶部头 -->
        <header class="dhead">
          <div class="dhead-main">
            <span class="avatar" :style="{ background: category?.color || 'var(--copper)' }">
              {{ avatarChar(account.title, account.url, account.username) }}
            </span>
            <div class="dtitles">
              <h2 class="dtitle ellipsis">{{ editing ? '编辑账号' : account.title || '未命名' }}</h2>
              <span class="dcat">
                <span class="dot" :style="{ background: category?.color || 'var(--text-3)' }" />
                {{ category?.name || '其他' }}
              </span>
            </div>
          </div>

          <div class="dtools">
            <template v-if="!editing">
              <button
                class="tool"
                :class="{ on: account.favorite }"
                type="button"
                :title="account.favorite ? '取消收藏' : '收藏'"
                @click="toggleFavorite(account)"
              >
                <Icon :name="account.favorite ? 'star-filled' : 'star'" :size="15" />
              </button>
              <button class="tool" type="button" title="原地编辑" @click="startEdit">
                <Icon name="edit" :size="15" />
              </button>
              <button class="tool danger" type="button" title="删除" @click="askRemove(account)">
                <Icon name="trash" :size="15" />
              </button>
            </template>
            <button class="tool" type="button" title="关闭（Esc）" @click="selectAccount(null)">
              <Icon name="close" :size="16" />
            </button>
          </div>
        </header>

        <!-- 原地编辑态 -->
        <div v-if="editing" class="dbody edit-body">
          <BInput v-model="form.title" label="名称" placeholder="例如：Steam / 网易邮箱" :error="titleError || undefined" autofocus />

          <div class="field">
            <span class="flabel">分类</span>
            <div class="chips">
              <button
                v-for="c in state.categories"
                :key="c.id"
                class="chip"
                :class="{ active: form.categoryId === c.id }"
                type="button"
                @click="form.categoryId = c.id"
              >
                <span class="dot" :style="{ background: c.color }" />
                {{ c.name }}
              </button>
            </div>
          </div>

          <BInput v-model="form.username" label="账号" placeholder="登录账号、手机号或邮箱" monospace />

          <div class="pw-wrap">
            <div class="pw-row">
              <BInput class="grow" v-model="form.password" type="password" label="密码" placeholder="留空表示暂不记录" monospace />
              <BButton class="gen-btn" variant="secondary" @click="showGen = !showGen">
                <Icon name="sparkles" :size="14" />
                生成
              </BButton>
            </div>
            <div v-if="form.password" class="meter">
              <div class="bars">
                <span
                  v-for="i in 4"
                  :key="i"
                  class="bar"
                  :style="{ background: i <= editStrength ? STRENGTH_COLOR[editStrength] : 'var(--line)' }"
                />
              </div>
              <span class="meter-lbl mono" :style="{ color: STRENGTH_COLOR[editStrength] }">
                {{ STRENGTH_LABEL[editStrength] }}
              </span>
            </div>
          </div>

          <Transition name="fade">
            <PasswordGenerator
              v-if="showGen"
              @use="(p) => { form.password = p; showGen = false }"
            />
          </Transition>

          <BInput v-model="form.url" label="网址" placeholder="https://" />
          <BInput v-model="form.email" label="邮箱" placeholder="name@example.com" />
          <BInput v-model="form.phone" label="手机" placeholder="选填" />
          <BInput v-model="form.tags" label="标签" placeholder="逗号分隔" />
          <BTextarea v-model="form.note" label="备注" placeholder="区服、角色名、安全提示等" :rows="3" />
        </div>

        <!-- 查看态 -->
        <div v-else class="dbody">
          <div class="fields">
            <div class="frow">
              <span class="flabel">账号</span>
              <div class="vbox">
                <span class="val mono ellipsis" :class="{ empty: !account.username }">
                  {{ account.username || '—' }}
                </span>
                <button
                  v-if="account.username"
                  class="vbtn"
                  type="button"
                  title="复制账号"
                  @click="copyField(account.username, 'username')"
                >
                  <Icon :name="copiedKey === 'username' ? 'check' : 'copy'" :size="14" />
                </button>
              </div>
            </div>

            <div class="frow">
              <span class="flabel">密码</span>
              <div class="vbox">
                <span v-if="account.password" class="val mono ellipsis" :class="{ secret: !revealed }">
                  {{ revealed ? account.password : '••••••••••' }}
                </span>
                <span v-else class="val empty">—</span>
                <button
                  v-if="account.password"
                  class="vbtn"
                  :class="{ warn: maskExpiring }"
                  type="button"
                  :title="revealed ? '隐藏密码' : '显示密码（8 秒后自动遮蔽）'"
                  @click="toggleReveal"
                >
                  <Icon :name="revealed ? 'eye-off' : 'eye'" :size="14" />
                </button>
                <button
                  v-if="account.password"
                  class="vbtn"
                  type="button"
                  title="复制密码"
                  @click="copyField(account.password, 'password', true)"
                >
                  <Icon :name="copiedKey === 'password' ? 'check' : 'copy'" :size="14" />
                </button>
              </div>
            </div>

            <div v-if="account.url" class="frow">
              <span class="flabel">网址</span>
              <div class="vbox">
                <span class="val ellipsis link" @click="openUrl(account.url)">{{ account.url }}</span>
                <button class="vbtn" type="button" title="打开网址" @click="openUrl(account.url)">
                  <Icon name="external" :size="14" />
                </button>
                <button class="vbtn" type="button" title="复制网址" @click="copyField(account.url, 'url')">
                  <Icon :name="copiedKey === 'url' ? 'check' : 'copy'" :size="14" />
                </button>
              </div>
            </div>

            <div v-if="account.email" class="frow">
              <span class="flabel">邮箱</span>
              <div class="vbox">
                <span class="val ellipsis">{{ account.email }}</span>
                <button class="vbtn" type="button" title="复制邮箱" @click="copyField(account.email, 'email')">
                  <Icon :name="copiedKey === 'email' ? 'check' : 'copy'" :size="14" />
                </button>
              </div>
            </div>

            <div v-if="account.phone" class="frow">
              <span class="flabel">手机</span>
              <div class="vbox">
                <span class="val ellipsis">{{ account.phone }}</span>
                <button class="vbtn" type="button" title="复制手机" @click="copyField(account.phone, 'phone')">
                  <Icon :name="copiedKey === 'phone' ? 'check' : 'copy'" :size="14" />
                </button>
              </div>
            </div>

            <div v-if="account.tags.length" class="frow">
              <span class="flabel">标签</span>
              <div class="tag-list">
                <span v-for="t in account.tags" :key="t" class="tag-pill">#{{ t }}</span>
              </div>
            </div>

            <div v-if="account.note" class="frow">
              <span class="flabel">备注</span>
              <p class="note">{{ account.note }}</p>
            </div>
          </div>

          <section v-if="account.password" class="health">
            <div class="hhead">
              <span class="eyebrow">密码健康</span>
              <span class="mono hlabel" :style="{ color: STRENGTH_COLOR[strength] }">
                {{ STRENGTH_LABEL[strength] }}
              </span>
            </div>
            <div class="bars">
              <span
                v-for="i in 4"
                :key="i"
                class="bar"
                :style="{ background: i <= strength ? STRENGTH_COLOR[strength] : 'var(--line)' }"
              />
            </div>
            <button
              v-for="it in issues"
              :key="it.filter"
              class="issue"
              :class="it.tone"
              type="button"
              @click="filterIssue(it.filter)"
            >
              <Icon name="warning" :size="13" />
              <span>{{ it.text }}</span>
            </button>
            <p v-if="!issues.length" class="issue ok">
              <Icon name="check" :size="13" />
              <span>未发现重复、过短或长期未更新</span>
            </p>
          </section>
        </div>

        <!-- 底部 -->
        <footer class="dfoot">
          <template v-if="editing">
            <span class="kbd mono">Ctrl+Enter 保存</span>
            <BButton variant="ghost" size="sm" @click="cancelEdit">取消</BButton>
            <BButton variant="primary" size="sm" :loading="saving" @click="saveEdit">保存修改</BButton>
          </template>
          <template v-else>
            <span class="stamp mono">创建于 {{ stamp(account.createdAt) }}</span>
            <span class="stamp mono">更新于 {{ stamp(account.updatedAt) }}</span>
          </template>
        </footer>
      </aside>
    </div>
  </Transition>
</template>

<style scoped>
.drawer-mask {
  position: absolute;
  inset: 0;
  z-index: 950;
  background: var(--overlay);
  display: flex;
  justify-content: flex-end;
}
.drawer {
  width: 420px;
  max-width: 92vw;
  height: 100%;
  background: var(--bg-panel);
  border-left: 1px solid var(--line);
  box-shadow: var(--shadow-pop);
  display: flex;
  flex-direction: column;
  animation: slide-in var(--dur-3) var(--ease-out);
}
@keyframes slide-in {
  from {
    transform: translateX(24px);
    opacity: 0;
  }
}

.dhead {
  flex: none;
  padding: 18px 20px;
  border-bottom: 1px solid var(--line);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.dhead-main {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
}
.avatar {
  width: 38px;
  height: 38px;
  border-radius: var(--r-sm);
  color: #ffffff;
  font-size: 16px;
  font-weight: 600;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: none;
}
.dtitles {
  min-width: 0;
}
.dtitle {
  font-size: var(--fs-lg);
  font-weight: 600;
  color: var(--text-1);
}
.dcat {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: var(--fs-meta);
  color: var(--text-3);
}
.dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  flex: none;
}
.dtools {
  display: flex;
  align-items: center;
  gap: 4px;
  flex: none;
}
.tool {
  width: 30px;
  height: 30px;
  border-radius: var(--r-sm);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: var(--text-3);
}
.tool:hover {
  background: var(--bg-hover);
  color: var(--text-1);
}
.tool.on {
  color: var(--warning);
}
.tool.danger:hover {
  background: var(--danger-soft);
  color: var(--danger);
}

.dbody {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 18px 20px;
}
.edit-body {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.field {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.flabel {
  font-size: var(--fs-meta);
  color: var(--text-3);
}
.chips {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}
.chip {
  height: 26px;
  padding: 0 9px;
  border-radius: var(--r-sm);
  border: 1px solid var(--line);
  background: var(--bg-surface);
  font-size: var(--fs-micro);
  color: var(--text-2);
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.chip.active {
  border-color: var(--copper);
  background: var(--copper-soft);
  color: var(--copper-text);
}
.pw-wrap {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.pw-row {
  display: flex;
  align-items: flex-end;
  gap: 8px;
}
.grow {
  flex: 1;
}
.gen-btn {
  height: 34px;
}
.meter {
  display: flex;
  align-items: center;
  gap: 8px;
}
.meter-lbl {
  font-size: var(--fs-micro);
}

.fields {
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.frow {
  display: flex;
  flex-direction: column;
  gap: 5px;
}
.vbox {
  min-height: 36px;
  padding: 0 10px;
  border-radius: var(--r-sm);
  background: var(--bg-input);
  border: 1px solid var(--line);
  display: flex;
  align-items: center;
  gap: 6px;
}
.val {
  flex: 1;
  min-width: 0;
  font-size: var(--fs-sm);
  color: var(--text-1);
  user-select: text;
}
.val.empty {
  color: var(--text-4);
}
.secret {
  letter-spacing: 0.12em;
}
.link {
  cursor: pointer;
  color: var(--copper-text);
}
.link:hover {
  text-decoration: underline;
}
.vbtn {
  width: 26px;
  height: 26px;
  border-radius: var(--r-xs);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: var(--text-3);
  flex: none;
}
.vbtn:hover {
  background: var(--bg-hover);
  color: var(--text-1);
}
.vbtn.warn {
  color: var(--warning);
}

.tag-list {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.tag-pill {
  padding: 2px 8px;
  border-radius: var(--r-xs);
  background: var(--bg-input);
  font-size: var(--fs-meta);
  color: var(--text-2);
}
.note {
  padding: 10px 12px;
  border-radius: var(--r-sm);
  background: var(--bg-input);
  border: 1px solid var(--line);
  font-size: var(--fs-sm);
  line-height: 1.6;
  color: var(--text-2);
  white-space: pre-wrap;
  word-break: break-word;
  user-select: text;
}

.health {
  margin-top: 20px;
  padding-top: 16px;
  border-top: 1px solid var(--line);
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.hhead {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.hlabel {
  font-size: var(--fs-micro);
}
.bars {
  flex: 1;
  display: flex;
  gap: 4px;
}
.bar {
  flex: 1;
  height: 3px;
  border-radius: var(--r-xs);
}
.issue {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: var(--fs-meta);
  color: var(--text-2);
  text-align: left;
}
.issue.warn :deep(svg) {
  color: var(--warning);
  flex: none;
}
.issue.danger :deep(svg) {
  color: var(--danger);
  flex: none;
}
.issue.ok {
  color: var(--text-3);
}
.issue.ok :deep(svg) {
  color: var(--success);
  flex: none;
}

.dfoot {
  flex: none;
  padding: 14px 20px;
  border-top: 1px solid var(--line);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}
.stamp,
.kbd {
  font-size: var(--fs-micro);
  color: var(--text-4);
}
.kbd {
  margin-right: auto;
}
</style>
