/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/client" />

declare const __APP_VERSION__: string

declare module '@fontsource-variable/dm-sans'

interface ImportMetaEnv {
  readonly VITE_API_URL?: string
  readonly VITE_PUBLIC_APP_URL?: string
  readonly VITE_ALLOW_PUBLIC_REGISTRATION?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
