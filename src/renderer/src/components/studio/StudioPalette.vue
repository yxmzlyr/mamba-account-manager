<script setup lang="ts">
import { ref, computed, watch, onMounted, onUnmounted } from 'vue'
import Icon from '../base/Icon.vue'
import { state, recentlyUpdated, categoryById, selectAccount } from '../../composables/store'
import { ui, setUiMode, toggleStudioTheme } from '../../composables/ui'
import { addAccount, openSettings, openSync, openBackup, lockNow } from '../../composables/modals'
import { copySecret } from '../../composables/clipboard'
import { toastInfo } from '../../composables/toast'
import type { Account } from '../../../../shared/types'

const emit = defineEmits<{ (e: 'close'): void }>()

const q = ref('')
const inputEl = ref<HTMLInputElement | null>(null)
const activeIdx = ref(0)

interface PaletteItem {
  key: string
  kind: 'account' | 'command'
  title: string
  sub?: string
  icon: string
  color?: string
  account?: Account
  run: (shift?: boolean) => void
}

const commands = computed<PaletteItem[]>(() => [
  {
    key: 'cmd-add',
    kind: 'command',
    title: '新增账号',
    sub: 'Ctrl N',
    icon: 'plus',
    run: () => addAccount()
  },
  {
    key: 'cmd-theme',
    kind: 'command',
    title: '切换浅色 / 暗色主题',
    sub: '工作室',
    icon: 'sun',
    run: () => toggleStudioTheme()
  },
  {
    key: 'cmd-layout',
    kind: 'command',
    title: ui.layout === 'grid' ? '切换为紧凑列表视图' : '切换为卡片网格视图',
    sub: '视图',
    icon: ui.layout === 'grid' ? 'list' : 'grid',
    run: () => {
      ui.layout = ui.layout === 'grid' ? 'list' : 'grid'
    }
  },
  {
    key: 'cmd-settings',
    kind: 'command',
    title: '打开设置',
    sub: 'Ctrl ,',
    icon: 'settings',
    run: () => openSettings()
  },
  {
    key: 'cmd-sync',
    kind: 'command',
    title: '云盘文件夹同步',
    sub: '同步',
    icon: 'sync',
    run: () => openSync()
  },
  {
    key: 'cmd-backup',
    kind: 'command',
    title: '备份与导入',
    sub: '备份 / TXT',
    icon: 'download',
    run: () => openBackup()
  },
  {
    key: 'cmd-classic',
    kind: 'command',
    title: '切换到经典界面',
    sub: '暗色铜橙 · 三栏',
    icon: 'palette',
    run: () => setUiMode('classic')
  },
  {
    key: 'cmd-lock',
    kind: 'command',
    title: '锁定账号库',
    sub: 'Ctrl L',
    icon: 'lock',
    run: () => void lockNow()
  }
])

function toAccountItem(a: Account): PaletteItem {
  const cat = categoryById(a.categoryId)
  return {
    key: 'acc-' + a.id,
    kind: 'account',
    title: a.title || '未命名',
    sub: a.username || a.email || cat?.name || '—',
    icon: cat?.icon || 'folder',
    color: cat?.color,
    account: a,
    run: (shift?: boolean) => {
      if (shift) {
        selectAccount(a.id)
        return
      }
      if (!a.password) {
        selectAccount(a.id)
        toastInfo('该账号未填写密码，已打开详情')
        return
      }
      void copySecret(a.password, '密码')
    }
  }
}

const items = computed<PaletteItem[]>(() => {
  const needle = q.value.trim().toLowerCase()
  if (!needle) {
    return [
      ...commands.value.slice(0, 4),
      ...recentlyUpdated.value.map(toAccountItem),
      ...commands.value.slice(4)
    ]
  }
  const matchedAccounts = state.accounts
    .filter((a) =>
      [a.title, a.username, a.email, a.url, a.tags.join(' ')].join(' ').toLowerCase().includes(needle)
    )
    .slice(0, 8)
    .map(toAccountItem)

  const matchedCmds = commands.value.filter((c) =>
    `${c.title} ${c.sub ?? ''}`.toLowerCase().includes(needle)
  )
  return [...matchedAccounts, ...matchedCmds]
})

watch(items, (list) => {
  if (activeIdx.value >= list.length) activeIdx.value = 0
})

function execute(item: PaletteItem | undefined, shift = false): void {
  if (!item) return
  emit('close')
  item.run(shift)
}

