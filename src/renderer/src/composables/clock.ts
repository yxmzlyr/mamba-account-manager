import { ref, computed, onMounted, onUnmounted, type ComputedRef } from 'vue'

const WEEK = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六']

/** 锁屏用时钟：每 10 秒刷新一次，卸载时清理 */
export function useClock(): { time: ComputedRef<string>; date: ComputedRef<string> } {
  const now = ref(new Date())
  let timer: number | null = null
  onMounted(() => {
    timer = window.setInterval(() => {
      now.value = new Date()
    }, 10_000)
  })
  onUnmounted(() => {
    if (timer !== null) clearInterval(timer)
  })
  const p = (n: number): string => String(n).padStart(2, '0')
  const time = computed(() => `${p(now.value.getHours())}:${p(now.value.getMinutes())}`)
  const date = computed(
    () => `${now.value.getMonth() + 1} 月 ${now.value.getDate()} 日 · ${WEEK[now.value.getDay()]}`
  )
  return { time, date }
}
