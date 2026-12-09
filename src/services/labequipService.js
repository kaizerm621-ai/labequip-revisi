import { supabase, isSupabaseConfigured } from '../lib/supabase.js'
import { verifyRoleAccess } from './authService.js'
import { sanitizeText, sanitizeCode, sanitizeIdentifier, isValidIsoDate, clampInt } from '../lib/sanitize.js'

const STAFF_ROLE_IDS = [2, 3, 4] // Laboran, Kepala Lab, Admin Sistem
const ALL_ROLE_IDS = [1, 2, 3, 4]

export const DEFAULT_SETTINGS = {
  name: 'Kelompok 2 — Asisten Laboran',
  unit: 'Laboratorium Pendidikan Teknologi Informasi — FKIP Unsulbar',
  email: 'laboran.pti@unsulbar.ac.id',
  maxDays: '7 Hari (Sesuai SOP Lab PTI)',
  fineLate: 5000,
  fineLost: 150000,
  reminder: 'H-1 sebelum jatuh tempo',
  autoValidate: true,
  theme: 'Terang',
  notif: true
}

const COND_LABEL = {
  baik: 'Baik',
  rusak_ringan: 'Rusak Ringan',
  rusak_berat: 'Rusak Berat',
  hilang: 'Hilang'
}

const DECISION_LABEL = {
  perbaikan: 'Perbaikan Internal / Teknisi Ahli',
  penggantian: 'Ganti Rugi / Penggantian Komponen Serupa',
  penghapusan_aset: 'Penghapusan Aset dari Inventaris',
  tanpa_tindakan: 'Bebas Sanksi / Tanpa Tindak Lanjut'
}

const CATALOG_SOP_DEFAULTS = [
  {
    match: 'oscilloscope',
    accessories: ['2x Probe Pasif 10X', 'Kabel Daya AC Grounded', 'Kabel BNC to Alligator Clip', 'Buku Petunjuk Operasional'],
    rules: 'Wajib didampingi asisten saat pertama kali menyalakan. Dilarang melepas kabel ground secara paksa.'
  },
  {
    match: 'esp32',
    accessories: ['Modul ESP32 DevKit v1', 'Breadboard 830 Titik', '40x Kabel Jumper Male-Female', 'Kabel Micro-USB Data'],
    rules: 'Dilarang menghubungkan pin GPIO 5V secara terbalik. Kembalikan sensor dalam kotak kompartemen aslinya.'
  },
  {
    match: 'multimeter',
    accessories: ['TL75 Hard Point Test Lead Set', 'AC175 Alligator Clips', 'Holster Pelindung Kuning Fluke', 'Probe Suhu 80BK-A'],
    rules: 'Pastikan skala selektor sesuai besaran ukur sebelum probe dihubungkan ke sumber tegangan tinggi.'
  },
  {
    match: 'proyektor',
    accessories: ['Kabel HDMI 3 Meter', 'Kabel Power 3 Pin', 'Remote Control + Baterai', 'Tas Jinjing Epson'],
    rules: 'Biarkan kipas pendingin mati sepenuhnya sebelum mencabut kabel daya dari stopkontak.'
  },
  {
    match: 'function generator',
    accessories: ['Kabel Power', 'Kabel BNC to BNC Clip'],
    rules: 'Pastikan terminasi beban sesuai sebelum mengaktifkan output sinyal.'
  }
]

function findCatalogSop(namaBarang = '') {
  const low = String(namaBarang).toLowerCase()
  return (
    CATALOG_SOP_DEFAULTS.find((d) => low.includes(d.match)) || {
      accessories: ['Unit Utama', 'Kabel Daya / Kelengkapan Standar'],
      rules: 'Patuhi SOP keselamatan kerja dan pemeriksaan kelengkapan di loket Lab PTI Unsulbar.'
    }
  )
}

function formatDateId(val) {
  if (!val) return '-'
  const d = new Date(val)
  if (Number.isNaN(d.getTime())) return String(val)
  return d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' })
}

function formatDateTimeId(val) {
  if (!val) return '-'
  const d = new Date(val)
  if (Number.isNaN(d.getTime())) return String(val)
  return (
    d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }) +
    ' • ' +
    d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) +
    ' WITA'
  )
}

function parseReportKronologi(raw = '') {
  const match = String(raw).match(/^\[Alat:\s*([^|\]]+)\s*\|\s*Nama:\s*([^|\]]+)\s*\|\s*Urgensi:\s*([^\]]+)\]\s*(.*)$/s)
  if (!match) {
    return { code: '', tool: '', severity: '', issue: raw }
  }
  return {
    code: match[1].trim(),
    tool: match[2].trim(),
    severity: match[3].trim(),
    issue: match[4].trim()
  }
}

function parseFlexibleDate(str) {
  if (!str) return null
  const s = String(str).trim()
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) {
    const d = new Date(s.slice(0, 10) + 'T00:00:00')
    return Number.isNaN(d.getTime()) ? null : d
  }
  const months = { jan: 0, feb: 1, mar: 2, apr: 3, mei: 4, may: 4, jun: 5, jul: 6, agu: 7, ags: 7, aug: 7, sep: 8, okt: 9, oct: 9, nov: 10, des: 11, dec: 11 }
  const match = s.match(/(\d{1,2})\s+([A-Za-z]{3,4})\s+(\d{4})/)
  if (match) {
    const d = parseInt(match[1], 10)
    const m = months[match[2].toLowerCase().slice(0, 3)]
    const y = parseInt(match[3], 10)
    if (m !== undefined) return new Date(y, m, d)
  }
  return null
}

export function countWorkingDaysLate(dueDateStr, refDate = new Date()) {
  const due = parseFlexibleDate(dueDateStr)
  if (!due) return 0
  const end = new Date(refDate.getFullYear(), refDate.getMonth(), refDate.getDate())
  if (end <= due) return 0
  let count = 0
  const cur = new Date(due)
  cur.setDate(cur.getDate() + 1)
  while (cur <= end) {
    const day = cur.getDay()
    if (day !== 0 && day !== 6) count++
    cur.setDate(cur.getDate() + 1)
  }
  return count
}

