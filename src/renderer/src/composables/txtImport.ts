import { ref, onMounted, onUnmounted } from 'vue'
import { refreshData } from './store'
import { toastSuccess, toastError } from './toast'

/** 拖拽 TXT 文件导入：松开即解析、按文件名归类。只在主界面（已解锁）启用。 */
export function useTxtDrop(): { dragging: ReturnType<typeof ref<boolean>> } {
  const dragging = ref(false)
  let depth = 0

  function hasTxt(e: DragEvent): boolean {
    return [...(e.dataTransfer?.files ?? [])].some((f) => f.name.toLowerCase().endsWith('.txt'))
  }

  function onDragOver(e: DragEvent): void {
    if (!hasTxt(e)) return
    e.preventDefault()
    e.dataTransfer!.dropEffect = 'copy'
  }

  function onDragEnter(e: DragEvent): void {
    if (!hasTxt(e)) return
    e.preventDefault()
    depth++
    dragging.value = true
  }

  function onDragLeave(e: DragEvent): void {
    if (!hasTxt(e)) return
    depth = Math.max(0, depth - 1)
    if (depth === 0) dragging.value = false
  }

  async function importFile(file: File): Promise<void> {
    try {
      const path = window.api.getPathForFile(file)
      const r = await window.api.importPlaintext(path, 'txt')
      await refreshData()
      toastSuccess(
        `已从「${file.name}」导入 ${r.imported} 条${r.skipped ? `，跳过 ${r.skipped} 条` : ''}`
      )
    } catch (err: any) {
      toastError(err?.message || '导入失败')
    }
  }

  function onDrop(e: DragEvent): void {
    if (!hasTxt(e)) return
    e.preventDefault()
    depth = 0
    dragging.value = false
    const files = [...(e.dataTransfer?.files ?? [])].filter((f) =>
      f.name.toLowerCase().endsWith('.txt')
    )
    for (const f of files) void importFile(f)
  }

  onMounted(() => {
    window.addEventListener('dragover', onDragOver)
    window.addEventListener('dragenter', onDragEnter)
    window.addEventListener('dragleave', onDragLeave)
    window.addEventListener('drop', onDrop)
  })
  onUnmounted(() => {
    window.removeEventListener('dragover', onDragOver)
    window.removeEventListener('dragenter', onDragEnter)
    window.removeEventListener('dragleave', onDragLeave)
    window.removeEventListener('drop', onDrop)
  })

  return { dragging }
}
