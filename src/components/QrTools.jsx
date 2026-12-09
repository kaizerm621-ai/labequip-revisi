import { Suspense, lazy } from 'react'
import { sanitizeQrInput } from '../lib/sanitize.js'

const LazyQrCodeRenderer = lazy(() => import('./QrCodeRenderer.jsx'))
const LazyQrScannerPanel = lazy(() => import('./QrScannerPanel.jsx'))

export function parseQrPayload(rawText) {
  const text = sanitizeQrInput(rawText)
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
    <div
      style={{ width: size + 16, height: size + 16 }}
      className={`bg-white rounded-xl p-2 flex items-center justify-center shrink-0 ${className}`}
    >
      <Suspense
        fallback={
          <div
            style={{ width: size, height: size }}
            className="rounded-lg bg-panel/60 animate-pulse"
            aria-label="Memuat kode QR"
          />
        }
      >
        <LazyQrCodeRenderer
          value={safeValue}
          size={size}
          fgColor={fgColor}
          bgColor={bgColor}
        />
      </Suspense>
    </div>
  )
}

export function QrScannerBox(props) {
  return (
    <Suspense
      fallback={
        <div className="min-h-[260px] flex flex-col items-center justify-center gap-2 rounded-2xl bg-panel/40 border border-line/60 text-xs font-semibold text-plum-600 animate-pulse">
          Menyiapkan pemindai QR kamera...
        </div>
      }
    >
      <LazyQrScannerPanel {...props} />
    </Suspense>
  )
}