export function groupBarangToAssets(barangRows = [], categories = [], locations = []) {
  const catMap = Object.fromEntries((categories || []).map((c) => [c.id_kategori, c]))
  const locMap = Object.fromEntries((locations || []).map((l) => [l.id_lokasi, l]))
  const activeRows = (barangRows || []).filter((b) => b.status_aktif !== false)

  const groups = new Map()
  for (const row of activeRows) {
    const key = `${row.id_kategori}::${row.id_lokasi}::${(row.nama_barang || '').trim().toLowerCase()}`
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push(row)
  }

  return Array.from(groups.entries()).map(([groupKey, units]) => {
    const sorted = [...units].sort((a, b) => String(a.kode_aset).localeCompare(String(b.kode_aset)))
    const availableUnits = sorted.filter(
      (u) => u.status_barang === 'tersedia' && u.kondisi_terakhir !== 'hilang' && u.kondisi_terakhir !== 'rusak_berat'
    )
    const primary = availableUnits[0] || sorted[0]
    const stock = availableUnits.length
    const hasRepair = sorted.some((u) => u.status_barang === 'perbaikan')
    const st = stock > 3 ? 'Tersedia' : stock > 0 ? 'Terbatas' : hasRepair ? 'Perbaikan' : 'Dipinjam'

    const worstCond =
      sorted.find((u) => u.kondisi_terakhir === 'hilang')?.kondisi_terakhir ||
      sorted.find((u) => u.kondisi_terakhir === 'rusak_berat')?.kondisi_terakhir ||
      sorted.find((u) => u.kondisi_terakhir === 'rusak_ringan')?.kondisi_terakhir ||
      'baik'

    const sop = findCatalogSop(primary.nama_barang)

    return {
      groupKey,
      id_kategori: primary.id_kategori,
      id_lokasi: primary.id_lokasi,
      code: primary.kode_aset,
      unitCodes: sorted.map((u) => u.kode_aset),
      units: sorted,
      availableUnits,
      name: primary.nama_barang,
      cat: catMap[primary.id_kategori]?.nama_kategori || 'Alat Ukur',
      loc: locMap[primary.id_lokasi]?.nama_lokasi || 'Lab PTI Unsulbar',
      stock,
      totalUnits: sorted.length,
      cond: COND_LABEL[stock > 0 ? 'baik' : worstCond] || 'Baik',
      st,
      spec: primary.merek_spesifikasi || 'Spesifikasi standar laboratorium PTI Unsulbar.',
      accessories: sop.accessories,
      rules: sop.rules
    }
  })
}

export async function writeActivityLog({ id_pengguna, aksi, nama_entitas, id_rekaman = null, nilai_lama = null, nilai_baru = null }) {
  if (!isSupabaseConfigured || !supabase || !id_pengguna) return
  try {
    await supabase.from('log_aktivitas').insert({
      id_pengguna,
      aksi,
      nama_entitas,
      id_rekaman,
      nilai_lama,
      nilai_baru
    })
  } catch (err) {
    console.warn('[Supabase] log_aktivitas warning:', err?.message || err)
  }
}

export async function createDbNotifications(items = []) {
  if (!isSupabaseConfigured || !supabase || !items.length) return
  try {
    const payload = items
      .filter((n) => n.id_penerima)
      .map((n) => {
        const hasRef = Boolean(n.jenis_referensi && n.id_referensi)
        return {
          id_penerima: n.id_penerima,
          jenis_notifikasi: n.title || n.jenis_notifikasi || 'Informasi LabEquip',
          saluran: 'aplikasi',
          jenis_referensi: hasRef ? n.jenis_referensi : null,
          id_referensi: hasRef ? n.id_referensi : null,
          isi_pesan: n.message || n.isi_pesan || '',
          status_kirim: 'menunggu',
          waktu_kirim: new Date().toISOString()
        }
      })
    if (payload.length > 0) {
      await supabase.from('notifikasi').insert(payload)
    }
  } catch (err) {
    console.warn('[Supabase] notifikasi insert warning:', err?.message || err)
  }
}

