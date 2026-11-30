/** 相对时间：2 小时前 / 昨天 / 3 天前 / 2024-03 */
export function relativeTime(ts: number, now = Date.now()): string {
  if (!ts) return '—'
  const diff = Math.max(0, now - ts)
  const MIN = 60_000
  const HOUR = 3_600_000
  const DAY = 86_400_000
  if (diff < MIN) return '刚刚'
  if (diff < HOUR) return `${Math.floor(diff / MIN)} 分钟前`
  if (diff < DAY) return `${Math.floor(diff / HOUR)} 小时前`
  if (diff < 2 * DAY) return '昨天'
  if (diff < 30 * DAY) return `${Math.floor(diff / DAY)} 天前`
  return absoluteMonth(ts)
}

export function absoluteMonth(ts: number): string {
  const d = new Date(ts)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

export function daysSince(ts: number, now = Date.now()): number {
  if (!ts) return 0
  return Math.floor(Math.max(0, now - ts) / 86_400_000)
}

/** 秒 → mm:ss（复制倒计时用） */
export function mmss(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}
