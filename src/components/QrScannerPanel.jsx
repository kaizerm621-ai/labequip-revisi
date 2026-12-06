import { useEffect, useId, useRef, useState } from 'react'
import { Html5Qrcode } from 'html5-qrcode'
import { Camera, RefreshCw, Search, X } from 'lucide-react'
import { Btn, cx } from './ui.jsx'
import { sanitizeQrInput } from '../lib/sanitize.js'

export default function QrScannerPanel({
  onScan,
  onClose,
  placeholder = 'PINJAM:1 atau ELK-OSC-001',
  helperText = 'Arahkan kode QR ke kamera atau masukkan kode manual di bawah.'
}) {
  const rawId = useId()
  const regionId = `qr-reader-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`
  const manualInputId = `qr-manual-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`
  const scannerRef = useRef(null)
  const scannedLockRef = useRef(false)

  const [facingMode, setFacingMode] = useState('environment')
  const [cameras, setCameras] = useState([])
  const [camIndex, setCamIndex] = useState(0)
  const [camStatus, setCamStatus] = useState('Menyiapkan kamera...')
  const [camActive, setCamActive] = useState(false)
  const [manualCode, setManualCode] = useState('')

  const stopCamera = async () => {
    const inst = scannerRef.current
    if (!inst) return
    try {
      if (inst.isScanning) {
        await inst.stop()
      }
      inst.clear()
    } catch {
      // Ignore cleanup errors when modal closes quickly
    } finally {
      scannerRef.current = null
      setCamActive(false)
    }
  }

  useEffect(() => {
    let mounted = true
    scannedLockRef.current = false

    const startCamera = async () => {
      await stopCamera()
      if (!mounted) return

      setCamStatus('Menghubungkan kamera...')
      const html5QrCode = new Html5Qrcode(regionId)
      scannerRef.current = html5QrCode

      const handleDecoded = async (decodedText) => {
        if (scannedLockRef.current) return
        const clean = sanitizeQrInput(decodedText)
        if (!clean) return
        scannedLockRef.current = true
        await stopCamera()
        if (mounted && onScan) {
          onScan(clean)
        }
      }

      const config = {
        fps: 10,
        qrbox: { width: 200, height: 200 },
        aspectRatio: 1
      }

      try {
        const list = await Html5Qrcode.getCameras()
        if (!mounted) return
        setCameras(list || [])

        if (list && list.length > 0) {
          const targetCam =
            cameras.length > 0
              ? list[camIndex % list.length]
              : list.find((c) => /back|rear|environment/i.test(c.label || '')) || list[0]
          await html5QrCode.start(targetCam.id, config, handleDecoded, () => {})
        } else {
          await html5QrCode.start({ facingMode }, config, handleDecoded, () => {})
        }

        if (mounted) {
          setCamActive(true)
          setCamStatus('Kamera aktif • Siap memindai QR')
        }
      } catch {
        try {
          await html5QrCode.start({ facingMode }, config, handleDecoded, () => {})
          if (mounted) {
            setCamActive(true)
            setCamStatus('Kamera aktif • Siap memindai QR')
          }
        } catch {
          if (mounted) {
            setCamActive(false)
            setCamStatus('Kamera tidak tersedia / izin ditolak. Gunakan input kode manual.')
          }
        }
      }
    }

    startCamera()

    return () => {
      mounted = false
      stopCamera()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [facingMode, camIndex, regionId])

  const handleSwitchCamera = () => {
    if (cameras.length > 1) {
      setCamIndex((prev) => (prev + 1) % cameras.length)
    } else {
      setFacingMode((prev) => (prev === 'environment' ? 'user' : 'environment'))
    }
  }

  const handleManualSubmit = async (e) => {
    e.preventDefault()
    const val = sanitizeQrInput(manualCode)
    if (!val) return
    await stopCamera()
    if (onScan) onScan(val)
  }

  return (
    <div className="space-y-3">
      {/* Camera Viewport */}
      <div className="w-full max-w-[320px] mx-auto rounded-3xl bg-plum-900 p-3 flex flex-col items-center justify-between relative overflow-hidden shadow-lg border border-plum-700">
        <div className="w-full flex items-center justify-between gap-2 text-[11px] text-white font-mono mb-2 px-0.5">
          <span className="inline-flex items-center gap-1.5 font-bold tracking-[0.08em] text-white whitespace-nowrap">
            <span className={`w-2 h-2 rounded-full shrink-0 ${camActive ? 'bg-emerald-400 animate-pulse' : 'bg-amber-300'}`} />
            SCANNER QR
          </span>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleSwitchCamera}
              className="inline-flex items-center gap-1 px-2.5 py-1 min-h-[32px] rounded-full bg-white/15 hover:bg-white/25 text-white text-[11px] font-sans font-bold border border-white/25 transition cursor-pointer"
              title="Ganti kamera depan/belakang"
              aria-label="Ganti kamera depan atau belakang"
            >
              <RefreshCw size={11} />
              <span>{facingMode === 'environment' ? 'Belakang' : 'Depan'}</span>
            </button>
            {onClose && (
              <button
                type="button"
                onClick={async () => {
                  await stopCamera()
                  onClose()
                }}
                className="grid place-items-center w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 text-white border border-white/25 transition cursor-pointer"
                aria-label="Tutup kamera"
              >
                <X size={13} />
              </button>
            )}
          </div>
        </div>

        <div className="qr-scan-region relative w-full aspect-square rounded-2xl overflow-hidden bg-black border border-emerald-400/40">
          <div id={regionId} className="absolute inset-0 grid place-items-center" />
        </div>

        <div
          role="status"
          aria-live="polite"
          className={cx(
            'w-full mt-2 flex items-center justify-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-semibold leading-snug text-center',
            camActive
              ? 'bg-emerald-400/15 border-emerald-400/40 text-emerald-50'
              : 'bg-amber-300/15 border-amber-300/50 text-amber-50'
          )}
        >
          <Camera size={12} className="shrink-0" />
          <span className="min-w-0 break-words">{camStatus}</span>
        </div>
      </div>

      <p className="text-xs text-plum-600 font-medium leading-relaxed">{helperText}</p>

      {/* Manual Code Fallback */}
      <form onSubmit={handleManualSubmit} className="space-y-2 text-left">
        <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
          <label htmlFor={manualInputId} className="text-[11px] font-bold uppercase tracking-wider text-plum-700">
            Input Kode Manual
          </label>
          <span className="text-[11px] font-mono font-semibold text-plum-600">
            Format katalog: ELK-OSC-001
          </span>
        </div>
        <div className="flex gap-2">
          <input
            id={manualInputId}
            type="text"
            inputMode="text"
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            value={manualCode}
            onChange={(e) => setManualCode(e.target.value)}
            placeholder={placeholder}
            aria-label="Input kode QR manual"
            className="flex-1 min-w-0 rounded-xl border border-plum-300 bg-white px-3 py-2 min-h-[44px] text-xs font-mono font-semibold text-plum-900 placeholder:text-plum-500 outline-none focus:border-plum-600 focus:ring-1 focus:ring-plum-600"
          />
          <Btn type="submit" className="min-h-[44px] px-4 text-xs shrink-0">
            <Search size={13} /> Proses
          </Btn>
        </div>
        <p className="text-[11px] text-plum-600 leading-snug">
          Gunakan kode aset pada label QR/pencarian katalog (contoh: <span className="font-mono font-bold text-plum-800">ELK-OSC-001</span>) atau ID tiket <span className="font-mono font-bold text-plum-800">PINJAM:1</span>.
        </p>
      </form>
    </div>
  )
}