export async function fetchAllLabequipData(settings = DEFAULT_SETTINGS, auth = null) {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, error: 'Konfigurasi Supabase (.env) belum diatur.' }
  }

  const isStudent = Number(auth?.id_peran) === 1
  const notifQuery = supabase
    .from('notifikasi')
    .select('id_notifikasi,id_penerima,jenis_notifikasi,saluran,jenis_referensi,id_referensi,isi_pesan,status_kirim,waktu_kirim')
    .order('id_notifikasi', { ascending: false })
    .limit(50)

  const results = await Promise.allSettled([
    supabase.from('peran').select('id_peran,nama_peran,deskripsi_peran').order('id_peran'),
    supabase.from('kategori_barang').select('id_kategori,nama_kategori,deskripsi_kategori').order('id_kategori'),
    supabase.from('lokasi').select('id_lokasi,nama_lokasi,keterangan').order('id_lokasi'),
    supabase.from('pengguna').select('id_pengguna,id_peran,nama_lengkap,nim_nip,email,no_whatsapp,status_akun').order('id_pengguna'),
    supabase.from('barang').select('id_barang,id_kategori,id_lokasi,kode_aset,nama_barang,merek_spesifikasi,kondisi_terakhir,status_barang,status_aktif').order('id_barang'),
    supabase.from('peminjaman').select('id_peminjaman,id_peminjam,id_pemroses,tgl_pengajuan,tgl_pinjam,tgl_rencana_kembali,keperluan,status_peminjaman,alasan_penolakan,tgl_keputusan').order('id_peminjaman', { ascending: false }).limit(100),
    supabase.from('detail_peminjaman').select('id_detail_pinjam,id_peminjaman,id_barang,kondisi_keluar,waktu_scan_keluar').order('id_detail_pinjam'),
    supabase.from('serah_terima').select('id_serah_terima,id_peminjaman,id_laboran,waktu_serah_terima,catatan_serah_terima').order('id_serah_terima', { ascending: false }).limit(100),
    supabase.from('pengembalian').select('id_pengembalian,id_peminjaman,id_laboran,tgl_kembali_aktual,hari_terlambat,catatan_pengembalian').order('id_pengembalian', { ascending: false }).limit(100),
    supabase.from('detail_pengembalian').select('id_detail_kembali,id_pengembalian,id_detail_pinjam,kondisi_masuk,catatan_kondisi').order('id_detail_kembali'),
    supabase.from('laporan_kerusakan_kehilangan').select('id_laporan,id_detail_kembali,id_pelapor,jenis_laporan,kronologi,tgl_laporan,status_laporan').order('id_laporan', { ascending: false }).limit(100),
    supabase.from('keputusan_tindak_lanjut').select('id_keputusan,id_laporan,id_kepala_lab,jenis_keputusan,catatan_keputusan,tgl_keputusan').order('id_keputusan', { ascending: false }).limit(100),
    isStudent && auth?.id_pengguna ? notifQuery.eq('id_penerima', auth.id_pengguna) : notifQuery,
    isStudent
      ? Promise.resolve({ data: [], error: null })
      : supabase.from('log_aktivitas').select('id_log,id_pengguna,waktu_aktivitas,aksi,nama_entitas,id_rekaman').order('waktu_aktivitas', { ascending: false }).limit(50)
  ])

  const unwrap = (res) => {
    if (res.status === 'fulfilled' && !res.value.error) {
      return { data: res.value.data || [], error: null }
    }
    const errMsg = res.status === 'fulfilled' ? res.value.error?.message : res.reason?.message
    return { data: [], error: errMsg || 'Query gagal' }
  }

  const peranRes = unwrap(results[0])
  const katRes = unwrap(results[1])
  const lokRes = unwrap(results[2])
  const userRes = unwrap(results[3])
  const barangRes = unwrap(results[4])
  const pinjamRes = unwrap(results[5])
  const detPinjamRes = unwrap(results[6])
  const serahRes = unwrap(results[7])
  const kembaliRes = unwrap(results[8])
  const detKembaliRes = unwrap(results[9])
  const lapRes = unwrap(results[10])
  const kepRes = unwrap(results[11])
  const notifRes = unwrap(results[12])
  const logRes = unwrap(results[13])

  const partialErrors = [
    peranRes.error && `peran: ${peranRes.error}`,
    katRes.error && `kategori_barang: ${katRes.error}`,
    lokRes.error && `lokasi: ${lokRes.error}`,
    userRes.error && `pengguna: ${userRes.error}`,
    barangRes.error && `barang: ${barangRes.error}`,
    pinjamRes.error && `peminjaman: ${pinjamRes.error}`,
    kembaliRes.error && `pengembalian: ${kembaliRes.error}`,
    lapRes.error && `laporan: ${lapRes.error}`,
    notifRes.error && `notifikasi: ${notifRes.error}`
  ].filter(Boolean)

  const roles = peranRes.data
  const categories = katRes.data
  const locations = lokRes.data
  const users = userRes.data

  const roleById = Object.fromEntries(roles.map((r) => [r.id_peran, r]))
  const userById = Object.fromEntries(users.map((u) => [u.id_pengguna, u]))

  const rawBarang = barangRes.data
  const barangById = Object.fromEntries(rawBarang.map((b) => [b.id_barang, b]))
  const assets = groupBarangToAssets(rawBarang, categories, locations)

  const detPinjamRows = detPinjamRes.data
  const detPinjamById = Object.fromEntries(detPinjamRows.map((d) => [d.id_detail_pinjam, d]))
  const detPinjamByPinjam = new Map()
  for (const d of detPinjamRows) {
    if (!detPinjamByPinjam.has(d.id_peminjaman)) detPinjamByPinjam.set(d.id_peminjaman, [])
    detPinjamByPinjam.get(d.id_peminjaman).push(d)
  }

  const serahRows = serahRes.data
  const kembaliRows = kembaliRes.data
  const detKembaliRows = detKembaliRes.data
  const detKembaliById = Object.fromEntries(detKembaliRows.map((d) => [d.id_detail_kembali, d]))
  const detKembaliByPengembalian = new Map()
  for (const dr of detKembaliRows) {
    if (!detKembaliByPengembalian.has(dr.id_pengembalian)) detKembaliByPengembalian.set(dr.id_pengembalian, [])
    detKembaliByPengembalian.get(dr.id_pengembalian).push(dr)
  }

  const fineLate = Number.isFinite(Number(settings?.fineLate)) ? Number(settings.fineLate) : 5000
  const fineLost = Number.isFinite(Number(settings?.fineLost)) ? Number(settings.fineLost) : 150000

  const kembaliByPinjam = Object.fromEntries(kembaliRows.map((k) => [k.id_peminjaman, k]))
  const serahByPinjam = Object.fromEntries(serahRows.map((st) => [st.id_peminjaman, st]))

  const statusMap = {
    menunggu: 'Menunggu',
    disetujui: 'Siap Ambil',
    dipinjam: 'Dipinjam',
    selesai: 'Kembali',
    ditolak: 'Ditolak'
  }

  const loans = pinjamRes.data
    .filter((p) => p.status_peminjaman !== 'dibatalkan')
    .map((p) => {
      const peminjam = userById[p.id_peminjam]
      const details = detPinjamByPinjam.get(p.id_peminjaman) || []
      const units = details.map((d) => barangById[d.id_barang]).filter(Boolean)
      const stRow = serahByPinjam[p.id_peminjaman]
      const retRow = kembaliByPinjam[p.id_peminjaman]
      const uiStatus = statusMap[p.status_peminjaman] || 'Menunggu'

      let note = 'Menunggu validasi jadwal dan asisten lab'
      if (p.status_peminjaman === 'disetujui') note = 'Disetujui Laboran • Siap diambil di loket'
      else if (p.status_peminjaman === 'ditolak') note = `Alasan: ${p.alasan_penolakan || 'Tidak memenuhi ketentuan lab'}`
      else if (p.status_peminjaman === 'dipinjam') note = stRow?.catatan_serah_terima || `Tenggat: ${p.tgl_rencana_kembali}`
      else if (p.status_peminjaman === 'selesai') note = retRow?.catatan_pengembalian || 'Alat telah dikembalikan'

      return {
        id: p.id_peminjaman,
        id_peminjaman: p.id_peminjaman,
        id_peminjam: p.id_peminjam,
        who: peminjam?.nama_lengkap || `Pengguna #${p.id_peminjam}`,
        meta: peminjam
          ? peminjam.id_peran === 1
            ? `NIM: ${peminjam.nim_nip} • Mahasiswa`
            : `${peminjam.nim_nip} • ${roleById[peminjam.id_peran]?.nama_peran || 'Civitas PTI'}`
          : 'Civitas PTI',
        tool: units[0]?.nama_barang || 'Peralatan Laboratorium',
        qty: details.length || 1,
        code: units[0]?.kode_aset || '-',
        unitCodes: units.map((u) => u.kode_aset),
        barangIds: details.map((d) => d.id_barang),
        detailIds: details.map((d) => d.id_detail_pinjam),
        date: formatDateTimeId(p.tgl_pengajuan || p.tgl_pinjam),
        tgl_pinjam: p.tgl_pinjam,
        dueDate: p.tgl_rencana_kembali,
        st: uiStatus,
        purpose: p.keperluan,
        note,
        returnId: retRow ? `#RET-${String(retRow.id_pengembalian).padStart(4, '0')}` : undefined
      }
    })

  const peminjamanById = Object.fromEntries(pinjamRes.data.map((p) => [p.id_peminjaman, p]))
  const completedReturns = kembaliRows.map((ret) => {
    const loan = peminjamanById[ret.id_peminjaman]
    const peminjam = userById[loan?.id_peminjam]
    const detRets = detKembaliByPengembalian.get(ret.id_pengembalian) || []
    const detLoans = detPinjamByPinjam.get(ret.id_peminjaman) || []
    const units = detLoans.map((dp) => barangById[dp.id_barang]).filter(Boolean)
    const lostCount = detRets.filter((dr) => dr.kondisi_masuk === 'hilang' || dr.kondisi_masuk === 'rusak_berat').length
    const daysLate = Number(ret.hari_terlambat) || 0
    const fine = daysLate * fineLate + lostCount * fineLost
    const primaryCond =
      detRets.find((dr) => dr.kondisi_masuk === 'hilang' || dr.kondisi_masuk === 'rusak_berat')?.kondisi_masuk ||
      detRets[0]?.kondisi_masuk ||
      'baik'

    return {
      id: `#RET-${String(ret.id_pengembalian).padStart(4, '0')}`,
      id_pengembalian: ret.id_pengembalian,
      loanId: ret.id_peminjaman,
      id_peminjam: loan?.id_peminjam,
      detailReturnIds: detRets.map((dr) => dr.id_detail_kembali),
      who: peminjam?.nama_lengkap || `Pengguna #${loan?.id_peminjam || '-'}`,
      meta: peminjam ? `NIM: ${peminjam.nim_nip} • Mahasiswa` : 'Mahasiswa PTI',
      tool: units[0]?.nama_barang || 'Peralatan Laboratorium',
      code: units[0]?.kode_aset || '-',
      unitCodes: units.map((u) => u.kode_aset),
      qty: `${detLoans.length || 1} Unit`,
      dueDate: loan?.tgl_rencana_kembali || '',
      actualReturnDate: ret.tgl_kembali_aktual || '',
      daysLate,
      lostCount,
      kondisiMasuk: primaryCond,
      due: `Tenggat ${loan?.tgl_rencana_kembali || '-'}`,
      back: `Kembali ${formatDateId(ret.tgl_kembali_aktual)} (Diverifikasi)`,
      cond: detRets[0]?.catatan_kondisi || ret.catatan_pengembalian || COND_LABEL[primaryCond] || 'Kondisi Baik',
      st: 'Selesai',
      fine
    }
  })

  const pendingReturns = pinjamRes.data
    .filter((p) => p.status_peminjaman === 'dipinjam' && !kembaliByPinjam[p.id_peminjaman])
    .map((p) => {
      const peminjam = userById[p.id_peminjam]
      const detLoans = detPinjamByPinjam.get(p.id_peminjaman) || []
      const units = detLoans.map((dp) => barangById[dp.id_barang]).filter(Boolean)
      const daysLate = countWorkingDaysLate(p.tgl_rencana_kembali)

      return {
        id: `#RET-PINJAM-${p.id_peminjaman}`,
        loanId: p.id_peminjaman,
        id_peminjam: p.id_peminjam,
        detailLoans: detLoans,
        who: peminjam?.nama_lengkap || `Pengguna #${p.id_peminjam}`,
        meta: peminjam ? `NIM: ${peminjam.nim_nip} • Mahasiswa` : 'Mahasiswa PTI',
        tool: units[0]?.nama_barang || 'Peralatan Laboratorium',
        code: units[0]?.kode_aset || '-',
        unitCodes: units.map((u) => u.kode_aset),
        qty: `${detLoans.length || 1} Unit`,
        dueDate: p.tgl_rencana_kembali || '',
        daysLate,
        lostCount: 0,
        kondisiMasuk: 'baik',
        due: `Tenggat ${p.tgl_rencana_kembali || '-'}`,
        back: 'Sedang Dipinjam (Menunggu Loket)',
        cond: 'Menunggu Pemeriksaan Fisik & QC saat Kembali',
        st: daysLate > 0 ? 'Terlambat' : 'Menunggu',
        fine: daysLate * fineLate
      }
    })

  const returns = [...pendingReturns, ...completedReturns]

  const kepByLap = Object.fromEntries(kepRes.data.map((k) => [k.id_laporan, k]))
  const reports = lapRes.data.map((rep) => {
    const pelapor = userById[rep.id_pelapor]
    const kep = kepByLap[rep.id_laporan]
    const detKembali = rep.id_detail_kembali ? detKembaliById[rep.id_detail_kembali] : null
    const detPinjam = detKembali ? detPinjamById[detKembali.id_detail_pinjam] : null
    const unit = detPinjam ? barangById[detPinjam.id_barang] : null
    const parsed = parseReportKronologi(rep.kronologi)

    let st = 'Proses'
    if (rep.status_laporan === 'selesai' || rep.status_laporan === 'ditolak') st = 'Selesai'
    else if (kep?.jenis_keputusan === 'perbaikan') st = 'Perbaikan'

    const defaultProgress =
      rep.status_laporan === 'selesai'
        ? 'Selesai & Kondisi Aset Dipulihkan'
        : rep.status_laporan === 'menunggu_keputusan'
          ? 'Menunggu Keputusan Kepala Lab'
          : rep.status_laporan === 'diverifikasi'
            ? 'Terverifikasi Laboran • Dalam Penanganan'
            : 'Laporan diterima • Menunggu inspeksi fisik loket'

    return {
      id: `#LKP-${String(rep.id_laporan).padStart(4, '0')}`,
      id_laporan: rep.id_laporan,
      id_detail_kembali: rep.id_detail_kembali,
      id_pelapor: rep.id_pelapor,
      who: pelapor?.nama_lengkap || `Pengguna #${rep.id_pelapor}`,
      meta: pelapor ? `${pelapor.nim_nip} • ${roleById[pelapor.id_peran]?.nama_peran || 'Mahasiswa'}` : 'Mahasiswa',
      tool: unit?.nama_barang || parsed.tool || 'Peralatan Lab',
      code: unit?.kode_aset || parsed.code || '-',
      issue: parsed.issue || rep.kronologi,
      jenis_laporan: rep.jenis_laporan,
      severity: parsed.severity || (rep.jenis_laporan === 'kehilangan' ? 'Berat' : 'Sedang'),
      date: formatDateId(rep.tgl_laporan),
      decision: kep ? (DECISION_LABEL[kep.jenis_keputusan] || kep.jenis_keputusan) : 'Menunggu verifikasi Asisten Laboratorium',
      st,
      progress: kep?.catatan_keputusan || defaultProgress
    }
  })

  const notifications = notifRes.data.map((n) => {
    const penerima = userById[n.id_penerima]
    const target = penerima?.id_peran === 1 ? 'mahasiswa' : 'laboran'
    const ref = n.jenis_referensi || ''
    const link =
      target === 'mahasiswa'
        ? ref.includes('laporan')
          ? 'm-riwayat'
          : 'm-peminjaman'
        : ref.includes('laporan')
          ? 'laporan'
          : ref.includes('pengembalian')
            ? 'pengembalian'
            : 'peminjaman'
    const type =
      ref.includes('laporan') || n.jenis_notifikasi?.toLowerCase().includes('kendala')
        ? 'report'
        : n.jenis_notifikasi?.toLowerCase().includes('disetujui')
          ? 'approved'
          : 'reminder'

    return {
      id: n.id_notifikasi,
      id_notifikasi: n.id_notifikasi,
      id_penerima: n.id_penerima,
      target,
      who: penerima?.nama_lengkap || (target === 'mahasiswa' ? 'Mahasiswa' : 'Laboran'),
      title: n.jenis_notifikasi,
      message: n.isi_pesan,
      time: formatDateTimeId(n.waktu_kirim),
      read: n.status_kirim === 'terkirim',
      type,
      link
    }
  })

  const returnDetails = detKembaliRows.map((dk) => {
    const dp = detPinjamById[dk.id_detail_pinjam]
    const brg = dp ? barangById[dp.id_barang] : null
    return {
      id_detail_kembali: dk.id_detail_kembali,
      id_pengembalian: dk.id_pengembalian,
      kode_aset: brg?.kode_aset || '-',
      nama_barang: brg?.nama_barang || 'Peralatan Lab',
      kondisi_masuk: dk.kondisi_masuk
    }
  })

  return {
    ok: true,
    partialErrors,
    data: {
      roles,
      categories,
      locations,
      users,
      rawBarang,
      assets,
      loans,
      returns,
      returnDetails,
      reports,
      notifications,
      activityLogs: logRes.data
    }
  }
}

