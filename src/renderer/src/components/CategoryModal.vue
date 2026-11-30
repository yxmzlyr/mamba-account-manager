<script setup lang="ts">
import { ref, computed } from 'vue'
import Icon from './base/Icon.vue'
import BModal from './base/BModal.vue'
import BInput from './base/BInput.vue'
import BButton from './base/BButton.vue'
import { refreshData } from '../composables/store'
import { toastSuccess, toastError } from '../composables/toast'
import type { Category } from '../../shared/types'

const props = defineProps<{ editing: Category | null }>()
const emit = defineEmits<{ (e: 'close'): void }>()

const icons = [
  'globe',
  'gamepad',
  'folder',
  'tag',
  'key',
  'mail',
  'phone',
  'note',
  'link',
  'shield',
  'lock',
  'star',
  'sparkles',
  'sync',
  'clock',
  'search'
]

const colors = [
  { v: '#c98a58', label: '铜橙' },
  { v: '#7f9cc4', label: '蓝灰' },
  { v: '#7fa98a', label: '松绿' },
  { v: '#c2a15c', label: '赭黄' },
  { v: '#b3777c', label: '枣红' },
  { v: '#8e8fa8', label: '紫灰' },
  { v: '#6f9fa3', label: '青灰' },
  { v: '#8a8f96', label: '中性灰' }
]

const name = ref(props.editing?.name ?? '')
const icon = ref(props.editing?.icon ?? 'tag')
const color = ref(props.editing?.color ?? colors[0].v)
const error = ref('')
const saving = ref(false)
const deleting = ref(false)
const confirmDelete = ref(false)

const canDelete = computed(() => !!props.editing && !props.editing.builtin)

async function save(): Promise<void> {
  error.value = ''
  if (!name.value.trim()) {
    error.value = '请填写分类名称'
    return
  }
  saving.value = true
  try {
    if (props.editing) {
      await window.api.updateCategory(props.editing.id, {
        name: name.value.trim(),
        icon: icon.value,
        color: color.value
      })
    } else {
      await window.api.addCategory(name.value.trim(), icon.value, color.value)
    }
    await refreshData()
    toastSuccess(props.editing ? '分类已更新' : '分类已创建')
    emit('close')
  } catch {
    error.value = '保存失败，请重试'
  } finally {
    saving.value = false
  }
}

async function remove(): Promise<void> {
  if (!props.editing) return
  deleting.value = true
  try {
    await window.api.deleteCategory(props.editing.id)
    await refreshData()
    toastSuccess('分类已删除，账号已移到「其他」')
    emit('close')
  } catch {
    toastError('删除失败，请重试')
  } finally {
    deleting.value = false
    confirmDelete.value = false
  }
}
</script>

<template>
  <BModal :title="editing ? '编辑分类' : '新建分类'" :width="420" @close="emit('close')">
    <div class="form">
      <BInput v-model="name" label="名称" placeholder="例如：邮箱 / 社交 / 网盘" :error="error || undefined" autofocus />

      <div class="field">
        <span class="label">图标</span>
        <div class="icon-grid" role="radiogroup" aria-label="图标">
          <button
            v-for="i in icons"
            :key="i"
            class="icon-item"
            :class="{ active: icon === i }"
            type="button"
            role="radio"
            :aria-checked="icon === i"
            :aria-label="i"
            @click="icon = i"
          >
            <Icon :name="i" :size="18" />
          </button>
        </div>
      </div>

      <div class="field">
        <span class="label">颜色</span>
        <div class="color-grid" role="radiogroup" aria-label="颜色">
          <button
            v-for="c in colors"
            :key="c.v"
            class="swatch"
            :class="{ active: color === c.v }"
            type="button"
            role="radio"
            :aria-checked="color === c.v"
            :aria-label="c.label"
            :style="{ background: c.v }"
            @click="color = c.v"
          />
        </div>
      </div>

      <div v-if="canDelete" class="danger-row">
        <template v-if="confirmDelete">
          <span class="danger-text">删除后该分类下的账号移到「其他」</span>
          <BButton variant="ghost" size="sm" @click="confirmDelete = false">取消</BButton>
          <BButton variant="danger" size="sm" :loading="deleting" @click="remove">删除</BButton>
        </template>
        <BButton v-else variant="danger" size="sm" @click="confirmDelete = true">删除分类</BButton>
      </div>
    </div>

    <template #footer>
      <BButton variant="ghost" @click="emit('close')">取消</BButton>
      <BButton :loading="saving" @click="save">保存</BButton>
    </template>
  </BModal>
</template>

<style scoped>
.form {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.field {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.label {
  font-size: var(--fs-meta);
  line-height: 1;
  color: var(--text-3);
}
.icon-grid {
  display: grid;
  grid-template-columns: repeat(8, 32px);
  gap: 6px;
}
.icon-item {
  display: inline-flex;
  width: 32px;
  height: 32px;
  align-items: center;
  justify-content: center;
  border: 1px solid var(--line);
  border-radius: var(--r-sm);
  color: var(--text-3);
  transition:
    background-color var(--dur-1) var(--ease-out),
    border-color var(--dur-1) var(--ease-out),
    color var(--dur-1) var(--ease-out);
}
.icon-item:hover {
  border-color: var(--line-emphasis);
  color: var(--text-1);
}
.icon-item.active {
  background: var(--copper-soft);
  border-color: var(--copper-line);
  color: var(--copper);
}
.color-grid {
  display: flex;
  gap: 10px;
}
.swatch {
  width: 24px;
  height: 24px;
  border-radius: 50%;
  flex: none;
}
.swatch.active {
  outline: 2px solid var(--text-1);
  outline-offset: 2px;
}
.danger-row {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  padding-top: 12px;
  border-top: 1px solid var(--line);
}
.danger-text {
  margin-right: auto;
  font-size: var(--fs-meta);
  color: var(--text-3);
}
</style>
