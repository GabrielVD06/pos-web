import { registerSW } from 'virtual:pwa-register'
import { APP_VERSION } from './appVersion'

type PwaListener = () => void

let applyUpdate: (reloadPage?: boolean) => Promise<void> = async () => {}
let registration: ServiceWorkerRegistration | undefined
let updateWaiting = false
const listeners = new Set<PwaListener>()

function notify() {
  for (const listener of listeners) listener()
}

function markWaiting() {
  if (updateWaiting) return
  updateWaiting = true
  notify()
}

async function readRemoteVersion(): Promise<string | null> {
  const response = await fetch(`/version.json?t=${Date.now()}`, { cache: 'no-store' })
  if (!response.ok) return null
  const data = (await response.json()) as { version?: string }
  return data.version?.trim() || null
}

async function pollForRemoteVersion() {
  try {
    await registration?.update()
    const remote = await readRemoteVersion()
    if (remote && remote !== APP_VERSION) markWaiting()
  } catch {
    // Offline or version file not published yet.
  }
}

export function initPwaUpdates() {
  if (!import.meta.env.PROD) return

  applyUpdate = registerSW({
    immediate: true,
    onNeedRefresh() {
      markWaiting()
    },
    onRegisteredSW(_url, reg) {
      registration = reg
    },
  })

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void pollForRemoteVersion()
  })
  window.setInterval(() => void pollForRemoteVersion(), 60 * 60 * 1000)
}

export function subscribePwaWaiting(listener: PwaListener) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function isPwaUpdateWaiting() {
  return updateWaiting
}

export async function requestAppUpdate(): Promise<'updated' | 'current' | 'failed'> {
  if (!import.meta.env.PROD) return 'current'

  try {
    await registration?.update()
    const remote = await readRemoteVersion()
    const versionChanged = remote != null && remote !== APP_VERSION
    if (updateWaiting || versionChanged) {
      await applyUpdate(true)
      window.location.reload()
      return 'updated'
    }
    return 'current'
  } catch {
    return 'failed'
  }
}
