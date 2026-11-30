import { BrowserWindow } from 'electron'

/**
 * 对窗口应用/取消系统级防截屏（Windows / macOS 生效）。
 *
 * 注意：这是**窗口级**能力，无法只保护某个输入框 —— 开启后整个窗口都截不到，
 * 包括你自己想截图反馈问题。因此由「设置 → 安全 → 隐私模式」控制，默认关闭。
 */
export function applyContentProtection(enabled: boolean): void {
  for (const win of BrowserWindow.getAllWindows()) {
    if (win.isDestroyed()) continue
    try {
      win.setContentProtection(enabled)
      if (process.platform === 'win32') {
        // 任务栏悬停预览也一并遮住
        win.setThumbnailClip(
          enabled ? { x: 0, y: 0, width: 1, height: 1 } : { x: 0, y: 0, width: 0, height: 0 }
        )
      }
    } catch {
      /* 旧版系统不支持时忽略 */
    }
  }
}