export async function markNotificationReadTx(auth, id) {
  const check = await verifyRoleAccess(auth, ALL_ROLE_IDS)
  if (!check.ok) return check
  const { error } = await supabase
    .from('notifikasi')
    .update({ status_kirim: 'terkirim', waktu_kirim: new Date().toISOString() })
    .eq('id_notifikasi', id)
  if (error) return { ok: false, message: error.message }
  return { ok: true }
}

export async function markAllNotificationsReadTx(auth, ids) {
  const check = await verifyRoleAccess(auth, ALL_ROLE_IDS)
  if (!check.ok) return check
  if (!ids.length) return { ok: true }
  const { error } = await supabase
    .from('notifikasi')
    .update({ status_kirim: 'terkirim', waktu_kirim: new Date().toISOString() })
    .in('id_notifikasi', ids)
  if (error) return { ok: false, message: error.message }
  return { ok: true }
}

export async function createAssetGroupTx(auth, { name, code, loc, cat, stock, spec }, { categories, locations }) {
  const check = await verifyRoleAccess(auth, STAFF_ROLE_IDS)
  if (!check.ok) return check

  const cleanName = sanitizeText(name, 120)
  const cleanLoc = sanitizeText(loc, 120)
  const cleanSpec = sanitizeText(spec, 400, { multiline: true })
  const baseCode = sanitizeCode(code, 32)
  const stockNum = clampInt(stock, 0, 500)
  if (!cleanName || !baseCode) {
    return { ok: false, message: 'Nama alat dan kode aset wajib diisi dengan format yang valid.' }
  }

  const catObj = (categories || []).find((c) => c.nama_kategori.toLowerCase() === String(cat || '').toLowerCase()) || categories?.[0]
  const locObj =
    (locations || []).find((l) => l.nama_lokasi.toLowerCase().includes(cleanLoc.toLowerCase())) ||
    (locations || []).find((l) => cleanLoc.toLowerCase().includes(l.nama_lokasi.toLowerCase())) ||
    locations?.[0]

  const countToInsert = Math.max(1, stockNum)
  const rows = Array.from({ length: countToInsert }, (_, idx) => {
    const suffix = countToInsert === 1 ? baseCode : `${baseCode}-${String(idx + 1).padStart(2, '0')}`
    return {
      id_kategori: catObj?.id_kategori || 1,
      id_lokasi: locObj?.id_lokasi || 1,
      kode_aset: suffix,
      nama_barang: cleanName,
      merek_spesifikasi: cleanSpec || 'Spesifikasi standar laboratorium.',
      kondisi_terakhir: 'baik',
      status_barang: stockNum === 0 ? 'tidak_tersedia' : 'tersedia',
      status_aktif: true
    }
  })

  const { data: inserted, error } = await supabase.from('barang').insert(rows).select('id_barang')
  if (error) return { ok: false, message: error.message }

  await writeActivityLog({
    id_pengguna: check.user.id_pengguna,
    aksi: 'TAMBAH_BARANG',
    nama_entitas: 'barang',
    id_rekaman: inserted?.[0]?.id_barang || null,
    nilai_baru: { kode_aset: baseCode, nama_barang: cleanName, jumlah_unit: countToInsert }
  })
  return { ok: true }
}

