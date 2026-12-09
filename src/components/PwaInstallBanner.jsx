import { useCallback, useEffect, useRef, useState } from 'react'
import { Download, X } from 'lucide-react'
import { Btn, cx } from './ui.jsx'

const PWA_DISMISS_KEY = 'labequip.pwa.dismissed.v1'
const SHOW_DELAY_MS = 400
const TRANSITION_MS = 200

function checkStandaloneMode() {
  if (typeof window === 'undefined') return false
  return Boolean(
    window.matchMedia?.('(display-mode: standalone)')?.matches ||
    window.navigator?.standalone === true
  )
}

function checkDismissed() {
  try {
    return typeof localStorage !== 'undefined' && localStorage.getItem(PWA_DISMISS_KEY) === '1'
  } catch {
    return false
  }
}

export function usePwaInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState(null)
  const [delayElapsed, setDelayElapsed] = useState(false)
  const [isInstalled, setIsInstalled] = useState(checkStandaloneMode)
  const [dismissed, setDismissed] = useState(checkDismissed)
  const [installing, setInstalling] = useState(false)
  const delayTimerRef = useRef(null)

  const clearDelayTimer = useCallback(() => {
    if (delayTimerRef.current) {
      clearTimeout(delayTimerRef.current)
      delayTimerRef.current = null
    }
  }, [])

  useEffect(() => {
    if (typeof window === 'undefined') return undefined

    const mediaQuery = window.matchMedia?.('(display-mode: standalone)')

    const handleBeforeInstallPrompt = (event) => {
      event.preventDefault()
      setDeferredPrompt(event)
      setDelayElapsed(false)
      clearDelayTimer()
      delayTimerRef.current = setTimeout(() => {
        delayTimerRef.current = null
        setDelayElapsed(true)
      }, SHOW_DELAY_MS)
    }

    const handleAppInstalled = () => {
      clearDelayTimer()
      setDeferredPrompt(null)
      setDelayElapsed(false)
      setIsInstalled(true)
    }

    const handleDisplayModeChange = (event) => {
      if (event.matches) {
        clearDelayTimer()
        setDeferredPrompt(null)
        setDelayElapsed(false)
        setIsInstalled(true)
      }
    }

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt)
    window.addEventListener('appinstalled', handleAppInstalled)
    mediaQuery?.addEventListener?.('change', handleDisplayModeChange)

    return () => {
      clearDelayTimer()
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt)
      window.removeEventListener('appinstalled', handleAppInstalled)
      mediaQuery?.removeEventListener?.('change', handleDisplayModeChange)
    }
  }, [clearDelayTimer])

  const promptInstall = useCallback(async () => {
    if (!deferredPrompt || installing) return
    setInstalling(true)
    try {
      await deferredPrompt.prompt()
      const choice = await deferredPrompt.userChoice
      if (choice?.outcome === 'accepted') {
        setIsInstalled(true)
      }
    } catch {
      // Abaikan jika prompt dibatalkan browser
    } finally {
      clearDelayTimer()
      setDeferredPrompt(null)
      setDelayElapsed(false)
      setInstalling(false)
    }
  }, [clearDelayTimer, deferredPrompt, installing])

  const dismissBanner = useCallback(() => {
    clearDelayTimer()
    try {
      localStorage.setItem(PWA_DISMISS_KEY, '1')
    } catch {}
    setDismissed(true)
    setDeferredPrompt(null)
    setDelayElapsed(false)
  }, [clearDelayTimer])

  const canShow = Boolean(deferredPrompt) && delayElapsed && !dismissed && !isInstalled

  return { canShow, installing, promptInstall, dismissBanner }
}

export default function PwaInstallBanner() {
  const { canShow, installing, promptInstall, dismissBanner } = usePwaInstall()
  const [mounted, setMounted] = useState(false)
  const [visible, setVisible] = useState(false)
  const [closing, setClosing] = useState(false)
  const exitTimerRef = useRef(null)
  const rafRef = useRef(null)

  useEffect(() => {
    if (canShow && !closing) {
      if (exitTimerRef.current) {
        clearTimeout(exitTimerRef.current)
        exitTimerRef.current = null
      }
      setMounted(true)
      rafRef.current = requestAnimationFrame(() => {
        rafRef.current = requestAnimationFrame(() => {
          setVisible(true)
        })
      })
    } else if (!canShow && mounted) {
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current)
        rafRef.current = null
      }
      setVisible(false)
      if (exitTimerRef.current) clearTimeout(exitTimerRef.current)
      exitTimerRef.current = setTimeout(() => {
        setMounted(false)
        setClosing(false)
        exitTimerRef.current = null
      }, TRANSITION_MS)
    }
  }, [canShow, closing, mounted])

  useEffect(() => {
    return () => {
      if (exitTimerRef.current) clearTimeout(exitTimerRef.current)
      if (rafRef.current) cancelAnimationFrame(rafRef.current)
    }
  }, [])

  const handleClose = useCallback(() => {
    if (installing || closing) return
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current)
      rafRef.current = null
    }
    setClosing(true)
    setVisible(false)
    if (exitTimerRef.current) clearTimeout(exitTimerRef.current)
    exitTimerRef.current = setTimeout(() => {
      exitTimerRef.current = null
      dismissBanner()
      setMounted(false)
      setClosing(false)
    }, TRANSITION_MS)
  }, [closing, dismissBanner, installing])

  if (!mounted) return null

  return (
    <aside
      aria-label="Install aplikasi LabEquip"
      className="fixed bottom-4 sm:bottom-6 left-1/2 -translate-x-1/2 z-50 w-[calc(100%-1.5rem)] sm:w-auto sm:min-w-[420px] max-w-xl pointer-events-none"
    >
      <div
        className={cx(
          'pointer-events-auto bg-white/95 backdrop-blur-md border border-line/80 rounded-2xl shadow-2xl p-3 sm:p-4 flex items-center gap-2.5 sm:gap-3.5 transition-all duration-200 ease-out',
          visible
            ? 'opacity-100 translate-y-0'
            : 'opacity-0 translate-y-2'
        )}
      >
        <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-panel/70 border border-line/60 p-1.5 shrink-0 flex items-center justify-center">
          <img
            src="/img/pwa-192x192.png"
            alt="Ikon LabEquip"
            width={192}
            height={192}
            decoding="async"
            className="w-full h-full object-contain block"
          />
        </div>

        <div className="min-w-0 flex-1">
          <p className="text-xs sm:text-sm font-extrabold text-plum-900 leading-tight">
            Install LabEquip
          </p>
          <p className="text-[11px] sm:text-xs font-medium text-plum-600 leading-snug mt-0.5 line-clamp-2">
            Buka katalog, status pinjam, dan tiket QR lab lebih praktis dari layar perangkat.
          </p>
        </div>

        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          <Btn
            type="button"
            onClick={promptInstall}
            disabled={installing || closing}
            className="px-3 sm:px-3.5 py-2 min-h-[34px] sm:min-h-[36px] text-[11px] sm:text-xs shadow-xs"
          >
            <Download size={13} />
            <span>{installing ? 'Memproses...' : 'Install'}</span>
          </Btn>
          <button
            type="button"
            onClick={handleClose}
            disabled={installing || closing}
            aria-label="Tutup banner install LabEquip"
            title="Tutup"
            className="w-7 h-7 sm:w-8 sm:h-8 rounded-full grid place-items-center text-plum-400 hover:text-plum-900 hover:bg-panel transition-colors duration-150 cursor-pointer disabled:opacity-50"
          >
            <X size={16} />
          </button>
        </div>
      </div>
    </aside>
  )
}
