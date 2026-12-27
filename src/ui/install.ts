import { useSyncExternalStore } from 'react'

interface InstallEvent extends Event { prompt(): Promise<void> }
let event: InstallEvent | null = null
const listeners = new Set<() => void>()
const notify = () => listeners.forEach((l) => l())

window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); event = e as InstallEvent; notify() })
window.addEventListener('appinstalled', () => { event = null; notify() })

export const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
export const isInstalled = (): boolean => window.matchMedia('(display-mode: standalone)').matches || ('standalone' in navigator && navigator.standalone === true)
export const useInstallable = (): boolean => useSyncExternalStore((cb) => { listeners.add(cb); return () => listeners.delete(cb) }, () => event !== null)
export async function installPrompt(): Promise<void> { await event?.prompt(); event = null; notify() }