export async function submitLoanTx(auth, { activeAsset, selectedBarangIds = [], startDate, endDate, qtyNum, fullPurpose, notes }, users = []) {
  const check = await verifyRoleAccess(auth, ALL_ROLE_IDS)
  if (!check.ok) return check

  if (!isValidIsoDate(startDate) || !isValidIsoDate(endDate) || endDate < startDate) {
    return { ok: false, message: 'Rentang tanggal peminjaman dan pengembalian tidak valid.' }
  }
  const safeQty = clampInt(qtyNum, 1, 50)
  const cleanPurpose = sanitizeText(fullPurpose, 400, { multiline: true })
  const cleanNotes = sanitizeText(notes, 250)
  if (!cleanPurpose) {
    return { ok: false, message: 'Keperluan peminjaman wajib diisi.' }
  }

  const idPeminjam = check.user.id_pengguna
  const laboranUser = users.find((u) => Number(u.id_peran) === 2)
  const availableUnits = activeAsset.availableUnits || []
  const chosenIds =
    selectedBarangIds.length === safeQty
      ? selectedBarangIds
      : availableUnits.slice(0, safeQty).map((u) => u.id_barang)

  if (chosenIds.length < safeQty) {
    return { ok: false, message: 'Unit fisik yang tersedia di database tidak mencukupi jumlah permintaan.' }
  }

  const { data: loanRow, error: loanErr } = await supabase
    .from('peminjaman')
    .insert({
      id_peminjam: idPeminjam,
      tgl_pinjam: startDate,
      tgl_rencana_kembali: endDate,
      keperluan: cleanNotes ? `${cleanPurpose} • Catatan: ${cleanNotes}` : cleanPurpose,
      status_peminjaman: 'menunggu'
    })
    .select('id_peminjaman')
    .single()

  if (loanErr) return { ok: false, message: loanErr.message }

  const detailPayload = chosenIds.map((id_barang) => {
    const unit = availableUnits.find((u) => u.id_barang === id_barang)
    return {
      id_peminjaman: loanRow.id_peminjaman,
      id_barang,
      kondisi_keluar: unit?.kondisi_terakhir === 'rusak_ringan' ? 'rusak_ringan' : 'baik'
    }
  })

  const { error: detErr } = await supabase.from('detail_peminjaman').insert(detailPayload)
  if (detErr) return { ok: false, message: detErr.message }

  await supabase.from('barang').update({ status_barang: 'dipesan' }).in('id_barang', chosenIds)

  const notifBatch = [
    {
      id_penerima: idPeminjam,
      title: 'Pengajuan Peminjaman Terkirim',
      message: `Pengajuan peminjaman untuk ${activeAsset.name} (${qtyNum} Unit) telah tercatat dan menunggu verifikasi Laboran.`,
      jenis_referensi: 'peminjaman',
      id_referensi: loanRow.id_peminjaman
    }
  ]
  if (laboranUser?.id_pengguna) {
    notifBatch.push({
      id_penerima: laboranUser.id_pengguna,
      title: `Pengajuan Peminjaman Baru (#PINJAM-${loanRow.id_peminjaman})`,
      message: `${check.user.nama_lengkap} mengajukan peminjaman ${activeAsset.name} (${qtyNum} Unit) untuk diverifikasi.`,
      jenis_referensi: 'peminjaman',
      id_referensi: loanRow.id_peminjaman
    })
  }
  await createDbNotifications(notifBatch)

  await writeActivityLog({
    id_pengguna: idPeminjam,
    aksi: 'AJUKAN_PEMINJAMAN',
    nama_entitas: 'peminjaman',
    id_rekaman: loanRow.id_peminjaman,
    nilai_baru: { id_barang: chosenIds, tgl_pinjam: startDate, tgl_rencana_kembali: endDate }
  })

  return { ok: true, id_peminjaman: loanRow.id_peminjaman }
}

