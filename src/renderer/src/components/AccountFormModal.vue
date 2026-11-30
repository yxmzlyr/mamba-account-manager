<script setup lang="ts">
import { ref, reactive, computed, watch, onMounted, onUnmounted } from 'vue'
import BModal from './base/BModal.vue'
import BInput from './base/BInput.vue'
import BTextarea from './base/BTextarea.vue'
import BButton from './base/BButton.vue'
import Icon from './base/Icon.vue'
import PasswordGenerator from './PasswordGenerator.vue'
import { state, refreshData, filteredAccounts, selectAccount, setFilter } from '../composables/store'
import { toastSuccess } from '../composables/toast'
import type { Account } from '../../shared/types'

const props = defineProps<{ editing: Account | null }>()
const emit = defineEmits<{ (e: 'close'): void }>()

const form = reactive({
  title: props.editing?.title ?? '',
  categoryId: props.editing?.categoryId ?? (state.categories[0]?.id || 'platform'),
  username: props.editing?.username ?? '',
  password: props.editing?.password ?? '',
  url: props.editing?.url ?? '',
  email: props.editing?.email ?? '',
  phone: props.editing?.phone ?? '',
  tags: props.editing?.tags.join(', ') ?? '',
  note: props.editing?.note ?? ''
})

const initial = JSON.stringify(form)
const dirty = computed(() => JSON.stringify(form) !== initial)

const isEdit = computed(() => !!props.editing)
const hasExtra = computed(
  () => !!(props.editing?.url || props.editing?.email || props.editing?.phone || props.editing?.note || props.editing?.tags.length)
)
const expanded = ref(hasExtra.value)

const showGen = ref(false)
const saving = ref(false)
const titleError = ref('')
const saveError = ref('')
const confirmDiscard = ref(false)

/* ---------- 密码强度 ---------- */
const strength = ref(0)
const tips = ref<string[]>([])
let strengthSeq = 0

async function refreshStrength(): Promise<void> {
  const seq = ++strengthSeq
  if (!form.password) {
    strength.value = 0
    tips.value = []
    return
  }
  const r = await window.api.passwordAnalysis(form.password).catch(() => null)
  if (seq !== strengthSeq) return
  strength.value = r?.score ?? 0
  tips.value = r?.suggestions ?? []
}

watch(() => form.password, refreshStrength)

const level = computed(() => Math.max(1, Math.min(4, strength.value)))
const strengthLabel = computed(() => ['', '弱', '一般', '良好', '很强'][level.value])

function usePassword(p: string): void {
  form.password = p
  showGen.value = false
}

/* ---------- 保存 ---------- */
async function save(): Promise<void> {
  if (confirmDiscard.value) return
  titleError.value = ''
  saveError.value = ''
  if (!form.title.trim()) {
    titleError.value = '请填写名称'
    return
  }
  saving.value = true
  try {
    const payload = {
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
      favorite: props.editing?.favorite ?? false
    }
    if (props.editing) {
      await window.api.updateAccount(props.editing.id, payload)
      await refreshData()
    } else {
      const created = await window.api.addAccount(payload)
      await refreshData()
      // 当前视图藏起了新账号（收藏 / 审计视图）时退回「全部账号」，再选中
      if (!filteredAccounts.value.some((a) => a.id === created.id)) {
        setFilter('all')
        if (!filteredAccounts.value.some((a) => a.id === created.id)) state.search = ''
      }
      selectAccount(created.id)
    }
    toastSuccess(props.editing ? '已保存修改' : '已新增账号')
    emit('close')
  } catch {
    saveError.value = '保存失败，请重试'
  } finally {
    saving.value = false
  }
}

/* ---------- 关闭：有改动时轻确认一次 ---------- */
function requestClose(): void {
  if (confirmDiscard.value) {
    emit('close')
    return
  }
  if (dirty.value) {
    confirmDiscard.value = true
    return
  }
  emit('close')
}

function onKey(e: KeyboardEvent): void {
  if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
    e.preventDefault()
    void save()
  }
}
onMounted(() => {
  void refreshStrength()
  window.addEventListener('keydown', onKey)
})
onUnmounted(() => window.removeEventListener('keydown', onKey))
</script>

