import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  LayoutGrid, Package, ArrowLeftRight, Undo2, Wrench, Settings,
  LogOut, Bell, Menu, RotateCcw, Shield, History, GraduationCap,
  CheckCircle2, Clock, AlertTriangle, X, ArrowRight, Check
} from 'lucide-react'
import { useStore } from './store.js'
import { cx, Btn, Badge, ToastContainer, useScrollLock, resetScrollLock } from './components/ui.jsx'

// Auth Pages
import Login from './pages/auth/Login.jsx'

// Laboran Pages (lazy-loaded)
const Dashboard = lazy(() => import('./pages/laboran/Dashboard.jsx'))
const Katalog = lazy(() => import('./pages/laboran/Katalog.jsx'))
const Peminjaman = lazy(() => import('./pages/laboran/Peminjaman.jsx'))
const Pengembalian = lazy(() => import('./pages/laboran/Pengembalian.jsx'))
const Laporan = lazy(() => import('./pages/laboran/Laporan.jsx'))
const Pengaturan = lazy(() => import('./pages/laboran/Pengaturan.jsx'))

// Mahasiswa Pages (lazy-loaded)
const MhsBeranda = lazy(() => import('./pages/mahasiswa/MhsBeranda.jsx'))
const MhsKatalog = lazy(() => import('./pages/mahasiswa/MhsKatalog.jsx'))
const MhsPeminjaman = lazy(() => import('./pages/mahasiswa/MhsPeminjaman.jsx'))
const MhsRiwayatKendala = lazy(() => import('./pages/mahasiswa/MhsRiwayatKendala.jsx'))

const laboranNav = [
  ['dashboard', 'Dashboard', LayoutGrid],
  ['katalog', 'Katalog Alat', Package],
  ['peminjaman', 'Peminjaman', ArrowLeftRight],
  ['pengembalian', 'Pengembalian', Undo2],
  ['laporan', 'Laporan Kerusakan', Wrench],
  ['pengaturan', 'Pengaturan', Settings]
]

const mahasiswaNav = [
  ['m-beranda', 'Beranda', LayoutGrid],
  ['m-katalog', 'Katalog Alat', Package],
  ['m-peminjaman', 'Peminjaman Saya', ArrowLeftRight],
  ['m-riwayat', 'Riwayat & Kendala', History]
]

const pages = {
  // Laboran
  dashboard: Dashboard,
  katalog: Katalog,
  peminjaman: Peminjaman,
  pengembalian: Pengembalian,
  laporan: Laporan,
  pengaturan: Pengaturan,
  // Mahasiswa
  'm-beranda': MhsBeranda,
  'm-katalog': MhsKatalog,
  'm-peminjaman': MhsPeminjaman,
  'm-riwayat': MhsRiwayatKendala
}