export async function cancelLoanTx(auth, loan) {
  const check = await verifyRoleAccess(auth, ALL_ROLE_IDS)
  if (!check.ok) return check

  if (Number(check.user.id_peran) === 1 && Number(loan.id_peminjam) !== Number(check.user.id_pengguna)) {
    return { ok: false, message: 'Akses ditolak: Anda hanya dapat membatalkan pengajuan milik sendiri.' }
  }

  const { error } = await supabase
    .from('peminjaman')
    .update({ status_peminjaman: 'dibatalkan' })
    .eq('id_peminjaman', loan.id_peminjaman)

  if (error) return { ok: false, message: error.message }

  if (loan.barangIds?.length > 0) {
    await supabase.from('barang').update({ status_barang: 'tersedia' }).in('id_barang', loan.barangIds)
  }

  await createDbNotifications([
    {
      id_penerima: check.user.id_pengguna,
      title: 'Pengajuan Dibatalkan',
      message: `Pengajuan peminjaman ${loan.tool} telah berhasil dibatalkan.`,
      jenis_referensi: 'peminjaman',
      id_referensi: loan.id_peminjaman
    }
  ])

  await writeActivityLog({
    id_pengguna: check.user.id_pengguna,
    aksi: 'BATALKAN_PEMINJAMAN',
    nama_entitas: 'peminjaman',
    id_rekaman: loan.id_peminjaman,
    nilai_lama: { status_peminjaman: 'menunggu' },
    nilai_baru: { status_peminjaman: 'dibatalkan' }
  })

  return { ok: true }
}

export async function approveLoanTx(auth, loan) {
  const check = await verifyRoleAccess(auth, STAFF_ROLE_IDS)
  if (!check.ok) return check

  const { error } = await supabase
    .from('peminjaman')
    .update({
      status_peminjaman: 'disetujui',
      id_pemroses: check.user.id_pengguna,
      tgl_keputusan: new Date().toISOString()
    })
    .eq('id_peminjaman', loan.id_peminjaman)

  if (error) return { ok: false, message: error.message }

  if (loan.id_peminjam) {
    await createDbNotifications([
      {
        id_penerima: loan.id_peminjam,
        title: 'Peminjaman Disetujui Laboran',
        message: `Pengajuan ${loan.tool} telah disetujui. Silakan tunjukkan tiket QR di loket serah-terima.`,
        jenis_referensi: 'peminjaman',
        id_referensi: loan.id_peminjaman
      }
    ])
  }

  await writeActivityLog({
    id_pengguna: check.user.id_pengguna,
    aksi: 'SETUJUI_PEMINJAMAN',
    nama_entitas: 'peminjaman',
    id_rekaman: loan.id_peminjaman,
    nilai_lama: { status_peminjaman: 'menunggu' },
    nilai_baru: { status_peminjaman: 'disetujui' }
  })

  return { ok: true }
}

export async function rejectLoanTx(auth, loan, reasonText) {
  const check = await verifyRoleAccess(auth, STAFF_ROLE_IDS)
  if (!check.ok) return check

  const reason = sanitizeText(reasonText, 400, { multiline: true }) || 'Jadwal pemakaian bentrok dengan praktikum modul reguler.'
  const { error } = await supabase
    .from('peminjaman')
    .update({
      status_peminjaman: 'ditolak',
      alasan_penolakan: reason,
      id_pemroses: check.user.id_pengguna,
      tgl_keputusan: new Date().toISOString()
    })
    .eq('id_peminjaman', loan.id_peminjaman)

  if (error) return { ok: false, message: error.message }

  if (loan.barangIds?.length > 0) {
    await supabase.from('barang').update({ status_barang: 'tersedia' }).in('id_barang', loan.barangIds)
  }

  if (loan.id_peminjam) {
    await createDbNotifications([
      {
        id_penerima: loan.id_peminjam,
        title: 'Pengajuan Peminjaman Ditolak',
        message: `Pengajuan ${loan.tool} ditolak. Alasan: ${reason}`,
        jenis_referensi: 'peminjaman',
        id_referensi: loan.id_peminjaman
      }
    ])
  }

  await writeActivityLog({
    id_pengguna: check.user.id_pengguna,
    aksi: 'TOLAK_PEMINJAMAN',
    nama_entitas: 'peminjaman',
    id_rekaman: loan.id_peminjaman,
    nilai_lama: { status_peminjaman: 'menunggu' },
    nilai_baru: { status_peminjaman: 'ditolak', alasan_penolakan: reason }
  })

  return { ok: true }
}

export async function confirmHandoverQrTx(auth, loan) {
  const check = await verifyRoleAccess(auth, STAFF_ROLE_IDS)
  if (!check.ok) return check

  const nowIso = new Date().toISOString()
  const { error: stErr } = await supabase.from('serah_terima').insert({
    id_peminjaman: loan.id_peminjaman,
    id_laboran: check.user.id_pengguna,
    waktu_serah_terima: nowIso,
    catatan_serah_terima: 'Verifikasi QR fisik & kelengkapan aksesori di loket'
  })

  if (stErr && !String(stErr.message).includes('duplicate')) {
    return { ok: false, message: stErr.message }
  }

  await supabase
    .from('detail_peminjaman')
    .update({ kondisi_keluar: 'baik', waktu_scan_keluar: nowIso })
    .eq('id_peminjaman', loan.id_peminjaman)

  if (loan.barangIds?.length > 0) {
    await supabase.from('barang').update({ status_barang: 'dipinjam' }).in('id_barang', loan.barangIds)
  }

  await supabase
    .from('peminjaman')
    .update({
      status_peminjaman: 'dipinjam',
      id_pemroses: check.user.id_pengguna,
      tgl_keputusan: nowIso
    })
    .eq('id_peminjaman', loan.id_peminjaman)

  if (loan.id_peminjam) {
    await createDbNotifications([
      {
        id_penerima: loan.id_peminjam,
        title: 'Serah-Terima Alat Berhasil',
        message: `${loan.tool} telah diserahkan di loket. Tenggat pengembalian: ${loan.dueDate}.`,
        jenis_referensi: 'peminjaman',
        id_referensi: loan.id_peminjaman
      }
    ])
  }

  await writeActivityLog({
    id_pengguna: check.user.id_pengguna,
    aksi: 'SERAH_TERIMA',
    nama_entitas: 'serah_terima',
    id_rekaman: loan.id_peminjaman,
    nilai_baru: { status_peminjaman: 'dipinjam', barangIds: loan.barangIds }
  })

  return { ok: true }
}

