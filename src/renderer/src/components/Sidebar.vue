<script setup lang="ts">
import { computed, ref, onMounted } from 'vue'
import Icon from './base/Icon.vue'
import { state, stats, audit, AUDIT, setFilter, categoryById } from '../composables/store'
import { relativeTime } from '../composables/time'

const emit = defineEmits<{
  (e: 'add-account'): void
  (e: 'add-category'): void
  (e: 'open-sync'): void
  (e: 'open-backup'): void
  (e: 'open-settings'): void
  (e: 'lock'): void
}>()

const sortedCategories = computed(() => [...state.categories].sort((a, b) => a.order - b.order))

function countOf(id: string): number {
  return state.accounts.filter((a) => a.categoryId === id).length
}

function isActive(filter: string): boolean {
  return state.filter === filter
}

function catColor(id: string): string {
  if (isActive(id)) return 'var(--copper)'
  return categoryById(id)?.color ?? 'var(--text-3)'
}

function select(filter: string): void {
  if (state.search) state.search = ''
  setFilter(filter)
}

const checks = computed(() => [
  { id: AUDIT.duplicate, label: '重复密码', icon: 'repeat', count: audit.value.duplicate.count },
  { id: AUDIT.weak, label: '短密码', icon: 'key', count: audit.value.weak.count },
  { id: AUDIT.stale, label: '长期未更新', icon: 'clock', count: audit.value.stale.count }
])

const lastSyncAt = ref<number | null>(null)

onMounted(async () => {
  try {
    const s = await window.api.syncStatus()
    lastSyncAt.value = s.lastSyncAt
  } catch {
    lastSyncAt.value = null
  }
})

const statusText = computed(() => {
  if (!state.settings?.syncEnabled) return '本地模式'
  const ts = lastSyncAt.value
  return ts ? `已同步 · ${relativeTime(ts)}` : '已同步'
})
</script>

<template>
  <aside class="rail">
    <div class="brand">
      <Icon name="logo" :size="18" class="brand-logo" />
      <span class="brand-name">账号管理器</span>
    </div>

    <div class="scroll">
      <nav class="nav">
        <button
          class="item"
          :class="{ active: isActive('all') }"
          :aria-current="isActive('all') ? 'true' : undefined"
          @click="select('all')"
        >
          <Icon name="all" :size="16" class="lead" />
          <span class="txt">全部账号</span>
          <span class="count mono">{{ stats.accounts }}</span>
        </button>
        <button
          class="item"
          :class="{ active: isActive('favorite') }"
          :aria-current="isActive('favorite') ? 'true' : undefined"
          @click="select('favorite')"
        >
          <Icon name="star" :size="16" class="lead" />
          <span class="txt">收藏</span>
          <span class="count mono">{{ stats.favorites }}</span>
        </button>
      </nav>

      <div class="group-head">
        <span class="group-label">分类</span>
        <button class="icon-btn" title="新建分类" aria-label="新建分类" @click="emit('add-category')">
          <Icon name="plus" :size="14" />
        </button>
      </div>

      <nav class="nav">
        <button
          v-for="c in sortedCategories"
          :key="c.id"
          class="item"
          :class="{ active: isActive(c.id) }"
          :aria-current="isActive(c.id) ? 'true' : undefined"
          @click="select(c.id)"
        >
          <span class="cat-icon" :style="{ color: catColor(c.id) }">
            <Icon :name="c.icon" :size="16" />
          </span>
          <span class="txt ellipsis">{{ c.name }}</span>
          <span class="count mono">{{ countOf(c.id) }}</span>
        </button>
        <p v-if="sortedCategories.length === 0" class="empty">尚无分类</p>
      </nav>

      <div class="group-head">
        <span class="group-label">检查</span>
      </div>

      <nav class="nav">
        <button
          v-for="c in checks"
          :key="c.id"
          class="item check"
          :class="{ active: isActive(c.id), clean: c.count === 0 }"
          :aria-current="isActive(c.id) ? 'true' : undefined"
          @click="select(c.id)"
        >
          <Icon :name="c.icon" :size="16" class="lead" />
          <span class="txt">{{ c.label }}</span>
          <span class="count mono" :class="{ warn: c.count > 0 }">
            {{ c.count > 0 ? c.count : '无' }}
          </span>
        </button>
      </nav>
    </div>

    <div class="foot">
      <nav class="nav">
        <button class="item" @click="emit('open-sync')">
          <Icon name="sync" :size="16" class="lead" />
          <span class="txt">同步</span>
        </button>
        <button class="item" @click="emit('open-backup')">
          <Icon name="download" :size="16" class="lead" />
          <span class="txt">备份</span>
        </button>
        <button class="item" @click="emit('open-settings')">
          <Icon name="settings" :size="16" class="lead" />
          <span class="txt">设置</span>
        </button>
        <button class="item" @click="emit('lock')">
          <Icon name="lock" :size="16" class="lead" />
          <span class="txt">锁定</span>
        </button>
      </nav>
    </div>

    <div class="status mono" :title="statusText">{{ statusText }}</div>
  </aside>
