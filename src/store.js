import { useState, useEffect, useCallback, useRef } from 'react'
import { isSupabaseConfigured } from './lib/supabase.js'
import {
  loginWithSupabase,
  restoreVerifiedSession,
  logoutFromSupabase
} from './services/authService.js'
import {
  DEFAULT_SETTINGS,
  countWorkingDaysLate,
  groupBarangToAssets,
  fetchAllLabequipData,
  writeActivityLog,
  createDbNotifications,
  markNotificationReadTx,
  markAllNotificationsReadTx,
  createAssetGroupTx,
  submitLoanTx,
  cancelLoanTx,
  approveLoanTx,
  rejectLoanTx,
  confirmHandoverQrTx,
  createManualLoanTx,
  completeReturnTx,
  createReportTx,
  updateReportProgressTx,
  resolveReportTx
} from './services/labequipService.js'

const PREFS_KEY = 'labequip.prefs.v1'

export { countWorkingDaysLate, groupBarangToAssets }

export function calculateStudentFine(s, studentOrName) {
  if (!s) return 0
  const name = typeof studentOrName === 'string' ? studentOrName : (studentOrName?.name || '')
  const nim = typeof studentOrName === 'object' ? studentOrName?.nim : ''
  const idPengguna = typeof studentOrName === 'object' ? studentOrName?.id_pengguna : null
  const myReturns = (s.returns || []).filter(
    (r) =>
      (idPengguna && Number(r.id_peminjam) === Number(idPengguna)) ||
      (name && name !== 'Mahasiswa' && r.who?.toLowerCase().includes(name.toLowerCase())) ||
      (nim && nim !== '-' && r.meta?.includes(nim))
  )
  return myReturns.reduce((sum, r) => sum + (Number(r.fine) || 0), 0)
}

function loadPreferences() {
  try {
    const raw = localStorage.getItem(PREFS_KEY)
    if (!raw) return DEFAULT_SETTINGS
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) }
  } catch {
    return DEFAULT_SETTINGS
  }
}

function createEmptyState(settings) {
  return {
    auth: null,
    roles: [],
    categories: [],
    locations: [],
    users: [],
    rawBarang: [],
    returnDetails: [],
    activityLogs: [],
    assets: [],
    loans: [],
    returns: [],
    reports: [],
    notifications: [],
    settings
  }
}