function onKey(e: KeyboardEvent): void {
  if (e.key === 'Escape') {
    e.preventDefault()
    e.stopPropagation()
    emit('close')
    return
  }
  if (e.key === 'ArrowDown') {
    e.preventDefault()
    if (items.value.length) activeIdx.value = (activeIdx.value + 1) % items.value.length
  } else if (e.key === 'ArrowUp') {
    e.preventDefault()
    if (items.value.length) activeIdx.value = (activeIdx.value - 1 + items.value.length) % items.value.length
  } else if (e.key === 'Enter') {
    e.preventDefault()
    execute(items.value[activeIdx.value], e.shiftKey)
  }
}

onMounted(() => {
  inputEl.value?.focus()
  window.addEventListener('keydown', onKey, true)
})
onUnmounted(() => window.removeEventListener('keydown', onKey, true))
</script>

<template>
  <Teleport to="#app-frame">
    <div class="pal-overlay" @mousedown.self="emit('close')">
      <div class="pal" role="dialog" aria-modal="true" aria-label="命令面板">
        <div class="pal-head">
          <Icon name="search" :size="16" class="pal-ic" />
          <input
            ref="inputEl"
            v-model="q"
            class="pal-input"
            type="text"
            placeholder="搜索账号或输入命令…"
          />
          <kbd class="pal-esc mono">Esc</kbd>
        </div>

        <div class="pal-list" role="listbox">
          <div v-if="!items.length" class="pal-empty">没有匹配的账号或命令</div>
          <button
            v-for="(it, idx) in items"
            :key="it.key"
            class="pal-row"
            :class="{ active: idx === activeIdx }"
            type="button"
            role="option"
            :aria-selected="idx === activeIdx"
            @mouseenter="activeIdx = idx"
            @click="execute(it, $event.shiftKey)"
          >
            <span class="pal-lead" :style="it.color ? { color: it.color } : undefined">
              <Icon :name="it.icon" :size="15" />
            </span>
            <span class="pal-title ellipsis">{{ it.title }}</span>
            <span v-if="it.sub" class="pal-sub mono ellipsis">{{ it.sub }}</span>
            <span class="pal-kind">{{ it.kind === 'account' ? '复制密码' : '命令' }}</span>
          </button>
        </div>

        <footer class="pal-foot mono">
          <span>↑↓ 选择</span>
          <span>Enter 复制密码 / 执行</span>
          <span>⇧Enter 打开详情</span>
        </footer>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.pal-overlay {
  position: absolute;
  inset: 0;
  z-index: 1100;
  background: var(--overlay);
  display: flex;
  align-items: flex-start;
  justify-content: center;
  padding-top: 14vh;
  animation: fade var(--dur-2) var(--ease-out);
}
@keyframes fade {
  from {
    opacity: 0;
  }
}
.pal {
  width: 540px;
  max-width: 92vw;
  background: var(--bg-panel);
  border-radius: var(--r-lg);
  box-shadow: var(--shadow-pop);
  overflow: hidden;
  display: flex;
  flex-direction: column;
}
.pal-head {
  height: 48px;
  padding: 0 14px;
  display: flex;
  align-items: center;
  gap: 10px;
  border-bottom: 1px solid var(--line);
}
.pal-ic {
  color: var(--text-3);
  flex: none;
}
.pal-input {
  flex: 1;
  min-width: 0;
  height: 100%;
  font-size: var(--fs-base);
  color: var(--text-1);
}
.pal-input:focus-visible {
  outline: none;
}
.pal-esc {
  padding: 2px 6px;
  border-radius: var(--r-xs);
  background: var(--bg-input);
  border: 1px solid var(--line);
  font-size: var(--fs-micro);
  color: var(--text-3);
}
.pal-list {
  max-height: 340px;
  overflow-y: auto;
  padding: 6px;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.pal-empty {
  padding: 24px;
  text-align: center;
  font-size: var(--fs-sm);
  color: var(--text-3);
}
.pal-row {
  height: 38px;
  padding: 0 10px;
  border-radius: var(--r-sm);
  display: flex;
  align-items: center;
  gap: 10px;
  text-align: left;
  color: var(--text-1);
}
.pal-row.active {
  background: var(--bg-selected);
}
.pal-lead {
  display: inline-flex;
  color: var(--text-3);
  flex: none;
}
.pal-title {
  font-size: var(--fs-sm);
  font-weight: 500;
}
.pal-sub {
  flex: 1;
  min-width: 0;
  font-size: var(--fs-meta);
  color: var(--text-3);
}
.pal-kind {
  flex: none;
  font-size: var(--fs-micro);
  color: var(--text-4);
}
.pal-foot {
  height: 30px;
  padding: 0 14px;
  border-top: 1px solid var(--line);
  display: flex;
  align-items: center;
  gap: 16px;
  font-size: var(--fs-micro);
  color: var(--text-4);
}
</style>
