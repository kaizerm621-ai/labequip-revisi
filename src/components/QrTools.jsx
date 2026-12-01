import { useEffect, useId, useRef, useState } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import { Html5Qrcode } from 'html5-qrcode'
import { Camera, RefreshCw, Search, X } from 'lucide-react'
import { Btn } from './ui.jsx'

export function parseQrPayload(rawText) {
  const text = String(rawText || '').trim()
  if (!text) return { raw: '', type: 'unknown', value: '' }

  const pinjamMatch = text.match(/^PINJAM\s*:\s*(.+)$/i)
  if (pinjamMatch) {
    return { raw: text, type: 'pinjam', value: pinjamMatch[1].trim() }
  }

  const hashPinjamMatch = text.match(/^#?PINJAM-(\d+)$/i)
  if (hashPinjamMatch) {
    return { raw: text, type: 'pinjam', value: hashPinjamMatch[1].trim() }
  }

  const asetMatch = text.match(/^ASET\s*:\s*(.+)$/i)
  if (asetMatch) {
    return { raw: text, type: 'aset', value: asetMatch[1].trim().toUpperCase() }
  }

  const retMatch = text.match(/^#RET-(.+)$/i)
  if (retMatch) {
    return { raw: text, type: 'return', value: text.toUpperCase() }
  }

  if (/^\d+$/.test(text)) {
    return { raw: text, type: 'pinjam', value: text }
  }

  return { raw: text, type: 'aset', value: text.toUpperCase() }
}

export function findLoanByQrPayload(loans = [], rawText = '') {
  const parsed = parseQrPayload(rawText)
  if (!parsed.value) return null

  const prioritized = [...loans].sort((a, b) => {
    const score = (st) => (st === 'Siap Ambil' ? 0 : st === 'Menunggu' ? 1 : 2)
    return score(a.st) - score(b.st)
  })

  if (parsed.type === 'pinjam') {
    const numVal = String(Number(parsed.value))
    return (
      prioritized.find((l) => String(l.id_peminjaman || l.id) === parsed.value || String(l.id_peminjaman || l.id) === numVal) ||
      prioritized.find((l) => String(l.id_peminjaman || l.id).slice(-4) === parsed.value) ||
      null
    )
  }

  return (
    prioritized.find(
      (l) =>
        String(l.code || '').toUpperCase() === parsed.value ||
        (l.unitCodes || []).some((c) => String(c).toUpperCase() === parsed.value)
    ) || null
  )
}

export function findReturnByQrPayload(returns = [], rawText = '') {
  const parsed = parseQrPayload(rawText)
  if (!parsed.value) return null

  const prioritized = [...returns].sort((a, b) => {
    const score = (st) => (st !== 'Selesai' ? 0 : 1)
    return score(a.st) - score(b.st)
  })

  if (parsed.type === 'pinjam') {
    const numVal = String(Number(parsed.value))
    return (
      prioritized.find((r) => String(r.loanId || '') === parsed.value || String(r.loanId || '') === numVal) ||
      prioritized.find((r) => String(r.loanId || '').slice(-4) === parsed.value) ||
      null
    )
  }

  if (parsed.type === 'return') {
    return prioritized.find((r) => String(r.id || '').toUpperCase() === parsed.value) || null
  }

  return (
    prioritized.find(
      (r) =>
        String(r.code || '').toUpperCase() === parsed.value ||
        (r.unitCodes || []).some((c) => String(c).toUpperCase() === parsed.value)
    ) || null
  )
}

export function QrCodeBox({
  value,
  size = 152,
  fgColor = '#221824',
  bgColor = '#ffffff',
  className = ''
}) {
  const safeValue = String(value || 'LABEQUIP-PTI-UNSULBAR')
  return (
    <div className={`bg-white rounded-xl p-2 flex items-center justify-center ${className}`}>
      <QRCodeSVG
        value={safeValue}
        size={size}
        fgColor={fgColor}
        bgColor={bgColor}
        level="M"
        includeMargin={false}
      />
    </div>
  )
}

export function QrScannerBox({
  onScan,
  onClose,
  placeholder = 'PINJAM:1 atau PTI-OSC-001',
  helperText = 'Arahkan kode QR ke kamera atau masukkan kode manual di bawah.'
}) {
  const rawId = useId()
  const regionId = `qr-reader-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`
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
        scannedLockRef.current = true
        await stopCamera()
        if (mounted && onScan) {
          onScan(decodedText)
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
    const val = manualCode.trim()
    if (!val) return
    await stopCamera()
    if (onScan) onScan(val)
  }

  return (
    <div className="space-y-3 text-center">
      {/* Camera Viewport */}
      <div className="w-full max-w-[300px] mx-auto rounded-3xl bg-plum-950 p-3 flex flex-col items-center justify-between relative overflow-hidden shadow-inner border border-plum-800">
        <div className="w-full flex items-center justify-between text-[11px] text-white/80 font-mono mb-2 px-1">
          <span className="inline-flex items-center gap-1.5">
            <span className={`w-2 h-2 rounded-full ${camActive ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'}`} />
            SCANNER QR
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleSwitchCamera}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-white/10 hover:bg-white/20 text-white text-[11px] font-sans font-semibold transition cursor-pointer"
              title="Ganti kamera depan/belakang"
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
                className="p-1 rounded-full bg-white/10 hover:bg-white/20 text-white transition cursor-pointer"
                aria-label="Tutup kamera"
              >
                <X size={12} />
              </button>
            )}
          </div>
        </div>

        <div
          id={regionId}
          className="w-full min-h-[210px] rounded-2xl overflow-hidden bg-black/40 border border-emerald-400/50 grid place-items-center"
        />

        <p className="text-[11px] text-white/80 font-medium mt-2 flex items-center justify-center gap-1.5">
          <Camera size={12} className="shrink-0" />
          <span>{camStatus}</span>
        </p>
      </div>

      <p className="text-xs text-plum-600 font-medium">{helperText}</p>

      {/* Manual Code Fallback */}
      <form onSubmit={handleManualSubmit} className="flex gap-2">
        <input
          type="text"
          value={manualCode}
          onChange={(e) => setManualCode(e.target.value)}
          placeholder={placeholder}
          aria-label="Input kode QR manual"
          className="flex-1 rounded-xl border border-line bg-white px-3 py-2 min-h-[42px] text-xs font-mono font-semibold text-plum-900 placeholder:text-plum-400 outline-none focus:border-plum-600"
        />
        <Btn type="submit" className="min-h-[42px] px-4 text-xs shrink-0">
          <Search size={13} /> Proses
        </Btn>
      </form>
    </div>
  )
}