export async function createManualLoanTx(auth, { who, nim, tool, qtyNum, dueDate, selectedBarangIds = [] }, { users, rawBarang, assets }) {
  const check = await verifyRoleAccess(auth, STAFF_ROLE_IDS)
  if (!check.ok) return check

  const cleanWho = sanitizeText(who, 120)
  const cleanNim = sanitizeIdentifier(nim, 32)
  const cleanTool = sanitizeText(tool, 120)
  const safeQty = clampInt(qtyNum, 1, 50)
  const todayStr = new Date().toISOString().split('T')[0]
  const defaultDue = isValidIsoDate(dueDate) ? dueDate : new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
  if (!cleanWho || !cleanNim) {
    return { ok: false, message: 'Nama peminjam dan NIM/NIP wajib diisi.' }
  }

  const matchedUser =
    (users || []).find((u) => u.nim_nip?.toLowerCase() === cleanNim.toLowerCase()) ||
    (users || []).find((u) => u.nama_lengkap?.toLowerCase().includes(cleanWho.toLowerCase())) ||
    (users || []).find((u) => Number(u.id_peran) === 1)

  if (!matchedUser?.id_pengguna) {
    return { ok: false, message: 'Data peminjam tidak ditemukan di tabel pengguna Supabase.' }
  }

  let chosenIds = [...selectedBarangIds]
  if (chosenIds.length < safeQty) {
    const selectedUnit = (rawBarang || []).find((b) => b.id_barang === chosenIds[0])
    const matchingAsset = (assets || []).find(
      (a) =>
        (selectedUnit && a.name === selectedUnit.nama_barang) ||
        a.name.toLowerCase().includes(cleanTool.toLowerCase()) ||
        a.code.toLowerCase() === cleanTool.toLowerCase()
    )
    const extra = (matchingAsset?.availableUnits || []).map((u) => u.id_barang).filter((id) => !chosenIds.includes(id))
    chosenIds = [...chosenIds, ...extra].slice(0, safeQty)
  }

  if (chosenIds.length < safeQty) {
    return { ok: false, message: 'Unit barang fisik yang tersedia tidak mencukupi jumlah unit yang diminta.' }
  }

  const { data: loanRow, error } = await supabase
    .from('peminjaman')
    .insert({
      id_peminjam: matchedUser.id_pengguna,
      id_pemroses: check.user.id_pengguna,
      tgl_pinjam: todayStr,
      tgl_rencana_kembali: defaultDue,
      keperluan: `Peminjaman Manual Loket (${cleanWho} / ${cleanNim})`,
      status_peminjaman: 'disetujui',
      tgl_keputusan: new Date().toISOString()
    })
    .select('id_peminjaman')
    .single()

  if (error) return { ok: false, message: error.message }

  await supabase.from('detail_peminjaman').insert(
    chosenIds.map((id_barang) => ({
      id_peminjaman: loanRow.id_peminjaman,
      id_barang,
      kondisi_keluar: 'baik'
    }))
  )
  await supabase.from('barang').update({ status_barang: 'dipesan' }).in('id_barang', chosenIds)

  await writeActivityLog({
    id_pengguna: check.user.id_pengguna,
    aksi: 'CATAT_PINJAM_MANUAL',
    nama_entitas: 'peminjaman',
    id_rekaman: loanRow.id_peminjaman,
    nilai_baru: { who, nim, barangIds: chosenIds }
  })

  return { ok: true }
}

export async function completeReturnTx(auth, { activeModal, days, lost, condNotes, kondisiMasuk, actualReturnDate }, settings = DEFAULT_SETTINGS) {
  const check = await verifyRoleAccess(auth, STAFF_ROLE_IDS)
  if (!check.ok) return check

  const fineLate = Number.isFinite(Number(settings?.fineLate)) ? Number(settings.fineLate) : 5000
  const fineLost = Number.isFinite(Number(settings?.fineLost)) ? Number(settings.fineLost) : 150000
  const todayIso = new Date().toISOString().split('T')[0]
  const returnDateIso = actualReturnDate && /^\d{4}-\d{2}-\d{2}$/.test(actualReturnDate) ? actualReturnDate : todayIso
  const computedDays = activeModal.dueDate
    ? countWorkingDaysLate(activeModal.dueDate, new Date(returnDateIso + 'T00:00:00'))
    : Math.max(0, Number(days) || 0)
  const effectiveDays = Number.isFinite(Number(days)) ? Math.max(0, Number(days)) : computedDays

  const resolvedCond = kondisiMasuk || (lost > 0 ? 'rusak_berat' : 'baik')
  const isSevereCond = resolvedCond === 'hilang' || resolvedCond === 'rusak_berat'
  const effectiveLost = isSevereCond ? Math.max(1, Number(lost) || 0) : Math.max(0, Number(lost) || 0)
  const totalFine = effectiveDays * fineLate + effectiveLost * fineLost

  const rawNote = String(condNotes || '').trim()
  const isStaleNote = /sedang dipinjam|menunggu scan qr|menunggu pemeriksaan fisik/i.test(rawNote)
  const defaultCondText =
    resolvedCond === 'hilang'
      ? `${effectiveLost || 1} unit dinyatakan hilang saat pengembalian`
      : resolvedCond === 'rusak_berat'
        ? `${effectiveLost || 1} unit mengalami kerusakan berat saat pengembalian`
        : resolvedCond === 'rusak_ringan'
          ? 'Terdapat kerusakan ringan / cacat kosmetik'
          : 'Kondisi fisik baik dan lengkap'
  const finalNotes = !rawNote || isStaleNote ? defaultCondText : rawNote

  const { data: retRow, error: retErr } = await supabase
    .from('pengembalian')
    .insert({
      id_peminjaman: activeModal.loanId,
      id_laboran: check.user.id_pengguna,
      tgl_kembali_aktual: returnDateIso,
      hari_terlambat: effectiveDays,
      catatan_pengembalian: finalNotes
    })
    .select('id_pengembalian')
    .single()

  if (retErr) return { ok: false, message: retErr.message, totalFine }

  const detailLoans = activeModal.detailLoans || []
  if (detailLoans.length > 0) {
    const severeUnitCond = resolvedCond === 'hilang' ? 'hilang' : 'rusak_berat'
    const healthyUnitCond = isSevereCond ? 'baik' : resolvedCond
    const detPayload = detailLoans.map((dp, idx) => ({
      id_pengembalian: retRow.id_pengembalian,
      id_detail_pinjam: dp.id_detail_pinjam,
      kondisi_masuk: idx < effectiveLost ? severeUnitCond : healthyUnitCond,
      catatan_kondisi: finalNotes
    }))
    await supabase.from('detail_pengembalian').insert(detPayload)

    for (let i = 0; i < detailLoans.length; i++) {
      const dp = detailLoans[i]
      const condForUnit = i < effectiveLost ? severeUnitCond : healthyUnitCond
      const nextStatus =
        condForUnit === 'hilang'
          ? 'tidak_tersedia'
          : condForUnit === 'rusak_berat'
            ? 'perbaikan'
            : 'tersedia'
      await supabase.from('barang').update({ kondisi_terakhir: condForUnit, status_barang: nextStatus }).eq('id_barang', dp.id_barang)
    }
  }

  await supabase.from('peminjaman').update({ status_peminjaman: 'selesai' }).eq('id_peminjaman', activeModal.loanId)

  if (activeModal.id_peminjam) {
    await createDbNotifications([
      {
        id_penerima: activeModal.id_peminjam,
        title: 'Pengembalian Alat Diverifikasi',
        message: `Pengembalian ${activeModal.tool} telah diverifikasi.${totalFine > 0 ? ` Denda: Rp ${totalFine.toLocaleString('id-ID')}.` : ''}`,
        jenis_referensi: 'pengembalian',
        id_referensi: retRow.id_pengembalian
      }
    ])
  }

  await writeActivityLog({
    id_pengguna: check.user.id_pengguna,
    aksi: 'CATAT_PENGEMBALIAN',
    nama_entitas: 'pengembalian',
    id_rekaman: retRow.id_pengembalian,
    nilai_baru: { id_peminjaman: activeModal.loanId, hari_terlambat: days, kondisi_masuk: resolvedCond }
  })

  return { ok: true, totalFine }
}

