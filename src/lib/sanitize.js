export function sanitizeText(value, maxLen = 500, { multiline = false } = {}) {
  const raw = String(value ?? '')
  const cleaned = multiline
    ? raw.replace(/[\u0000-\u0009\u000B-\u001F\u007F]/g, '').trim()
    : raw.replace(/[\u0000-\u001F\u007F]/g, ' ').replace(/\s+/g, ' ').trim()
  return cleaned.slice(0, maxLen)
}

export function sanitizeCode(value, maxLen = 40) {
  return String(value ?? '')
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .trim()
    .replace(/[^a-zA-Z0-9._:-]/g, '')
    .toUpperCase()
    .slice(0, maxLen)
}

export function sanitizeIdentifier(value, maxLen = 100) {
  return String(value ?? '')
    .replace(/[\u0000-\u001F\u007F,()]/g, '')
    .trim()
    .slice(0, maxLen)
}

export function sanitizeQrInput(value, maxLen = 80) {
  return String(value ?? '')
    .replace(/[\u0000-\u001F\u007F<>]/g, '')
    .trim()
    .slice(0, maxLen)
}

export function isValidIsoDate(str) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(str || ''))) return false
  const d = new Date(str + 'T00:00:00Z')
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === str
}

export function clampInt(value, min = 0, max = 100000000) {
  const num = parseInt(value, 10)
  if (!Number.isFinite(num)) return min
  return Math.max(min, Math.min(max, num))
}
