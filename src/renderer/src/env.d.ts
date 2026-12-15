/// <reference types="vite/client" />
import type { Api } from '../../shared/api'

declare global {
  interface Window {
    api: Api
  }
  /** 构建时注入的应用版本号（来自 package.json） */
  const __APP_VERSION__: string
}

declare module '*.vue' {
  import type { DefineComponent } from 'vue'
  const component: DefineComponent<object, object, unknown>
  export default component
}

export {}
