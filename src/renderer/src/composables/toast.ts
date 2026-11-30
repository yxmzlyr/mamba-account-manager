import { reactive } from 'vue'

export type ToastType = 'success' | 'error' | 'info' | 'warning'

export interface ToastItem {
  id: number
  type: ToastType
  text: string
}

const items = reactive<ToastItem[]>([])
let seq = 0

export function toast(text: string, type: ToastType = 'info'): void {
  const id = ++seq
  items.push({ id, type, text })
  setTimeout(() => {
    const i = items.findIndex((t) => t.id === id)
    if (i >= 0) items.splice(i, 1)
  }, 3200)
}

export const toastSuccess = (t: string) => toast(t, 'success')
export const toastError = (t: string) => toast(t, 'error')
export const toastWarning = (t: string) => toast(t, 'warning')
export const toastInfo = (t: string) => toast(t, 'info')

export function useToasts(): ToastItem[] {
  return items
}