export default function App() {
  const store = useStore()
  const auth = store.s.auth
  const isVerifiedAuth = Boolean(auth?.verified && auth?.id_pengguna)
  const isMhs = isVerifiedAuth && Number(auth.id_peran) === 1
  const defaultPage = isVerifiedAuth ? (isMhs ? 'm-beranda' : 'dashboard') : 'login'

  const [page, setPage] = useState(() => location.hash.slice(1) || defaultPage)
  const [open, setOpen] = useState(false)
  const [showNotifs, setShowNotifs] = useState(false)
  const notifRef = useRef(null)

  // Kunci scroll latar hanya saat drawer menu mobile terbuka
  useScrollLock(open)

  // Tutup drawer menu mobile saat menekan Escape atau saat logout/tidak terautentikasi
  useEffect(() => {
    if (!open) return
    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open])

  useEffect(() => {
    if (!isVerifiedAuth || page === 'login') {
      setOpen(false)
      setShowNotifs(false)
      resetScrollLock()
    }
  }, [isVerifiedAuth, page])

  // Listen to hash changes and enforce server-verified role-based access
  useEffect(() => {
    const handleHash = () => {
      if (store.authChecking) return
      const p = location.hash.slice(1)
      if (!isVerifiedAuth) {
        if (p && p !== 'login') location.hash = 'login'
        setPage('login')
        return
      }

      if (!p || p === 'login') {
        const home = isMhs ? 'm-beranda' : 'dashboard'
        location.hash = home
        setPage(home)
        return
      }

      // Route guard: Prevent Mahasiswa from accessing Laboran pages & vice versa
      if (isMhs && (!p.startsWith('m-') || !pages[p])) {
        location.hash = 'm-beranda'
        setPage('m-beranda')
        return
      }
      if (!isMhs && (p.startsWith('m-') || !pages[p])) {
        location.hash = 'dashboard'
        setPage('dashboard')
        return
      }

      setPage(p)
    }

    handleHash()
    addEventListener('hashchange', handleHash)
    return () => removeEventListener('hashchange', handleHash)
  }, [isVerifiedAuth, isMhs, store.authChecking])

  // Close notification popover on outside click
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setShowNotifs(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const go = useCallback((p) => {
    location.hash = p
    setPage(p)
    setOpen(false)
    setShowNotifs(false)
    resetScrollLock()
  }, [])

  // Handle Logout (Single Entry back to Login)
  const handleLogout = useCallback(async () => {
    if (confirm('Keluar dari sesi akun Anda dan kembali ke Halaman Login?')) {
      await store.logout()
      if (store.toast) store.toast('Sesi akun Anda telah keluar.', 'info', 'Logout Berhasil')
      go('login')
    }
  }, [go, store])

  const notifications = useMemo(
    () => (store.s.notifications || []).filter((n) => (isMhs ? n.target === 'mahasiswa' : n.target === 'laboran')),
    [store.s.notifications, isMhs]
  )
  const unreadCount = useMemo(() => notifications.filter((n) => !n.read).length, [notifications])

  if (store.authChecking) {
    return (
      <div className="min-h-dvh grid place-items-center bg-canvas text-plum-900 p-6">
        <ToastContainer toasts={store.toasts} onDismiss={store.dismissToast} />
        <div className="text-center space-y-2">
          <div className="w-10 h-10 mx-auto rounded-2xl bg-plum-900 text-panel grid place-items-center font-black text-lg shadow-soft animate-pulse">
            L
          </div>
          <p className="text-xs font-bold text-plum-600">Memverifikasi sesi LabEquip...</p>
        </div>
      </div>
    )
  }

  // If not authenticated or on 'login' page, render Login view standalone
  if (!isVerifiedAuth || page === 'login') {
    return (
      <>
        <ToastContainer toasts={store.toasts} onDismiss={store.dismissToast} />
        <Login
          store={store}
          onSuccess={(loggedRole) => {
            if (loggedRole === 'mahasiswa') {
              go('m-beranda')
            } else {
              go('dashboard')
            }
          }}
        />
      </>
    )
  }

  const Page = pages[page] || (isMhs ? MhsBeranda : Dashboard)
  const navList = isMhs ? mahasiswaNav : laboranNav
  const student = {
    id_pengguna: auth.id_pengguna,
    name: auth.name || 'Mahasiswa',
    nim: auth.nim || '-',
    avatar: auth.avatar || 'PT'
  }

  return (
    <div className="min-h-dvh lg:flex bg-canvas">
      <ToastContainer toasts={store.toasts} onDismiss={store.dismissToast} />
      {/* SIDEBAR NAVIGATION
          ─ Mobile:  fixed fullscreen overlay (slide-in dari kiri)
          ─ Desktop: sticky top-0, h-screen, overflow-y-auto agar menu
            panjang bisa di-scroll mandiri tanpa ikut konten utama       */}
      <aside
        className={cx(
          'fixed inset-y-0 left-0 !mt-0 m-0 z-40 w-[245px] h-full lg:h-screen bg-side border-r border-line/60 flex flex-col transition-transform duration-200 overflow-hidden',
          'lg:sticky lg:top-0 lg:translate-x-0 lg:z-auto lg:shrink-0',
          open ? 'translate-x-0' : '-translate-x-full'
        )}
      >
        {/* Inner wrapper — scrollable hanya di dalam sidebar */}
        <div className="flex flex-col justify-between h-full overflow-y-auto overflow-x-hidden overscroll-contain p-4">
          <div>
            {/* Logo & Brand Header */}
            <div className="mb-5 flex items-center shrink-0">
              <img
                src="/img/logo-labequip.png"
                alt="LabEquip — Lab Management MVP"
                loading="lazy"
                decoding="async"
                className="max-w-full w-auto h-11 object-contain"
              />
            </div>

            {/* MENU ITEMS (Strictly matching logged in role) */}
            <nav className="flex flex-col gap-1">
              <p className="px-2.5 mb-1 text-[11px] font-bold uppercase tracking-wider text-plum-400">
                {isMhs ? 'Menu Mahasiswa' : 'Menu Laboran'}
              </p>
              {navList.map(([k, label, Icon]) => {
                const active = page === k
                return (
                  <button
                    key={k}
                    onClick={() => go(k)}
                    className={cx(
                      'flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs sm:text-[0.84rem] text-left transition-all duration-150 font-semibold cursor-pointer select-none active:scale-[0.98]',
                      active
                        ? 'bg-plum-800 text-white shadow-xs font-bold hover:bg-plum-900 hover:text-white'
                        : 'text-plum-800 hover:bg-white/80 hover:text-plum-900'
                    )}
                  >
                    <Icon size={17} className={active ? 'text-white' : 'text-plum-400'} />
                    <span>{label}</span>
                  </button>
                )
              })}
            </nav>
          </div>

          {/* FOOTER ACTIONS — tempelkan ke bawah dalam scroll-container */}
          <div className="border-t border-line/60 pt-4 space-y-1.5 mt-auto">
            {!isMhs && (
              <button
                onClick={async () => {
                  if (confirm('Keluar dan bersihkan preferensi tampilan lokal?')) {
                    await store.reset()
                    if (store.toast) store.toast('Preferensi lokal dibersihkan dan sesi ditutup.', 'ok', 'Reset Berhasil')
                    go('login')
                  }
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-bold text-plum-600 hover:text-plum-900 hover:bg-white/60 rounded-lg transition cursor-pointer"
              >
                <RotateCcw size={14} /> Reset Preferensi Lokal
              </button>
            )}
            <button
              onClick={handleLogout}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-bold text-rose-600 hover:bg-rose-50 rounded-lg transition cursor-pointer"
            >
              <LogOut size={14} /> Keluar (Logout)
            </button>
          </div>
        </div>
      </aside>

      {/* MOBILE BACKDROP OVERLAY */}
      {open && (
        <div
          className="fixed inset-0 !mt-0 m-0 z-30 bg-plum-900/50 backdrop-blur-xs lg:hidden overscroll-contain"
          onClick={() => setOpen(false)}
        />
      )}

      {/* MAIN VIEW AREA
          ─ Mobile: scroll dokumen alami agar pull-to-refresh & scroll sentuh lancar
          ─ Desktop (lg): flex-1 + h-screen + overflow-y-auto agar scroll mandiri */}
      <main className="flex-1 min-w-0 lg:overflow-y-auto lg:overscroll-contain lg:h-screen p-4 sm:p-5 lg:p-6">
        {/* TOP BAR / HEADER */}
        <div className="flex items-center justify-between gap-3 mb-5 relative">
          <div className="flex items-center gap-3">
            <button
              className="lg:hidden p-2.5 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-2xl bg-white border border-line/70 text-plum-800 shadow-soft cursor-pointer hover:bg-input transition-colors duration-150"
              onClick={() => setOpen(true)}
              aria-label="Buka Menu Navigasi"
            >
              <Menu size={20} />
            </button>
            <div className="hidden lg:flex items-center gap-2 text-xs font-semibold text-plum-500">
              <span>Sistem Manajemen Laboratorium</span>
              <span>•</span>
              <span className="font-bold text-plum-900">
                {isMhs ? 'Portal Mahasiswa' : 'Panel Kendali Laboran'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 ml-auto relative" ref={notifRef}>
            {/* ACTIVE USER PROFILE CHIP (Beside Notification) */}
            <div className="flex items-center gap-2.5 bg-white border border-line/70 pl-1.5 pr-3.5 py-1 rounded-2xl shadow-soft hover:border-plum-400/50 transition-all duration-150 select-none">
              <div className="relative w-8 h-8 rounded-xl bg-plum-800 text-white grid place-items-center font-bold text-xs shrink-0 shadow-xs">
                {isMhs ? (student.avatar || 'AF') : 'K2'}
                <span className="absolute -right-0.5 -bottom-0.5 w-2.5 h-2.5 rounded-full bg-emerald-500 border-2 border-white" />
              </div>
              <div className="min-w-0 text-left hidden sm:block">
                <p className="font-extrabold text-xs text-plum-900 truncate leading-tight max-w-[130px] lg:max-w-[180px]">
                  {isMhs ? student.name : (auth?.name || 'Kelompok 2')}
                </p>
                <p className="text-xs font-semibold text-plum-500 truncate leading-tight mt-0.5">
                  {isMhs ? `NIM ${student.nim} • Mhs` : (auth?.id_peran === 3 ? 'Kepala Lab PTI' : auth?.id_peran === 4 ? 'Admin Lab PTI' : 'Laboran PTI')}
                </p>
              </div>
            </div>

            {/* Notification Bell Button */}
            <button
              onClick={() => setShowNotifs(!showNotifs)}
              className={cx(
                'relative grid place-items-center w-11 h-11 rounded-2xl border transition-all duration-150 cursor-pointer shadow-soft active:scale-[0.98]',
                showNotifs
                  ? 'bg-plum-800 text-white border-plum-800'
                  : 'bg-white border-line/70 text-plum-800 hover:text-plum-950 hover:border-plum-400/60'
              )}
              aria-label="Notifikasi"
            >
              <Bell size={18} />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-rose-500 text-white text-xs font-bold grid place-items-center border-2 border-white shadow-xs">
                  {unreadCount}
                </span>
              )}
            </button>

            {/* INTERACTIVE NOTIFICATIONS POPOVER */}
            {showNotifs && (
              <div className="absolute right-0 top-12 z-50 w-80 sm:w-96 max-w-[calc(100vw-2rem)] bg-white rounded-2xl border border-line/80 shadow-2xl p-4 animate-in fade-in zoom-in-95 duration-150">
                <div className="flex items-center justify-between pb-3 mb-3 border-b border-line/60">
                  <div className="flex items-center gap-2">
                    <span className="font-extrabold text-sm text-plum-900">Notifikasi</span>
                    {unreadCount > 0 && (
                      <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-rose-50 text-rose-700 border border-rose-200">
                        {unreadCount} Baru
                      </span>
                    )}
                  </div>
                  {unreadCount > 0 && (
                    <button
                      onClick={() => store.markAllNotificationsRead(isMhs ? 'mahasiswa' : 'laboran')}
                      className="text-xs font-bold text-plum-600 hover:text-plum-900 hover:underline cursor-pointer py-1"
                    >
                      Tandai Sudah Dibaca
                    </button>
                  )}
                </div>

                <div className="max-h-80 overflow-y-auto overscroll-contain space-y-2.5 pr-1">
                  {notifications.length === 0 ? (
                    <div className="text-center py-8 px-4 space-y-1">
                      <p className="text-xs font-bold text-plum-700">Tidak ada notifikasi saat ini</p>
                      <p className="text-xs text-plum-500">
                        {isMhs
                          ? 'Pembaruan status peminjaman dan pengingat tenggat akan muncul di sini.'
                          : 'Pengajuan peminjaman baru dan tugas verifikasi akan muncul di sini.'}
                      </p>
                    </div>
                  ) : (
                    notifications.map(n => (
                      <div
                        key={n.id}
                        onClick={() => {
                          store.markNotificationRead(n.id)
                          if (n.link) go(n.link)
                        }}
                        className={cx(
                          'p-3 rounded-xl border transition text-left cursor-pointer flex items-start gap-3 relative min-h-[44px]',
                          n.read
                            ? 'bg-canvas/50 border-line/50 hover:bg-canvas'
                            : 'bg-plum-50/40 border-plum-200 hover:bg-plum-50/80'
                        )}
                      >
                        <div className="mt-0.5 shrink-0">
                          {n.type === 'approved' ? (
                            <div className="w-6 h-6 rounded-full bg-emerald-100 text-emerald-700 grid place-items-center">
                              <CheckCircle2 size={14} />
                            </div>
                          ) : n.type === 'reminder' ? (
                            <div className="w-6 h-6 rounded-full bg-amber-100 text-amber-700 grid place-items-center">
                              <Clock size={14} />
                            </div>
                          ) : (
                            <div className="w-6 h-6 rounded-full bg-sky-100 text-sky-700 grid place-items-center">
                              <Wrench size={14} />
                            </div>
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="font-bold text-xs text-plum-900 leading-tight">
                            {n.title}
                          </p>
                          <p className="text-xs text-plum-600/90 mt-1 leading-snug">
                            {n.message}
                          </p>
                          <p className="text-xs text-plum-400 font-medium mt-1.5">
                            {n.time}
                          </p>
                        </div>
                        {!n.read && (
                          <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0 mt-1" />
                        )}
                      </div>
                    ))
                  )}
                </div>

                <div className="pt-3 mt-3 border-t border-line/50 text-center">
                  <button
                    onClick={() => go(isMhs ? 'm-peminjaman' : 'peminjaman')}
                    className="text-xs font-bold text-plum-600 hover:text-plum-900 inline-flex items-center gap-1 cursor-pointer min-h-[36px] px-2"
                  >
                    {isMhs ? 'Buka Peminjaman Saya' : 'Buka Antrean Peminjaman'} <ArrowRight size={13} />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* ACTIVE PAGE CONTENT */}
        <Suspense
          fallback={
            <div className="py-12 text-center text-xs font-semibold text-plum-500">
              Memuat halaman...
            </div>
          }
        >
          <Page store={store} go={go} />
        </Suspense>
      </main>
    </div>
  )
}