export function useStore() {
  const [toasts, setToasts] = useState([])
  const toastsRef = useRef([])
  const toastTimersRef = useRef(new Map())
  toastsRef.current = toasts

  const [authChecking, setAuthChecking] = useState(true)
  const [dbMode] = useState(isSupabaseConfigured ? 'supabase' : 'unconfigured')
  const [dbReady, setDbReady] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [dbError, setDbError] = useState(null)

  const scheduleToastDismiss = useCallback((id) => {
    const prevTimer = toastTimersRef.current.get(id)
    if (prevTimer) clearTimeout(prevTimer)
    const timer = setTimeout(() => {
      toastTimersRef.current.delete(id)
      setToasts((prev) => {
        const next = prev.filter((t) => t.id !== id)
        toastsRef.current = next
        return next
      })
    }, 3500)
    toastTimersRef.current.set(id, timer)
  }, [])

  const toast = useCallback((message, type = 'ok', title = '') => {
    const normMsg = String(message ?? '')
    const normTitle = String(title ?? '')
    const existing = toastsRef.current.find(
      (t) => t.title === normTitle && t.message === normMsg
    )
    if (existing) {
      scheduleToastDismiss(existing.id)
      return existing.id
    }

    const id = Date.now() + Math.random()
    const current = toastsRef.current
    const evicted = current.length >= 2 ? current.slice(0, current.length - 1) : []
    for (const old of evicted) {
      const oldTimer = toastTimersRef.current.get(old.id)
      if (oldTimer) {
        clearTimeout(oldTimer)
        toastTimersRef.current.delete(old.id)
      }
    }

    const next = [...current.slice(-1), { id, message: normMsg, type, title: normTitle }]
    toastsRef.current = next
    setToasts(next)
    scheduleToastDismiss(id)
    return id
  }, [scheduleToastDismiss])

  const dismissToast = useCallback((id) => {
    const timer = toastTimersRef.current.get(id)
    if (timer) {
      clearTimeout(timer)
      toastTimersRef.current.delete(id)
    }
    setToasts((prev) => {
      const next = prev.filter((t) => t.id !== id)
      toastsRef.current = next
      return next
    })
  }, [])

  useEffect(() => {
    const timers = toastTimersRef.current
    return () => {
      for (const timer of timers.values()) clearTimeout(timer)
      timers.clear()
    }
  }, [])

  const [s, set] = useState(() => createEmptyState(loadPreferences()))
  const authRef = useRef(s.auth)
  const settingsRef = useRef(s.settings)
  const refreshInFlightRef = useRef(null)
  authRef.current = s.auth
  settingsRef.current = s.settings

  // Hanya simpan preferensi UI non-sensitif (bukan auth/role/token) ke localStorage
  useEffect(() => {
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(s.settings))
    } catch {}
  }, [s.settings])

  const refresh = useCallback(async (activeAuth = authRef.current) => {
    if (!isSupabaseConfigured) {
      setDbError('Konfigurasi Supabase (.env) belum diisi.')
      setDbReady(true)
      return { ok: false, error: 'Supabase belum dikonfigurasi' }
    }
    if (!activeAuth?.verified) {
      setDbReady(true)
      return { ok: false, error: 'Belum terautentikasi' }
    }

    if (refreshInFlightRef.current) {
      return refreshInFlightRef.current
    }

    setIsLoading(true)
    const run = (async () => {
      try {
        const res = await fetchAllLabequipData(settingsRef.current, activeAuth)
        if (!res.ok) {
          setDbError(res.error || 'Gagal memuat data Supabase')
          setDbReady(true)
          return res
        }

        if (res.partialErrors?.length > 0) {
          console.warn('[Supabase] Sebagian tabel tidak dapat diakses:', res.partialErrors)
          setDbError(res.partialErrors[0])
        } else {
          setDbError(null)
        }

        set((prev) => ({
          ...prev,
          ...res.data
        }))
        setDbReady(true)
        return { ok: true, mode: 'supabase', partialErrors: res.partialErrors }
      } catch (err) {
        setDbError(err?.message || 'Koneksi Supabase gagal')
        setDbReady(true)
        return { ok: false, error: err?.message }
      } finally {
        refreshInFlightRef.current = null
        setIsLoading(false)
      }
    })()

    refreshInFlightRef.current = run
    return run
  }, [])

  // Pulihkan sesi hanya lewat verifikasi server Supabase Auth (tidak percaya localStorage)
  useEffect(() => {
    let mounted = true
    const initSession = async () => {
      const verifiedAuth = await restoreVerifiedSession()
      if (!mounted) return
      if (verifiedAuth) {
        set((prev) => ({ ...prev, auth: verifiedAuth }))
        await refresh(verifiedAuth)
      } else {
        setDbReady(true)
      }
      if (mounted) setAuthChecking(false)
    }
    initSession()
    return () => {
      mounted = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const up = useCallback((k, fn) => {
    if (k === 'auth') return // Blokir mutasi langsung pada auth dari UI
    set((p) => {
      const nextVal = typeof fn === 'function' ? fn(p[k]) : fn
      if (k === 'settings') {
        const nextLate = Number.isFinite(Number(nextVal?.fineLate)) ? Number(nextVal.fineLate) : 5000
        const nextLost = Number.isFinite(Number(nextVal?.fineLost)) ? Number(nextVal.fineLost) : 150000
        const updatedReturns = (p.returns || []).map((r) => {
          const daysLate = Number(r.daysLate) || 0
          const lostCount = Number(r.lostCount) || 0
          return {
            ...r,
            fine: daysLate * nextLate + lostCount * nextLost
          }
        })
        return { ...p, settings: nextVal, returns: updatedReturns }
      }
      return { ...p, [k]: nextVal }
    })
  }, [])

  const logout = useCallback(async () => {
    await logoutFromSupabase()
    set((prev) => createEmptyState(prev.settings))
  }, [])

  const authenticate = useCallback(
    async (identifier, password) => {
      const res = await loginWithSupabase(identifier, password)
      if (!res.ok) return res

      set((prev) => ({ ...prev, auth: res.auth }))
      await writeActivityLog({
        id_pengguna: res.auth.id_pengguna,
        aksi: 'LOGIN',
        nama_entitas: 'pengguna',
        id_rekaman: res.auth.id_pengguna,
        nilai_baru: { nim_nip: res.auth.nim, role: res.auth.role }
      })
      await refresh(res.auth)
      return { ok: true, role: res.role, auth: res.auth }
    },
    [refresh]
  )

  const addNotification = useCallback(
    async (notif) => {
      if (!s.auth?.verified) return
      const targetUser = (s.users || []).find((u) => (notif.target === 'mahasiswa' ? Number(u.id_peran) === 1 : Number(u.id_peran) === 2))
      const idPenerima = notif.id_penerima || targetUser?.id_pengguna
      if (!idPenerima) return
      await createDbNotifications([{ ...notif, id_penerima: idPenerima }])
      await refresh(s.auth)
    },
    [refresh, s.auth, s.users]
  )

  const markNotificationRead = useCallback(
    async (id) => {
      if (!s.auth?.verified) return
      set((p) => ({
        ...p,
        notifications: (p.notifications || []).map((n) => (n.id === id ? { ...n, read: true } : n))
      }))
      if (typeof id === 'number') {
        const res = await markNotificationReadTx(s.auth, id)
        if (!res.ok) {
          toast(res.message || 'Gagal memperbarui status notifikasi.', 'bad', 'Akses Ditolak')
        }
      }
    },
    [s.auth, toast]
  )

  const markAllNotificationsRead = useCallback(
    async (target) => {
      if (!s.auth?.verified) return
      const idsToUpdate = (s.notifications || [])
        .filter((n) => (!target || n.target === target) && !n.read && typeof n.id === 'number')
        .map((n) => n.id)
      set((p) => ({
        ...p,
        notifications: (p.notifications || []).map((n) => (!target || n.target === target ? { ...n, read: true } : n))
      }))
      if (idsToUpdate.length > 0) {
        const res = await markAllNotificationsReadTx(s.auth, idsToUpdate)
        if (!res.ok) {
          toast(res.message || 'Gagal memperbarui notifikasi.', 'bad', 'Akses Ditolak')
        }
      }
    },
    [s.auth, s.notifications, toast]
  )

  const createAssetGroup = useCallback(
    async (payload) => {
      const res = await createAssetGroupTx(s.auth, payload, { categories: s.categories, locations: s.locations })
      if (!res.ok) {
        toast(res.message || 'Gagal menyimpan aset ke Supabase.', 'bad', 'Gagal Simpan')
        return res
      }
      await refresh(s.auth)
      return res
    },
    [refresh, s.auth, s.categories, s.locations, toast]
  )

  const submitLoan = useCallback(
    async (payload) => {
      const res = await submitLoanTx(s.auth, payload, s.users)
      if (!res.ok) {
        toast(res.message || 'Gagal mengirim pengajuan ke Supabase.', 'bad', 'Gagal Mengajukan')
        return res
      }
      await refresh(s.auth)
      return res
    },
    [refresh, s.auth, s.users, toast]
  )

  const cancelLoan = useCallback(
    async (loan) => {
      const res = await cancelLoanTx(s.auth, loan)
      if (!res.ok) {
        toast(res.message || 'Gagal membatalkan pengajuan.', 'bad', 'Gagal Batal')
        return res
      }
      await refresh(s.auth)
      return res
    },
    [refresh, s.auth, toast]
  )

  const approveLoan = useCallback(
    async (loan) => {
      const res = await approveLoanTx(s.auth, loan)
      if (!res.ok) {
        toast(res.message || 'Gagal menyetujui pengajuan.', 'bad', 'Gagal')
        return res
      }
      await refresh(s.auth)
      return res
    },
    [refresh, s.auth, toast]
  )

  const rejectLoan = useCallback(
    async (loan, reasonText) => {
      const res = await rejectLoanTx(s.auth, loan, reasonText)
      if (!res.ok) {
        toast(res.message || 'Gagal menolak pengajuan.', 'bad', 'Gagal')
        return res
      }
      await refresh(s.auth)
      return res
    },
    [refresh, s.auth, toast]
  )

  const confirmHandoverQr = useCallback(
    async (loan) => {
      const res = await confirmHandoverQrTx(s.auth, loan)
      if (!res.ok) {
        toast(res.message || 'Gagal mencatat serah-terima.', 'bad', 'Gagal Serah-Terima')
        return res
      }
      await refresh(s.auth)
      return res
    },
    [refresh, s.auth, toast]
  )

  const createManualLoan = useCallback(
    async (payload) => {
      const res = await createManualLoanTx(s.auth, payload, { users: s.users, rawBarang: s.rawBarang, assets: s.assets })
      if (!res.ok) {
        toast(res.message || 'Gagal mencatat peminjaman manual.', 'bad', 'Gagal Simpan')
        return res
      }
      await refresh(s.auth)
      return res
    },
    [refresh, s.assets, s.auth, s.rawBarang, s.users, toast]
  )

  const completeReturn = useCallback(
    async (payload) => {
      const res = await completeReturnTx(s.auth, payload, s.settings)
      if (!res.ok) {
        toast(res.message || 'Gagal mencatat pengembalian.', 'bad', 'Gagal Simpan')
        return res
      }
      await refresh(s.auth)
      return res
    },
    [refresh, s.auth, s.settings, toast]
  )

  const createReport = useCallback(
    async (payload) => {
      const res = await createReportTx(s.auth, payload, s.users)
      if (!res.ok) {
        toast(res.message || 'Gagal mengirim laporan kendala.', 'bad', 'Gagal Kirim')
        return res
      }
      await refresh(s.auth)
      return res
    },
    [refresh, s.auth, s.users, toast]
  )

  const updateReportProgress = useCallback(
    async (report, progressNote) => {
      const res = await updateReportProgressTx(s.auth, report, progressNote, s.users)
      if (!res.ok) {
        toast(res.message || 'Gagal menyimpan progres laporan.', 'bad', 'Gagal')
        return res
      }
      await refresh(s.auth)
      return res
    },
    [refresh, s.auth, s.users, toast]
  )

  const resolveReport = useCallback(
    async (report, jenisKeputusan = 'perbaikan', noteText = '') => {
      const res = await resolveReportTx(s.auth, report, jenisKeputusan, noteText, s.users)
      if (!res.ok) {
        toast(res.message || 'Gagal menyelesaikan laporan.', 'bad', 'Gagal')
        return res
      }
      await refresh(s.auth)
      return res
    },
    [refresh, s.auth, s.users, toast]
  )

  return {
    s,
    up,
    logout,
    authenticate,
    authChecking,
    addNotification,
    markNotificationRead,
    markAllNotificationsRead,
    createAssetGroup,
    submitLoan,
    approveLoan,
    rejectLoan,
    confirmHandoverQr,
    createManualLoan,
    cancelLoan,
    completeReturn,
    createReport,
    updateReportProgress,
    resolveReport,
    refresh,
    dbReady,
    isLoading,
    dbMode,
    dbError,
    toasts,
    toast,
    dismissToast
  }
}
