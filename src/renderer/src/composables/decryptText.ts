import { ref, onUnmounted } from 'vue'

const CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*_-+=?'

/**
 * React Bits 风格解密乱码动画：
 * 触发 reveal(target) 时，从随机密文逐位平滑解码成真实明文。
 */
export function useDecryptedText() {
  const display = ref('')
  let timer: number | null = null

  function stop(): void {
    if (timer !== null) {
      clearInterval(timer)
      timer = null
    }
  }

  function reveal(target: string): void {
    stop()
    if (!target) {
      display.value = ''
      return
    }
    let resolved = 0
    let frame = 0
    const len = target.length
    const step = Math.max(1, Math.ceil(len / 14))

    timer = window.setInterval(() => {
      frame++
      let out = ''
      for (let i = 0; i < len; i++) {
        if (i < resolved) out += target[i]
        else out += CHARS[Math.floor(Math.random() * CHARS.length)]
      }
      display.value = out
      if (frame % 2 === 0) resolved += step
      if (resolved >= len) {
        display.value = target
        stop()
      }
    }, 28)
  }

  function reset(): void {
    stop()
    display.value = ''
  }

  onUnmounted(stop)

  return { display, reveal, reset }
}
