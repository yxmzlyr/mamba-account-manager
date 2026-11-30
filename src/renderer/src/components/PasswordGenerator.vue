<script setup lang="ts">
import { ref, computed, watch, onMounted } from 'vue'
import Icon from './base/Icon.vue'
import { toastSuccess } from '../composables/toast'

const emit = defineEmits<{ (e: 'use', password: string): void }>()

const length = ref(20)
const upper = ref(true)
const lower = ref(true)
const digits = ref(true)
const symbols = ref(true)
const result = ref('')

const pct = computed(() => ((length.value - 6) / (64 - 6)) * 100)

const choices = [
  { key: 'upper', label: '大写 A-Z' },
  { key: 'lower', label: '小写 a-z' },
  { key: 'digits', label: '数字 0-9' },
  { key: 'symbols', label: '符号 !@#' }
] as const

const flags = computed<Record<string, boolean>>(() => ({
  upper: upper.value,
  lower: lower.value,
  digits: digits.value,
  symbols: symbols.value
}))

function toggle(key: 'upper' | 'lower' | 'digits' | 'symbols'): void {
  if (key === 'upper') upper.value = !upper.value
  else if (key === 'lower') lower.value = !lower.value
  else if (key === 'digits') digits.value = !digits.value
  else symbols.value = !symbols.value
  generate()
}

async function generate(): Promise<void> {
  result.value = await window.api.generatePassword({
    length: length.value,
    upper: upper.value,
    lower: lower.value,
    digits: digits.value,
    symbols: symbols.value
  })
}

async function copy(): Promise<void> {
  if (!result.value) return
  await window.api.copy(result.value, true)
  toastSuccess('密码已复制到剪贴板')
}

watch(length, generate)
onMounted(generate)
</script>

<template>
  <div class="gen">
    <div class="out">
      <span class="value mono ellipsis">{{ result || '—' }}</span>
      <button class="act" type="button" aria-label="重新生成" title="重新生成" @click="generate">
        <Icon name="refresh" :size="14" />
      </button>
      <button class="txt" type="button" @click="copy">复制</button>
      <button class="use" type="button" @click="emit('use', result)">使用</button>
    </div>

    <div class="len">
      <span class="mini">长度</span>
      <input
        v-model.number="length"
        class="range"
        type="range"
        min="6"
        max="64"
        step="1"
        aria-label="密码长度"
        :style="{ '--pct': pct + '%' }"
      />
      <span class="len-val mono">{{ length }}</span>
    </div>

    <div class="checks">
      <button
        v-for="c in choices"
        :key="c.key"
        class="check"
        type="button"
        role="checkbox"
        :aria-checked="flags[c.key]"
        @click="toggle(c.key)"
      >
        <span class="box" :class="{ on: flags[c.key] }">
          <Icon v-if="flags[c.key]" name="check" :size="11" />
        </span>
        {{ c.label }}
      </button>
    </div>
  </div>
</template>

<style scoped>
.gen {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 12px;
  background: var(--bg-app);
  border: 1px solid var(--line);
  border-radius: var(--r-sm);
}
.out {
  display: flex;
  align-items: center;
  gap: 4px;
  height: 32px;
  padding: 0 6px 0 10px;
  background: var(--bg-input);
  border: 1px solid var(--line-strong);
  border-radius: var(--r-sm);
}
.value {
  flex: 1;
  min-width: 0;
  font-size: var(--fs-sm);
  color: var(--text-1);
  user-select: text;
}
.act {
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
.act:hover {
  color: var(--text-1);
  background: var(--bg-raised);
}

.len {
  display: flex;
  align-items: center;
  gap: 10px;
}
.mini {
  font-size: var(--fs-meta);
  color: var(--text-3);
  flex: none;
}
.len-val {
  width: 22px;
  text-align: right;
  font-size: var(--fs-meta);
  color: var(--text-2);
  flex: none;
}

/* 自定义滑块：3px 轨道，铜色已填充与 12px 圆点 */
.range {
  flex: 1;
  min-width: 0;
  height: 12px;
  background: none;
  -webkit-appearance: none;
  appearance: none;
}
.range::-webkit-slider-runnable-track {
  height: 3px;
  border-radius: 2px;
  background: linear-gradient(
    to right,
    var(--copper) 0%,
    var(--copper) var(--pct),
    var(--line-strong) var(--pct),
    var(--line-strong) 100%
  );
}
.range::-webkit-slider-thumb {
  -webkit-appearance: none;
  appearance: none;
  width: 12px;
  height: 12px;
  margin-top: -4.5px;
  border-radius: 50%;
  background: var(--copper);
  border: none;
}
.range:focus-visible {
  outline: 2px solid var(--focus-ring);
  outline-offset: 2px;
  border-radius: 2px;
}

.checks {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 14px;
}
.check {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: var(--fs-meta);
  color: var(--text-2);
  transition: color var(--dur-1) var(--ease-out);
}
.check:hover {
  color: var(--text-1);
}
.box {
  display: inline-flex;
  width: 16px;
  height: 16px;
  align-items: center;
  justify-content: center;
  border: 1px solid var(--line-emphasis);
  border-radius: var(--r-xs);
  color: var(--text-invert);
  background: var(--bg-input);
  transition:
    background-color var(--dur-1) var(--ease-out),
    border-color var(--dur-1) var(--ease-out);
}
.box.on {
  background: var(--copper);
  border-color: var(--copper);
}

.txt {
  height: 24px;
  padding: 0 6px;
  font-size: var(--fs-micro);
  color: var(--text-2);
  border-radius: var(--r-xs);
  flex: none;
  transition:
    color var(--dur-1) var(--ease-out),
    background-color var(--dur-1) var(--ease-out);
}
.txt:hover {
  color: var(--text-1);
  background: var(--bg-raised);
}
.use {
  height: 24px;
  padding: 0 8px;
  font-size: var(--fs-micro);
  font-weight: 500;
  color: var(--text-invert);
  background: var(--copper);
  border-radius: var(--r-xs);
  flex: none;
  transition: background-color var(--dur-1) var(--ease-out);
}
.use:hover {
  background: var(--copper-hover);
}
</style>