<template>
  <BModal :title="isEdit ? '编辑账号' : '新增账号'" :width="480" @close="requestClose">
    <div class="form">
      <BInput
        v-model="form.title"
        label="名称"
        placeholder="例如：Steam / 网易邮箱"
        :error="titleError || undefined"
        autofocus
      />

      <BInput v-model="form.username" label="账号" placeholder="登录账号、手机号或邮箱" monospace />

      <div class="pw">
        <div class="pw-row">
          <BInput
            class="grow"
            v-model="form.password"
            type="password"
            label="密码"
            placeholder="留空表示暂不记录"
            monospace
          />
          <BButton class="gen-btn" variant="secondary" @click="showGen = !showGen">
            <Icon name="sparkles" :size="14" />
            生成
          </BButton>
        </div>

        <div v-if="form.password" class="meter">
          <div class="bars">
            <span v-for="i in 4" :key="i" class="bar" :class="[`lv${level}`, { on: i <= level }]" />
          </div>
          <span class="meter-text mono">{{ strengthLabel }}</span>
        </div>
        <p v-if="form.password && tips.length" class="tip">{{ tips[0] }}</p>
        <p v-else-if="!form.password" class="hint">未填写密码，仍可保存</p>
      </div>

      <Transition name="fade">
        <PasswordGenerator v-if="showGen" @use="usePassword" />
      </Transition>

      <div class="field">
        <span class="label">分类</span>
        <div class="chips" role="radiogroup" aria-label="分类">
          <button
            v-for="c in state.categories"
            :key="c.id"
            class="chip"
            :class="{ active: form.categoryId === c.id }"
            type="button"
            role="radio"
            :aria-checked="form.categoryId === c.id"
            @click="form.categoryId = c.id"
          >
            <span class="chip-dot" :style="{ background: c.color }" />
            {{ c.name }}
          </button>
        </div>
      </div>

      <div class="more">
        <button class="more-head" type="button" :aria-expanded="expanded" @click="expanded = !expanded">
          <Icon :name="expanded ? 'chevron-up' : 'chevron-down'" :size="12" />
          更多信息
        </button>
        <div v-if="expanded" class="more-body">
          <BInput v-model="form.url" label="网址" placeholder="https://" />
          <BInput v-model="form.email" label="邮箱" placeholder="name@example.com" />
          <BInput v-model="form.phone" label="手机" placeholder="选填" />
          <BInput v-model="form.tags" label="标签" placeholder="逗号分隔，例如：工作, 常用" />
          <BTextarea v-model="form.note" label="备注" placeholder="区服、角色名、安全提示等" :rows="3" />
        </div>
      </div>

      <p v-if="saveError" class="save-err">{{ saveError }}</p>
    </div>

    <template #footer>
      <template v-if="confirmDiscard">
        <span class="discard">放弃未保存的修改？</span>
        <BButton variant="ghost" @click="confirmDiscard = false">继续编辑</BButton>
        <BButton variant="danger" @click="emit('close')">放弃</BButton>
      </template>
      <template v-else>
        <span class="kbd mono">Ctrl+Enter</span>
        <BButton variant="ghost" @click="requestClose">取消</BButton>
        <BButton :loading="saving" @click="save">保存</BButton>
      </template>
    </template>
  </BModal>
</template>

<style scoped>
.form {
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.grow {
  flex: 1;
  min-width: 0;
}
.pw {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.pw-row {
  display: flex;
  align-items: flex-end;
  gap: 8px;
}
.gen-btn {
  height: 34px;
}

/* 强度条：4 段 3px 细条 */
.meter {
  display: flex;
  align-items: center;
  gap: 8px;
}
.bars {
  flex: 1;
  display: flex;
  gap: 4px;
}
.bar {
  flex: 1;
  height: 3px;
  border-radius: 2px;
  background: var(--line);
  transition: background-color var(--dur-2) var(--ease-out);
}
.bar.on.lv1 {
  background: var(--danger);
}
.bar.on.lv2 {
  background: var(--warning);
}
.bar.on.lv3 {
  background: var(--info);
}
.bar.on.lv4 {
  background: var(--success);
}
.meter-text {
  flex: none;
  width: 26px;
  text-align: right;
  font-size: var(--fs-micro);
  color: var(--text-3);
}
.hint {
  font-size: var(--fs-meta);
  color: var(--text-4);
}
.tip {
  font-size: var(--fs-meta);
  line-height: 1.5;
  color: var(--warning);
}

.field {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.label {
  font-size: var(--fs-meta);
  line-height: 1;
  color: var(--text-3);
}
.chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 28px;
  padding: 0 10px;
  border-radius: var(--r-sm);
  border: 1px solid var(--line);
  background: var(--bg-surface);
  color: var(--text-2);
  font-size: var(--fs-meta);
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
.chip-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  flex: none;
}

/* 折叠行 */
.more {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.more-head {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  align-self: flex-start;
  height: 22px;
  padding: 0;
  font-size: var(--fs-micro);
  font-weight: 500;
  letter-spacing: var(--tracking-label);
  color: var(--text-4);
  transition: color var(--dur-1) var(--ease-out);
}
.more-head:hover {
  color: var(--text-2);
}
.more-body {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding-left: 12px;
  border-left: 1px solid var(--line);
}

.save-err {
  font-size: var(--fs-meta);
  color: var(--danger);
}
.discard {
  margin-right: auto;
  font-size: var(--fs-meta);
  color: var(--text-2);
}
.kbd {
  margin-right: auto;
  font-size: var(--fs-micro);
  color: var(--text-4);
}
</style>