export async function createReportTx(auth, { toolCode, toolName, issueType, severity, description, idDetailKembali = null }, users = []) {
  const check = await verifyRoleAccess(auth, ALL_ROLE_IDS)
  if (!check.ok) return check

  const cleanCode = sanitizeCode(toolCode || '-', 32) || '-'
  const cleanToolName = sanitizeText(toolName || 'Peralatan Lab', 120)
  const cleanIssueType = sanitizeText(issueType || 'Kendala', 80)
  const cleanSeverity = sanitizeText(severity || 'Sedang', 30)
  const cleanDesc = sanitizeText(description, 600, { multiline: true })
  if (!cleanDesc) {
    return { ok: false, message: 'Kronologi kerusakan atau kendala wajib diisi.' }
  }

  const reporterId = check.user.id_pengguna
  const isLost = /hilang|kehilangan/i.test(cleanIssueType) || /hilang/i.test(cleanDesc)
  const jenisLaporan = isLost ? 'kehilangan' : 'kerusakan'
  const kronologi = `[Alat: ${cleanCode} | Nama: ${cleanToolName} | Urgensi: ${cleanSeverity}] [${cleanIssueType}] ${cleanDesc}`

  const { data: repRow, error } = await supabase
    .from('laporan_kerusakan_kehilangan')
    .insert({
      id_detail_kembali: idDetailKembali ? Number(idDetailKembali) : null,
      id_pelapor: reporterId,
      jenis_laporan: jenisLaporan,
      kronologi,
      status_laporan: 'diajukan'
    })
    .select('id_laporan')
    .single()

  if (error) return { ok: false, message: error.message }

  const laboranUser = (users || []).find((u) => Number(u.id_peran) === 2)
  const notifBatch = [
    {
      id_penerima: reporterId,
      title: `Laporan Kendala #LKP-${String(repRow.id_laporan).padStart(4, '0')} Terkirim`,
      message: `Laporan kendala untuk ${toolName} telah masuk ke sistem Laboran untuk ditindaklanjuti.`,
      jenis_referensi: 'laporan_kerusakan_kehilangan',
      id_referensi: repRow.id_laporan
    }
  ]
  if (laboranUser?.id_pengguna) {
    notifBatch.push({
      id_penerima: laboranUser.id_pengguna,
      title: `Laporan Kendala Baru #LKP-${String(repRow.id_laporan).padStart(4, '0')}`,
      message: `${check.user.nama_lengkap} melaporkan ${jenisLaporan} pada ${toolName} (${severity}).`,
      jenis_referensi: 'laporan_kerusakan_kehilangan',
      id_referensi: repRow.id_laporan
    })
  }
  await createDbNotifications(notifBatch)

  await writeActivityLog({
    id_pengguna: reporterId,
    aksi: 'BUAT_LAPORAN_KENDALA',
    nama_entitas: 'laporan_kerusakan_kehilangan',
    id_rekaman: repRow.id_laporan,
    nilai_baru: { jenis_laporan: jenisLaporan, id_detail_kembali: idDetailKembali || null }
  })

  return { ok: true, id: `#LKP-${String(repRow.id_laporan).padStart(4, '0')}` }
}

export async function updateReportProgressTx(auth, report, progressNote, users = []) {
  const check = await verifyRoleAccess(auth, STAFF_ROLE_IDS)
  if (!check.ok) return check

  const note = sanitizeText(progressNote, 300, { multiline: true }) || report.progress
  const { error } = await supabase
    .from('laporan_kerusakan_kehilangan')
    .update({ status_laporan: 'diverifikasi' })
    .eq('id_laporan', report.id_laporan)

  if (error) return { ok: false, message: error.message }

  const kalabUser = (users || []).find((u) => Number(u.id_peran) === 3)
  const idKepalaLab = Number(check.user.id_peran) === 3 ? check.user.id_pengguna : kalabUser?.id_pengguna || check.user.id_pengguna

  await supabase.from('keputusan_tindak_lanjut').upsert(
    {
      id_laporan: report.id_laporan,
      id_kepala_lab: idKepalaLab,
      jenis_keputusan: 'perbaikan',
      catatan_keputusan: note,
      tgl_keputusan: new Date().toISOString()
    },
    { onConflict: 'id_laporan' }
  )

  await writeActivityLog({
    id_pengguna: check.user.id_pengguna,
    aksi: 'UPDATE_PROGRES_LAPORAN',
    nama_entitas: 'laporan_kerusakan_kehilangan',
    id_rekaman: report.id_laporan,
    nilai_baru: { status_laporan: 'diverifikasi', catatan_keputusan: note }
  })

  return { ok: true }
}

export async function resolveReportTx(auth, report, jenisKeputusan = 'perbaikan', noteText = '', users = []) {
  const check = await verifyRoleAccess(auth, STAFF_ROLE_IDS)
  if (!check.ok) return check

  const catatan = sanitizeText(noteText, 300, { multiline: true }) || 'Selesai & Kondisi Aset Dipulihkan'
  const { error } = await supabase
    .from('laporan_kerusakan_kehilangan')
    .update({ status_laporan: 'selesai' })
    .eq('id_laporan', report.id_laporan)

  if (error) return { ok: false, message: error.message }

  const kalabUser = (users || []).find((u) => Number(u.id_peran) === 3)
  const idKepalaLab = Number(check.user.id_peran) === 3 ? check.user.id_pengguna : kalabUser?.id_pengguna || check.user.id_pengguna

  await supabase.from('keputusan_tindak_lanjut').upsert(
    {
      id_laporan: report.id_laporan,
      id_kepala_lab: idKepalaLab,
      jenis_keputusan: jenisKeputusan,
      catatan_keputusan: catatan,
      tgl_keputusan: new Date().toISOString()
    },
    { onConflict: 'id_laporan' }
  )

  if (report.id_pelapor) {
    await createDbNotifications([
      {
        id_penerima: report.id_pelapor,
        title: `Laporan ${report.id} Selesai Ditangani`,
        message: `${report.tool}: ${DECISION_LABEL[jenisKeputusan] || jenisKeputusan}.`,
        jenis_referensi: 'laporan_kerusakan_kehilangan',
        id_referensi: report.id_laporan
      }
    ])
  }

  await writeActivityLog({
    id_pengguna: check.user.id_pengguna,
    aksi: 'SELESAIKAN_LAPORAN',
    nama_entitas: 'keputusan_tindak_lanjut',
    id_rekaman: report.id_laporan,
    nilai_baru: { status_laporan: 'selesai', jenis_keputusan: jenisKeputusan }
  })

  return { ok: true }
}
