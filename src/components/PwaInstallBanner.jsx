import { useCallback, useEffect, useState } from 'react'
import { Download, X } from 'lucide-react'
import { Btn } from './ui.jsx'

const PWA_DISMISS_KEY = 'labequip.pwa.dismissed.v1'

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
  const [isInstalled, setIsInstalled] = useState(checkStandaloneMode)
  const [dismissed, setDismissed] = useState(checkDismissed)
  const [installing, setInstalling] = useState(false)

  useEffect(() => {
    if (typeof window === 'undefined') return undefined

    const mediaQuery = window.matchMedia?.('(display-mode: standalone)')

    const handleBeforeInstallPrompt = (event) => {
      event.preventDefault()
      setDeferredPrompt(event)
    }

    const handleAppInstalled = () => {
      setDeferredPrompt(null)
      setIsInstalled(true)
    }

    const handleDisplayModeChange = (event) => {
      if (event.matches) {
        setDeferredPrompt(null)
        setIsInstalled(true)
      }
    }

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt)
    window.addEventListener('appinstalled', handleAppInstalled)
    mediaQuery?.addEventListener?.('change', handleDisplayModeChange)

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt)
      window.removeEventListener('appinstalled', handleAppInstalled)
      mediaQuery?.removeEventListener?.('change', handleDisplayModeChange)
    }
  }, [])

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
      setDeferredPrompt(null)
      setInstalling(false)
    }
  }, [deferredPrompt, installing])

  const dismissBanner = useCallback(() => {
    try {
      localStorage.setItem(PWA_DISMISS_KEY, '1')
    } catch {}
    setDismissed(true)
    setDeferredPrompt(null)
  }, [])

  const canShow = Boolean(deferredPrompt) && !dismissed && !isInstalled

  return { canShow, installing, promptInstall, dismissBanner }
}

export default function PwaInstallBanner() {
  const { canShow, installing, promptInstall, dismissBanner } = usePwaInstall()

  if (!canShow) return null

  return (
    <aside
      aria-label="Pasang aplikasi LabEquip"
      className="fixed bottom-3 inset-x-3 sm:inset-x-auto sm:right-5 sm:bottom-5 sm:w-[376px] z-30 pointer-events-none"
    >
      <div className="pointer-events-auto bg-white/95 backdrop-blur-md border border-line/80 rounded-2xl shadow-2xl p-3.5 flex items-center gap-3">
        <div className="w-11 h-11 rounded-xl bg-panel/70 border border-line/60 p-1.5 shrink-0 flex items-center justify-center">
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
          <p className="text-xs sm:text-[0.8125rem] font-extrabold text-plum-900 leading-tight">
            Pasang LabEquip
          </p>
          <p className="text-[11px] font-medium text-plum-600 leading-snug mt-0.5">
            Akses katalog, peminjaman, &amp; tiket QR lebih cepat.
          </p>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <Btn
            type="button"
            onClick={promptInstall}
            disabled={installing}
            className="px-3 py-1.5 min-h-[34px] text-xs"
          >
            <Download size={13} />
            <span>{installing ? 'Memasang...' : 'Pasang'}</span>
          </Btn>
          <button
            type="button"
            onClick={dismissBanner}
            aria-label="Tutup banner pasang LabEquip"
            title="Tutup"
            className="w-8 h-8 rounded-full grid place-items-center text-plum-400 hover:text-plum-900 hover:bg-panel transition-colors duration-150 cursor-pointer"
          >
            <X size={15} />
          </button>
        </div>
      </div>
    </aside>
  )
}