</template>

<style scoped>
.rail {
  width: 232px;
  flex: none;
  height: 100%;
  display: flex;
  flex-direction: column;
  background: var(--bg-rail);
  overflow: hidden;
}

.brand {
  display: flex;
  align-items: center;
  gap: var(--s-4);
  padding: 20px 16px 16px;
  border-bottom: 1px solid var(--line);
  flex: none;
}
.brand-logo {
  color: var(--copper);
  flex: none;
}
.brand-name {
  font-size: var(--fs-lg);
  font-weight: 500;
  line-height: 1;
  color: var(--text-1);
}

.scroll {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: var(--s-4) var(--s-3);
}

.nav {
  display: flex;
  flex-direction: column;
  gap: 1px;
}

.item {
  display: flex;
  align-items: center;
  gap: var(--s-4);
  width: 100%;
  height: 32px;
  padding: 0 10px;
  border-radius: var(--r-sm);
  text-align: left;
  color: var(--text-2);
  transition:
    background-color var(--dur-1) var(--ease-out),
    color var(--dur-1) var(--ease-out);
}
.item:hover {
  background: var(--bg-hover);
  color: var(--text-1);
}
.item.active {
  background: var(--bg-nav-active);
  box-shadow: inset 2px 0 0 var(--copper);
  color: var(--text-1);
}
.item.active .lead {
  color: var(--copper);
}
.item.clean {
  color: var(--text-3);
}
.item.clean .lead {
  color: var(--text-4);
}

.lead {
  flex: none;
  color: var(--text-3);
  transition: color var(--dur-1) var(--ease-out);
}
.cat-icon {
  display: inline-flex;
  flex: none;
  opacity: 0.8;
}

.txt {
  flex: 1;
  min-width: 0;
  font-size: var(--fs-sm);
  line-height: 1;
}

.count {
  font-size: var(--fs-micro);
  line-height: 1;
  color: var(--text-3);
  flex: none;
}
.count.warn {
  color: var(--warning);
}

.group-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 30px;
  padding: 0 10px;
  margin-top: var(--s-5);
}
.group-label {
  font-size: var(--fs-micro);
  line-height: 1;
  letter-spacing: var(--tracking-label);
  color: var(--text-4);
}
.icon-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  border-radius: var(--r-xs);
  color: var(--text-4);
  transition:
    background-color var(--dur-1) var(--ease-out),
    color var(--dur-1) var(--ease-out);
}
.icon-btn:hover {
  background: var(--bg-hover);
  color: var(--text-1);
}

.empty {
  padding: 4px 10px;
  font-size: var(--fs-meta);
  color: var(--text-4);
}

.foot {
  flex: none;
  padding: var(--s-4) var(--s-3) var(--s-2);
  border-top: 1px solid var(--line);
}
.status {
  flex: none;
  height: 28px;
  display: flex;
  align-items: center;
  padding: 0 10px var(--s-4);
  font-size: var(--fs-micro);
  line-height: 1;
  color: var(--text-3);
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
</style>
