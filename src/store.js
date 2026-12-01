import { useState, useEffect, useCallback } from 'react'
import { supabase, isSupabaseConfigured } from './lib/supabase.js'

const KEY = 'labequip.v1'
const img = (c) => `/img/${c}.jpg`

export const seed = {
  auth: null, // null = belum login (tampilkan login page)
  student: {
    id_pengguna: 1,
    name: 'Agussalim',
    nim: 'H0724517',
    role: 'Mahasiswa',
    prodi: 'Pendidikan Teknologi Informasi',
    email: 'agussalim@student.unsulbar.ac.id',
    phone: '+62 821-4455-8890',
    avatar: 'AG'
  },
  categories: [
    { id_kategori: 1, nama_kategori: 'Alat Ukur' },
    { id_kategori: 2, nama_kategori: 'Mikrokontroler' },
    { id_kategori: 3, nama_kategori: 'Jaringan' },
    { id_kategori: 4, nama_kategori: 'Komputer & Proyektor' }
  ],
  locations: [
    { id_lokasi: 1, nama_lokasi: 'Lab PTI - Rak A' },
    { id_lokasi: 2, nama_lokasi: 'Lab PTI - Rak B' },
    { id_lokasi: 3, nama_lokasi: 'Lab PTI - Rak C' },
    { id_lokasi: 4, nama_lokasi: 'Lab PTI - Lemari AV' }
  ],
  roles: [
    { id_peran: 1, nama_peran: 'Peminjam/Mahasiswa' },
    { id_peran: 2, nama_peran: 'Laboran' },
    { id_peran: 3, nama_peran: 'Kepala Lab' },
    { id_peran: 4, nama_peran: 'Admin Sistem' }
  ],
  users: [
    { id_pengguna: 1, id_peran: 1, nama_lengkap: 'Agussalim', nim_nip: 'H0724517', email: 'mahasiswa@labequip.test', status_akun: 'aktif' },
    { id_pengguna: 2, id_peran: 2, nama_lengkap: 'Kelompok 2', nim_nip: 'laboran', email: 'laboran@labequip.test', status_akun: 'aktif' },
    { id_pengguna: 3, id_peran: 3, nama_lengkap: 'Kepala Lab (Akun Uji)', nim_nip: 'KALAB-UJI', email: 'kalab@labequip.test', status_akun: 'aktif' },
    { id_pengguna: 4, id_peran: 4, nama_lengkap: 'Admin Sistem (Akun Uji)', nim_nip: 'ADMIN-UJI', email: 'admin@labequip.test', status_akun: 'aktif' }
  ],
  rawBarang: [],
  returnDetails: [],
  activityLogs: [],
  assets: [
    {
      code: 'ELK-OSC-001',
      name: 'Oscilloscope TBS1000 Tektronix',
      cat: 'Alat Ukur',
      loc: 'Lab Instrumentasi • Rak A-01',
      stock: 12,
      cond: 'Baik',
      st: 'Tersedia',
      spec: 'Bandwidth 50 MHz, 2 Channel, 1 GS/s Real-time Sampling, 7 inch WVGA Color Display',
      accessories: ['2x Probe Pasif 10X', 'Kabel Daya AC Grounded', 'Kabel BNC to Alligator Clip', 'Buku Petunjuk Operasional'],
      rules: 'Wajib didampingi asisten saat pertama kali menyalakan. Dilarang melepas kabel ground secara paksa.'
    },
    {
      code: 'ELK-ESP-015',
      name: 'Kit IoT ESP32 & Sensor Pack',
      cat: 'Mikrokontroler',
      loc: 'Lab Elektronika • Lemari B-02',
      stock: 15,
      cond: 'Baik',
      st: 'Tersedia',
      spec: 'NodeMCU ESP-WROOM-32 30-Pin, OLED Display 0.96 inch, DHT22, Ultrasonic HC-SR04, MQ-2, Relay Module',
      accessories: ['Modul ESP32 DevKit v1', 'Breadboard 830 Titik', '40x Kabel Jumper Male-Female', 'Kabel Micro-USB Data'],
      rules: 'Dilarang menghubungkan pin GPIO 5V secara terbalik. Kembalikan sensor dalam kotak kompartemen aslinya.'
    },
    {
      code: 'INS-MUL-004',
      name: 'Multimeter Digital Fluke 87V',
      cat: 'Alat Ukur',
      loc: 'Lab Instrumentasi • Rak A-04',
      stock: 3,
      cond: 'Baik',
      st: 'Terbatas',
      spec: 'True-RMS Industrial Multimeter, 1000V AC/DC, 10A Current, Akurasi 0.05%, Backlight Layar Ganda',
      accessories: ['TL75 Hard Point Test Lead Set', 'AC175 Alligator Clips', 'Holster Pelindung Kuning Fluke', 'Probe Suhu 80BK-A'],
      rules: 'Pastikan skala selektor sesuai besaran ukur sebelum probe dihubungkan ke sumber tegangan tinggi.'
    },
    {
      code: 'JAR-RTR-008',
      name: 'Router MikroTik RB951Ui-2HnD',
      cat: 'Jaringan',
      loc: 'Lab Jaringan • Rak C-02',
      stock: 0,
      cond: 'Baik',
      st: 'Dipinjam',
      spec: 'CPU Atheros 600MHz, 128MB RAM, 5x Fast Ethernet, High Power 2.4GHz 1000mW Wireless AP, RouterOS L4',
      accessories: ['Adaptor Daya 24V 0.8A', 'Kabel UTP Cat5e 1.5m', 'Bracket Wallmount'],
      rules: 'Dilarang mengubah default login credentials laboratorium sebelum disetujui Dosen / Laboran Jaringan.'
    },
    {
      code: 'MUL-PRJ-002',
      name: 'Proyektor Epson EB-X500',
      cat: 'Komputer & Proyektor',
      loc: 'Ruang Alat Utama • Lemari D-01',
      stock: 5,
      cond: 'Baik',
      st: 'Tersedia',
      spec: '3600 Lumens, Resolusi XGA 1024x768, 3LCD Technology, Contrast Ratio 16.000:1, HDMI & VGA Input',
      accessories: ['Kabel HDMI 3 Meter', 'Kabel Power 3 Pin', 'Remote Control + Baterai', 'Tas Jinjing Epson'],
      rules: 'Biarkan kipas pendingin mati sepenuhnya sebelum mencabut kabel daya dari stopkontak.'
    },
    {
      code: 'ELK-FGN-003',
      name: 'Function Generator GW Instek',
      cat: 'Alat Ukur',
      loc: 'Lab Elektronika • Meja Uji 2',
      stock: 0,
      cond: 'Rusak Ringan',
      st: 'Perbaikan',
      spec: 'Rentang Frekuensi 0.1Hz ~ 3MHz (Sine, Triangle, Square), Duty Cycle Control, TTL/CMOS Output',
      accessories: ['Kabel Power', 'Kabel BNC to BNC Clip'],
      rules: 'Sedang dalam penanganan vendor servis. Tidak dapat dipinjam untuk sementara waktu.'
    }
  ].map((a) => ({ ...a, img: img(a.code) })),
  loans: [
    {
      id: 1,
      who: 'Agussalim',
      meta: 'NIM: H0724517 • Mahasiswa',
      tool: 'Kit IoT ESP32 & Sensor Pack',
      qty: 1,
      code: 'ELK-ESP-015',
      date: '27 Nov 2026 • 08:30 WIB',
      dueDate: '04 Des 2026',
      st: 'Menunggu',
      purpose: 'Praktikum Sistem Tertanam & Pemrograman IoT',
      note: 'Menunggu validasi jadwal dan asisten lab'
    },
    {
      id: 2,
      who: 'Dr. Ir. H. Rahmat, M.T.',
      meta: 'Dosen Pengampu',
      tool: 'Oscilloscope TBS1000 Tektronix',
      qty: 2,
      code: 'ELK-OSC-001',
      date: '26 Nov 2026 • 13:00 WIB',
      dueDate: '03 Des 2026',
      st: 'Siap Ambil',
      purpose: 'Demonstrasi Kuliah Sinyal & Sistem',
      note: 'Alat sudah disiapkan di meja verifikasi Lab'
    },
    {
      id: 3,
      returnId: '#RET-2026-044',
      who: 'Agussalim',
      meta: 'NIM: H0724517 • Mahasiswa',
      tool: 'Multimeter Digital Fluke 87V',
      qty: 1,
      code: 'INS-MUL-004',
      date: '13 Nov 2026 • 10:00 WIB',
      dueDate: '20 Nov 2026',
      st: 'Dipinjam',
      purpose: 'Tugas Mandiri Instrumentasi Elektronika',
      note: 'Peminjaman melewati batas waktu SOP • Menunggu pengembalian fisik di loket'
    },
    {
      id: 4,
      who: 'Muh Azhar',
      meta: 'NIM: H0724513 • Mahasiswa',
      tool: 'Function Generator GW Instek',
      qty: 1,
      code: 'ELK-FGN-003',
      date: '10 Nov 2026',
      dueDate: '17 Nov 2026',
      st: 'Ditolak',
      purpose: 'Pengujian Karakteristik Filter Analog',
      note: 'Alasan: Alat sedang dalam perbaikan dan kalibrasi'
    },
    {
      id: 5,
      who: 'Agussalim',
      meta: 'NIM: H0724517 • Mahasiswa',
      tool: 'Proyektor Epson EB-X500',
      qty: 1,
      code: 'MUL-PRJ-002',
      date: '27 Nov 2026 • 09:00 WIB',
      dueDate: '27 Nov 2026 (16:00 WIB)',
      st: 'Siap Ambil',
      purpose: 'Seminar Hasil Praktikum Terpadu Lab PTI',
      note: 'Telah disetujui Laboran • Silakan tunjukkan QR di loket'
    }
  ],
  returns: [
    {
      id: '#RET-2026-041',
      who: 'Nuraliza Zulkarnain',
      meta: 'NIM: H0724525 • Mahasiswa PTI',
      tool: 'Multimeter Digital Fluke 87V',
      code: 'INS-MUL-004',
      qty: '1 Unit • Rak A-04',
      due: 'Tenggat 20 Nov 2026',
      back: 'Kembali 20 Nov 2026',
      cond: 'Kondisi Baik (Lolos Scan QR)',
      st: 'Selesai',
      fine: 0
    },
    {
      id: '#RET-2026-042',
      who: 'Agussalim',
      meta: 'NIM: H0724517 • Mahasiswa',
      tool: 'Kit IoT ESP32 & Sensor Pack',
      code: 'ELK-ESP-015',
      qty: '1 Unit • Lab Elektronika',
      due: 'Tenggat 20 Nov 2026',
      back: 'Kembali 20 Nov 2026',
      cond: 'Kondisi Baik (Lolos Scan QR)',
      st: 'Selesai',
      fine: 0
    },
    {
      id: '#RET-2026-040',
      who: 'Agussalim',
      meta: 'NIM: H0724517 • Mahasiswa',
      tool: 'Oscilloscope TBS1000 Tektronix',
      code: 'ELK-OSC-001',
      qty: '1 Unit • Lab Instrumentasi',
      due: 'Tenggat 13 Nov 2026',
      back: 'Kembali 13 Nov 2026',
      cond: 'Lengkap dengan 2 probe dan kabel power',
      st: 'Selesai',
      fine: 0
    },
    {
      id: '#RET-2026-043',
      who: 'Dr. Ir. H. Rahmat, M.T.',
      meta: 'Dosen Pengampu',
      tool: 'Oscilloscope TBS1000 Tektronix',
      code: 'ELK-OSC-001',
      qty: '2 Unit • Lab Instrumentasi',
      due: 'Tenggat 27 Nov 2026 (Hari Ini)',
      back: 'Kembali Hari Ini • Serah-terima 16:00 WIB',
      cond: 'Menunggu Scan QR Pengembalian',
      st: 'Menunggu',
      fine: 0
    },
    {
      id: '#RET-2026-044',
      loanId: 3,
      who: 'Agussalim',
      meta: 'NIM: H0724517 • Mahasiswa',
      tool: 'Multimeter Digital Fluke 87V',
      code: 'INS-MUL-004',
      qty: '1 Unit • Rak A-04',
      due: 'Tenggat 20 Nov 2026',
      back: 'Sedang Dipinjam (Menunggu Loket)',
      cond: 'Sedang Dipinjam • Menunggu Scan QR di Loket',
      st: 'Terlambat',
      fine: 35000
    }
  ],
  reports: [
    {
      id: '#LKP-2026-012',
      who: 'Agussalim',
      meta: 'NIM: H0724517 • Mahasiswa',
      tool: 'Kit IoT ESP32 & Sensor Pack',
      code: 'ELK-ESP-015',
      issue: 'Sensor DHT22 retak/pecah soket saat pengembalian praktikum',
      severity: 'Sedang',
      date: '23 Nov 2026',
      decision: 'Ganti Rugi / Penggantian Komponen Serupa',
      st: 'Proses',
      progress: 'Proses Pengadaan Suku Cadang'
    },
    {
      id: '#LKP-2026-011',
      who: 'Kelompok 2',
      meta: 'Laboran • Lab Elektronika',
      tool: 'Function Generator GW Instek',
      code: 'ELK-FGN-003',
      issue: 'Komponen internal korsleting / mati daya',
      severity: 'Berat',
      date: '18 Nov 2026',
      decision: 'Servis Eksternal / Perbaikan Teknisi Ahli',
      st: 'Perbaikan',
      progress: 'Dalam Perbaikan di Vendor (Est. 5 Hari)'
    },
    {
      id: '#LKP-2026-009',
      who: 'Agussalim',
      meta: 'NIM: H0724517 • Mahasiswa',
      tool: 'Multimeter Digital Fluke 87V',
      code: 'INS-MUL-004',
      issue: 'Klip pengunci baterai bagian belakang longgar',
      severity: 'Ringan',
      date: '10 Nov 2026',
      decision: 'Perbaikan Internal & Bebas Sanksi',
      st: 'Selesai',
      progress: 'Selesai & Diperbaiki Teknisi Lab'
    }
  ],
  notifications: [
    {
      id: 1,
      target: 'mahasiswa',
      who: 'Agussalim',
      title: 'Peminjaman Disetujui Laboran',
      message: 'Pengajuan Proyektor Epson EB-X500 telah disetujui. Silakan tunjukkan tiket QR di loket serah-terima.',
      time: '27 Nov 2026 • 09:15 WIB',
      read: false,
      type: 'approved',
      link: 'm-peminjaman'
    },
    {
      id: 2,
      target: 'mahasiswa',
      who: 'Agussalim',
      title: 'Pengingat Tenggat Pengembalian',
      message: 'Multimeter Digital Fluke 87V jatuh tempo pada 20 Nov 2026. Mohon kembalikan tepat waktu untuk menghindari denda.',
      time: '19 Nov 2026 • 10:00 WIB',
      read: false,
      type: 'reminder',
      link: 'm-peminjaman'
    },
    {
      id: 3,
      target: 'mahasiswa',
      who: 'Agussalim',
      title: 'Pembaruan Laporan Kendala #LKP-2026-012',
      message: 'Laporan sensor DHT22 telah diverifikasi. Keputusan: Penggantian komponen serupa disetujui Kepala Lab.',
      time: '24 Nov 2026 • 14:30 WIB',
      read: true,
      type: 'report',
      link: 'm-riwayat'
    },
    {
      id: 101,
      target: 'laboran',
      who: 'Kelompok 2',
      title: 'Pengajuan Peminjaman Baru (#PINJAM-1)',
      message: 'Agussalim mengajukan peminjaman Kit IoT ESP32 & Sensor Pack (1 Unit) dan menunggu verifikasi Laboran.',
      time: '27 Nov 2026 • 08:30 WIB',
      read: false,
      type: 'reminder',
      link: 'peminjaman'
    },
    {
      id: 102,
      target: 'laboran',
      who: 'Kelompok 2',
      title: 'Menunggu Serah-Terima QR (#PINJAM-2 & #PINJAM-5)',
      message: '2 peminjaman telah disetujui dan siap diproses melalui loket serah-terima QR.',
      time: '27 Nov 2026 • 09:15 WIB',
      read: false,
      type: 'approved',
      link: 'peminjaman'
    },
    {
      id: 103,
      target: 'laboran',
      who: 'Kelompok 2',
      title: 'Pengembalian Terlambat (#RET-2026-044)',
      message: 'Multimeter Digital Fluke 87V oleh Agussalim melewati tenggat 20 Nov 2026 (estimasi denda Rp 35.000).',
      time: '27 Nov 2026 • 10:00 WIB',
      read: false,
      type: 'reminder',
      link: 'pengembalian'
    },
    {
      id: 104,
      target: 'laboran',
      who: 'Kelompok 2',
      title: 'Laporan Kendala Alat (#LKP-2026-012)',
      message: 'Agussalim melaporkan kerusakan soket sensor DHT22 pada Kit IoT ESP32 & Sensor Pack.',
      time: '23 Nov 2026 • 13:45 WIB',
      read: true,
      type: 'report',
      link: 'laporan'
    }
  ],
  settings: {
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
}

export function calculateStudentFine(s, studentOrName) {
  if (!s) return 0
  const name = typeof studentOrName === 'string' ? studentOrName : (studentOrName?.name || '')
  const nim = typeof studentOrName === 'object' ? studentOrName?.nim : ''
  const idPengguna = typeof studentOrName === 'object' ? studentOrName?.id_pengguna : null
  const myReturns = (s.returns || []).filter((r) =>
    (idPengguna && r.id_peminjam === idPengguna) ||
    (name && r.who?.toLowerCase().includes(name.toLowerCase())) ||
    (nim && r.meta?.includes(nim)) ||
    (name && r.who === name)
  )
  return myReturns.reduce((sum, r) => sum + (Number(r.fine) || 0), 0)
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
  return d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }) +
    ' • ' +
    d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) +
    ' WITA'
}

function findSeedMetadata(namaBarang) {
  const low = (namaBarang || '').toLowerCase()
  const match = seed.assets.find((a) => {
    const seedLow = a.name.toLowerCase()
    return seedLow.includes(low) || low.includes(seedLow.split(' ')[0])
  })
  return match || {
    accessories: ['Unit Utama', 'Kabel Daya / Kelengkapan Standar'],
    rules: 'Patuhi SOP keselamatan kerja dan pemeriksaan kelengkapan di loket Lab PTI Unsulbar.'
  }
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

    const meta = findSeedMetadata(primary.nama_barang)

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
      accessories: meta.accessories,
      rules: meta.rules,
      img: img(primary.kode_aset)
    }
  })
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

function loadLocalFallback() {
  try {
    const saved = localStorage.getItem(KEY)
    if (!saved) return seed
    const parsed = JSON.parse(saved)
    const baseReturns = (parsed.returns || seed.returns).map((r) => {
      if (r.id === '#RET-2026-040') return { ...r, due: 'Tenggat 13 Nov 2026', back: 'Kembali 13 Nov 2026' }
      if (r.id === '#RET-2026-041') return { ...r, due: 'Tenggat 20 Nov 2026', back: 'Kembali 20 Nov 2026' }
      if (r.id === '#RET-2026-042') return { ...r, st: 'Selesai', fine: 0, back: 'Kembali 20 Nov 2026', cond: 'Kondisi Baik (Lolos Scan QR)' }
      if (r.id === '#RET-2026-043') {
        return {
          ...r,
          due: 'Tenggat 27 Nov 2026 (Hari Ini)',
          back: 'Kembali Hari Ini • Serah-terima 16:00 WIB',
          cond: 'Menunggu Scan QR Pengembalian',
          st: 'Menunggu',
          fine: 0
        }
      }
      if (r.id === '#RET-2026-044' || r.loanId === 3) {
        return { ...r, due: 'Tenggat 20 Nov 2026', fine: 35000 }
      }
      return r
    })
    const hasRet44 = baseReturns.some((r) => r.id === '#RET-2026-044' || r.loanId === 3)
    const normalizedReturns = (hasRet44 ? baseReturns : [...baseReturns, seed.returns.find((r) => r.id === '#RET-2026-044')].filter(Boolean)).map((r) => {
      if (r.back?.startsWith('Kembali') && r.st === 'Terlambat') return { ...r, st: 'Selesai' }
      return r
    })
    const loans = (parsed.loans || seed.loans).map((l) => {
      if (l.id === 1 && (l.dueDate === '25 Nov 2026' || l.date?.includes('18 Nov'))) {
        return { ...l, date: '27 Nov 2026 • 08:30 WIB', dueDate: '04 Des 2026', note: 'Menunggu validasi jadwal dan asisten lab' }
      }
      if (l.id === 2 && l.dueDate === '24 Nov 2026') {
        return { ...l, date: '26 Nov 2026 • 13:00 WIB', dueDate: '03 Des 2026', note: 'Alat sudah disiapkan di meja verifikasi Lab' }
      }
      if (l.id === 3) {
        return {
          ...l,
          returnId: '#RET-2026-044',
          date: '13 Nov 2026 • 10:00 WIB',
          dueDate: '20 Nov 2026',
          note: 'Peminjaman melewati batas waktu SOP • Menunggu pengembalian fisik di loket'
        }
      }
      if (l.id === 5 && (l.date?.includes('28 Nov') || l.dueDate?.includes('28 Nov') || l.dueDate?.includes('17:00'))) {
        return {
          ...l,
          date: '27 Nov 2026 • 09:00 WIB',
          dueDate: '27 Nov 2026 (16:00 WIB)',
          note: 'Telah disetujui Laboran • Silakan tunjukkan QR di loket'
        }
      }
      return l
    })

    const returns = [...normalizedReturns]
    loans.filter((l) => l.st === 'Dipinjam').forEach((l) => {
      const existing = returns.find((r) => r.loanId === l.id)
      if (!existing) {
        const newRetId = `#RET-2026-${String(45 + returns.length).padStart(3, '0')}`
        l.returnId = newRetId
        returns.unshift({
          id: newRetId,
          loanId: l.id,
          who: l.who,
          meta: l.meta || 'Mahasiswa PTI',
          tool: l.tool,
          code: l.code || '-',
          qty: `${l.qty || 1} Unit`,
          due: `Tenggat ${l.dueDate || '7 Hari SOP'}`,
          back: 'Sedang Dipinjam (Menunggu Loket)',
          cond: 'Sedang Dipinjam • Menunggu Scan QR di Loket',
          st: 'Menunggu',
          fine: 0
        })
      } else if (!l.returnId) {
        l.returnId = existing.id
      }
    })
    const baseNotifs = parsed.notifications || seed.notifications
    const hasLaboranNotif = baseNotifs.some((n) => n.target === 'laboran')
    const notifications = hasLaboranNotif
      ? baseNotifs
      : [...seed.notifications.filter((n) => n.target === 'laboran'), ...baseNotifs]
    return {
      ...seed,
      ...parsed,
      returns,
      loans,
      student: seed.student,
      notifications
    }
  } catch {
    return seed
  }
}

function loadInitialState() {
  if (isSupabaseConfigured) {
    let savedAuth = null
    let savedSettings = seed.settings
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) || 'null')
      if (saved?.auth) savedAuth = saved.auth
      if (saved?.settings) savedSettings = { ...seed.settings, ...saved.settings }
    } catch {}
    return {
      auth: savedAuth,
      student: seed.student,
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
      settings: savedSettings
    }
  }
  return loadLocalFallback()
}

export function countWorkingDaysLate(dueDateStr, refDate = new Date()) {
  if (!dueDateStr) return 0
  const due = new Date(String(dueDateStr).slice(0, 10) + 'T00:00:00')
  if (Number.isNaN(due.getTime())) return 0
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

export function useStore() {
  const [toasts, setToasts] = useState([])
  const [dbMode, setDbMode] = useState(isSupabaseConfigured ? 'supabase' : 'local')
  const [dbReady, setDbReady] = useState(!isSupabaseConfigured)
  const [dbError, setDbError] = useState(null)

  const toast = useCallback((message, type = 'ok', title = '') => {
    const id = Date.now() + Math.random()
    setToasts((prev) => [...prev, { id, message, type, title }])
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id))
    }, 3500)
  }, [])

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id))
  }, [])

  const [s, set] = useState(loadInitialState)

  useEffect(() => {
    try {
      if (isSupabaseConfigured) {
        localStorage.setItem(KEY, JSON.stringify({ auth: s.auth, settings: s.settings }))
      } else {
        localStorage.setItem(KEY, JSON.stringify(s))
      }
    } catch {}
  }, [s])

  const writeActivityLog = useCallback(async ({ id_pengguna, aksi, nama_entitas, id_rekaman = null, nilai_lama = null, nilai_baru = null }) => {
    const entry = {
      id_pengguna: id_pengguna || 2,
      aksi,
      nama_entitas,
      id_rekaman,
      nilai_lama,
      nilai_baru
    }
    if (!isSupabaseConfigured || !supabase) {
      set((prev) => ({
        ...prev,
        activityLogs: [{ id_log: Date.now(), waktu_aktivitas: new Date().toISOString(), ...entry }, ...(prev.activityLogs || [])].slice(0, 50)
      }))
      return
    }
    try {
      await supabase.from('log_aktivitas').insert(entry)
    } catch (err) {
      console.warn('[Supabase] log_aktivitas insert warning:', err?.message || err)
    }
  }, [])

  const createDbNotifications = useCallback(async (items = []) => {
    if (!items.length) return
    if (!isSupabaseConfigured || !supabase) {
      set((prev) => ({
        ...prev,
        notifications: [
          ...items.map((n) => ({
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            time: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) + ' WIB',
            read: false,
            ...n
          })),
          ...(prev.notifications || [])
        ]
      }))
      return
    }
    try {
      const payload = items.map((n) => {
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
      await supabase.from('notifikasi').insert(payload)
    } catch (err) {
      console.warn('[Supabase] notifikasi insert warning:', err?.message || err)
    }
  }, [])

  const refresh = useCallback(async () => {
    if (!isSupabaseConfigured || !supabase) {
      setDbMode('local')
      setDbReady(true)
      return { ok: true, mode: 'local' }
    }

    try {
      const results = await Promise.allSettled([
        supabase.from('peran').select('*').order('id_peran'),
        supabase.from('kategori_barang').select('*').order('id_kategori'),
        supabase.from('lokasi').select('*').order('id_lokasi'),
        supabase.from('pengguna').select('id_pengguna,id_peran,nama_lengkap,nim_nip,email,no_whatsapp,status_akun').order('id_pengguna'),
        supabase.from('barang').select('*').order('id_barang'),
        supabase.from('peminjaman').select('*').order('id_peminjaman', { ascending: false }),
        supabase.from('detail_peminjaman').select('*').order('id_detail_pinjam'),
        supabase.from('serah_terima').select('*').order('id_serah_terima', { ascending: false }),
        supabase.from('pengembalian').select('*').order('id_pengembalian', { ascending: false }),
        supabase.from('detail_pengembalian').select('*').order('id_detail_kembali'),
        supabase.from('laporan_kerusakan_kehilangan').select('*').order('id_laporan', { ascending: false }),
        supabase.from('keputusan_tindak_lanjut').select('*').order('id_keputusan', { ascending: false }),
        supabase.from('notifikasi').select('*').order('id_notifikasi', { ascending: false }).limit(50),
        supabase.from('log_aktivitas').select('*').order('waktu_aktivitas', { ascending: false }).limit(50)
      ])

      const unwrap = (res, fallbackVal = []) => {
        if (res.status === 'fulfilled' && !res.value.error) {
          return { data: res.value.data || [], error: null }
        }
        const errMsg = res.status === 'fulfilled' ? res.value.error?.message : res.reason?.message
        return { data: fallbackVal, error: errMsg || 'Query failed' }
      }

      const peranRes = unwrap(results[0], [])
      const katRes = unwrap(results[1], [])
      const lokRes = unwrap(results[2], [])
      const userRes = unwrap(results[3], [])
      const barangRes = unwrap(results[4], null)
      const pinjamRes = unwrap(results[5], null)
      const detPinjamRes = unwrap(results[6], [])
      const serahRes = unwrap(results[7], [])
      const kembaliRes = unwrap(results[8], null)
      const detKembaliRes = unwrap(results[9], [])
      const lapRes = unwrap(results[10], null)
      const kepRes = unwrap(results[11], [])
      const notifRes = unwrap(results[12], null)
      const logRes = unwrap(results[13], [])

      const errors = [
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

      if (errors.length > 0) {
        console.warn('[Supabase] Sebagian tabel tidak dapat diakses (cek GRANT/RLS):', errors)
        setDbError(errors[0])
      } else {
        setDbError(null)
      }

      const roles = peranRes.data
      const categories = katRes.data
      const locations = lokRes.data
      const users = userRes.data

      const roleById = Object.fromEntries(roles.map((r) => [r.id_peran, r]))
      const userById = Object.fromEntries(users.map((u) => [u.id_pengguna, u]))

      const rawBarang = barangRes.data
      const barangById = Object.fromEntries((rawBarang || []).map((b) => [b.id_barang, b]))
      const assets = rawBarang ? groupBarangToAssets(rawBarang, categories, locations) : null

      const detPinjamRows = detPinjamRes.data
      const detPinjamById = Object.fromEntries(detPinjamRows.map((d) => [d.id_detail_pinjam, d]))
      const serahRows = serahRes.data
      const kembaliRows = kembaliRes.data
      const detKembaliRows = detKembaliRes.data
      const detKembaliById = Object.fromEntries(detKembaliRows.map((d) => [d.id_detail_kembali, d]))

      set((prev) => {
        const fineLate = Number(prev.settings?.fineLate) || 5000
        const fineLost = Number(prev.settings?.fineLost) || 150000

        let loans = prev.loans
        let returns = prev.returns
        let reports = prev.reports
        let notifications = prev.notifications

        if (pinjamRes.data !== null) {
          const kembaliByPinjam = Object.fromEntries((kembaliRows || []).map((k) => [k.id_peminjaman, k]))
          const serahByPinjam = Object.fromEntries(serahRows.map((st) => [st.id_peminjaman, st]))

          const statusMap = {
            menunggu: 'Menunggu',
            disetujui: 'Siap Ambil',
            dipinjam: 'Dipinjam',
            selesai: 'Kembali',
            ditolak: 'Ditolak'
          }

          loans = pinjamRes.data
            .filter((p) => p.status_peminjaman !== 'dibatalkan')
            .map((p) => {
              const peminjam = userById[p.id_peminjam]
              const details = detPinjamRows.filter((d) => d.id_peminjaman === p.id_peminjaman)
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
                  ? `${peminjam.id_peran === 1 ? `NIM: ${peminjam.nim_nip} • Mahasiswa` : `${peminjam.nim_nip} • ${roleById[peminjam.id_peran]?.nama_peran || 'Civitas PTI'}`}`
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
          const completedReturns = (kembaliRows || []).map((ret) => {
            const loan = peminjamanById[ret.id_peminjaman]
            const peminjam = userById[loan?.id_peminjam]
            const detRets = detKembaliRows.filter((dr) => dr.id_pengembalian === ret.id_pengembalian)
            const detLoans = detPinjamRows.filter((dp) => dp.id_peminjaman === ret.id_peminjaman)
            const units = detLoans.map((dp) => barangById[dp.id_barang]).filter(Boolean)
            const lostCount = detRets.filter((dr) => dr.kondisi_masuk === 'hilang' || dr.kondisi_masuk === 'rusak_berat').length
            const fine = (Number(ret.hari_terlambat) || 0) * fineLate + lostCount * fineLost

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
              due: `Tenggat ${loan?.tgl_rencana_kembali || '-'}`,
              back: `Kembali ${formatDateId(ret.tgl_kembali_aktual)} (Diverifikasi)`,
              cond: detRets[0]?.catatan_kondisi || ret.catatan_pengembalian || COND_LABEL[detRets[0]?.kondisi_masuk] || 'Kondisi Baik',
              st: 'Selesai',
              fine
            }
          })

          const pendingReturns = pinjamRes.data
            .filter((p) => p.status_peminjaman === 'dipinjam' && !kembaliByPinjam[p.id_peminjaman])
            .map((p) => {
              const peminjam = userById[p.id_peminjam]
              const detLoans = detPinjamRows.filter((dp) => dp.id_peminjaman === p.id_peminjaman)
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
                due: `Tenggat ${p.tgl_rencana_kembali || '-'}`,
                back: 'Sedang Dipinjam (Menunggu Loket)',
                cond: 'Sedang Dipinjam • Menunggu Scan QR di Loket',
                st: daysLate > 0 ? 'Terlambat' : 'Menunggu',
                fine: daysLate * fineLate
              }
            })

          returns = [...pendingReturns, ...completedReturns]
        }

        if (lapRes.data !== null) {
          const kepByLap = Object.fromEntries(kepRes.data.map((k) => [k.id_laporan, k]))
          reports = lapRes.data.map((rep) => {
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
        }

        if (notifRes.data !== null) {
          notifications = notifRes.data.map((n) => {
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
              who: penerima?.nama_lengkap || (target === 'mahasiswa' ? 'Mahasiswa' : 'Kelompok 2'),
              title: n.jenis_notifikasi,
              message: n.isi_pesan,
              time: formatDateTimeId(n.waktu_kirim),
              read: n.status_kirim === 'terkirim',
              type,
              link
            }
          })
        }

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
          ...prev,
          roles,
          categories,
          locations,
          users,
          rawBarang: rawBarang || prev.rawBarang,
          assets: assets || prev.assets,
          loans,
          returns,
          returnDetails,
          reports,
          notifications,
          activityLogs: logRes.data || prev.activityLogs
        }
      })

      setDbMode('supabase')
      setDbReady(true)
      return { ok: true, mode: 'supabase', partialErrors: errors }
    } catch (err) {
      console.warn('[Supabase] Gagal memuat data, menggunakan fallback lokal:', err?.message || err)
      setDbError(err?.message || 'Koneksi Supabase gagal')
      setDbMode('local')
      setDbReady(true)
      return { ok: false, error: err?.message }
    }
  }, [])

  useEffect(() => {
    refresh()
  }, [refresh])

  const up = useCallback((k, fn) => {
    set((p) => ({ ...p, [k]: typeof fn === 'function' ? fn(p[k]) : fn }))
  }, [])

  const login = useCallback((authData) => {
    set((p) => ({ ...p, auth: authData }))
  }, [])

  const logout = useCallback(() => {
    set((p) => ({ ...p, auth: null }))
  }, [])

  const authenticate = useCallback(
    async (identifier, password) => {
      const idTrim = identifier.trim()
      const low = idTrim.toLowerCase()

      const demoCreds = {
        mahasiswa: { identifiers: ['h0724517', 'agussalim@student.unsulbar.ac.id', 'mahasiswa@labequip.test'], password: '123' },
        laboran: {
          identifiers: [
            'laboran',
            'laboran.pti@unsulbar.ac.id',
            'lab-pti-01',
            'laboran@labequip.test',
            'kalab-uji',
            'kalab@labequip.test',
            'admin-uji',
            'admin@labequip.test'
          ],
          password: '123'
        }
      }

      if (isSupabaseConfigured && supabase) {
        try {
          const aliasNim =
            low === 'agussalim@student.unsulbar.ac.id'
              ? 'H0724517'
              : low === 'laboran.pti@unsulbar.ac.id' || low === 'lab-pti-01'
              ? 'laboran'
              : idTrim

          const { data: rows, error } = await supabase
            .from('pengguna')
            .select('id_pengguna,id_peran,nama_lengkap,nim_nip,email,kata_sandi_hash,status_akun')
            .or(`nim_nip.ilike.${aliasNim},email.ilike.${low}`)
            .limit(1)

          if (!error && rows && rows.length > 0) {
            const u = rows[0]
            if (u.status_akun !== 'aktif') {
              return { ok: false, message: 'Akun Anda berstatus nonaktif atau menunggu verifikasi.' }
            }
            const isDemoPassOk =
              (u.id_peran === 1 && demoCreds.mahasiswa.identifiers.includes(low) && password === demoCreds.mahasiswa.password) ||
              (u.id_peran !== 1 && demoCreds.laboran.identifiers.includes(low) && password === demoCreds.laboran.password)
            const isPlainOk = u.kata_sandi_hash === password

            if (!isDemoPassOk && !isPlainOk) {
              return { ok: false, message: 'NIM / Email atau Kata Sandi tidak sesuai. Periksa kembali akun Anda.' }
            }

            const role = u.id_peran === 1 ? 'mahasiswa' : 'laboran'
            const authObj = {
              role,
              id_pengguna: u.id_pengguna,
              id_peran: u.id_peran,
              name: u.nama_lengkap,
              nim: u.nim_nip,
              nip: u.nim_nip,
              email: u.email,
              prodi: 'Pendidikan Teknologi Informasi',
              identifier: idTrim,
              loggedAt: new Date().toISOString()
            }
            login(authObj)
            await writeActivityLog({
              id_pengguna: u.id_pengguna,
              aksi: 'LOGIN',
              nama_entitas: 'pengguna',
              id_rekaman: u.id_pengguna,
              nilai_baru: { nim_nip: u.nim_nip, role }
            })
            await refresh()
            return { ok: true, role, auth: authObj }
          }
        } catch (err) {
          console.warn('[Supabase] Fallback autentikasi lokal:', err?.message || err)
        }
      }

      // Fallback demo credentials
      let role = null
      if (demoCreds.mahasiswa.identifiers.includes(low) && password === demoCreds.mahasiswa.password) role = 'mahasiswa'
      else if (demoCreds.laboran.identifiers.includes(low) && password === demoCreds.laboran.password) role = 'laboran'

      if (!role) {
        return { ok: false, message: 'NIM / Email atau Kata Sandi tidak sesuai. Periksa kembali akun Anda.' }
      }

      const student = s.student || { id_pengguna: 1, name: 'Agussalim', nim: 'H0724517' }
      const authObj =
        role === 'mahasiswa'
          ? {
              role: 'mahasiswa',
              id_pengguna: student.id_pengguna || 1,
              id_peran: 1,
              name: student.name,
              nim: student.nim,
              prodi: student.prodi || 'Pendidikan Teknologi Informasi',
              identifier: idTrim,
              loggedAt: new Date().toISOString()
            }
          : {
              role: 'laboran',
              id_pengguna: 2,
              id_peran: 2,
              name: 'Kelompok 2',
              nip: 'LAB-PTI-01',
              identifier: idTrim,
              loggedAt: new Date().toISOString()
            }

      login(authObj)
      return { ok: true, role, auth: authObj }
    },
    [login, refresh, s.student, writeActivityLog]
  )

  const addNotification = useCallback(
    async (notif) => {
      const targetUser = (s.users || []).find((u) => (notif.target === 'mahasiswa' ? u.id_peran === 1 : u.id_peran === 2))
      await createDbNotifications([
        {
          ...notif,
          id_penerima: notif.id_penerima || targetUser?.id_pengguna || (notif.target === 'mahasiswa' ? 1 : 2)
        }
      ])
      if (isSupabaseConfigured && supabase) {
        await refresh()
      }
    },
    [createDbNotifications, refresh, s.users]
  )

  const markNotificationRead = useCallback(
    async (id) => {
      set((p) => ({
        ...p,
        notifications: (p.notifications || []).map((n) => (n.id === id ? { ...n, read: true } : n))
      }))
      if (isSupabaseConfigured && supabase && typeof id === 'number') {
        await supabase.from('notifikasi').update({ status_kirim: 'terkirim', waktu_kirim: new Date().toISOString() }).eq('id_notifikasi', id)
      }
    },
    []
  )

  const markAllNotificationsRead = useCallback(
    async (target) => {
      const idsToUpdate = (s.notifications || [])
        .filter((n) => (!target || n.target === target) && !n.read && typeof n.id === 'number')
        .map((n) => n.id)
      set((p) => ({
        ...p,
        notifications: (p.notifications || []).map((n) => (!target || n.target === target ? { ...n, read: true } : n))
      }))
      if (isSupabaseConfigured && supabase && idsToUpdate.length > 0) {
        await supabase
          .from('notifikasi')
          .update({ status_kirim: 'terkirim', waktu_kirim: new Date().toISOString() })
          .in('id_notifikasi', idsToUpdate)
      }
    },
    [s.notifications]
  )

  // === TRANSAKSI KATALOG: TAMBAH UNIT BARANG ===
  const createAssetGroup = useCallback(
    async ({ name, code, loc, cat, stock, spec }) => {
      const stockNum = Math.max(0, parseInt(stock, 10) || 0)
      const baseCode = code.trim().toUpperCase()
      const userId = s.auth?.id_pengguna || 2

      if (isSupabaseConfigured && supabase) {
        const catObj = (s.categories || []).find((c) => c.nama_kategori.toLowerCase() === cat.toLowerCase()) || s.categories?.[0]
        const locObj =
          (s.locations || []).find((l) => l.nama_lokasi.toLowerCase().includes(loc.trim().toLowerCase())) ||
          (s.locations || []).find((l) => loc.trim().toLowerCase().includes(l.nama_lokasi.toLowerCase())) ||
          s.locations?.[0]

        const countToInsert = Math.max(1, stockNum)
        const rows = Array.from({ length: countToInsert }, (_, idx) => {
          const suffix = countToInsert === 1 ? baseCode : `${baseCode}-${String(idx + 1).padStart(2, '0')}`
          return {
            id_kategori: catObj?.id_kategori || 1,
            id_lokasi: locObj?.id_lokasi || 1,
            kode_aset: suffix,
            nama_barang: name.trim(),
            merek_spesifikasi: spec.trim() || 'Spesifikasi standar laboratorium.',
            kondisi_terakhir: 'baik',
            status_barang: stockNum === 0 ? 'tidak_tersedia' : 'tersedia',
            status_aktif: true
          }
        })

        const { data: inserted, error } = await supabase.from('barang').insert(rows).select()
        if (error) {
          toast(`Gagal menyimpan aset ke Supabase: ${error.message}`, 'bad', 'Gagal Simpan')
          return { ok: false, error }
        }

        await writeActivityLog({
          id_pengguna: userId,
          aksi: 'TAMBAH_BARANG',
          nama_entitas: 'barang',
          id_rekaman: inserted?.[0]?.id_barang || null,
          nilai_baru: { kode_aset: baseCode, nama_barang: name.trim(), jumlah_unit: countToInsert }
        })
        await refresh()
        return { ok: true }
      }

      const newAsset = {
        code: baseCode,
        name: name.trim(),
        cat,
        loc: loc.trim(),
        stock: stockNum,
        cond: 'Baik',
        st: stockNum > 3 ? 'Tersedia' : stockNum > 0 ? 'Terbatas' : 'Dipinjam',
        spec: spec.trim() || 'Spesifikasi standar laboratorium.',
        accessories: ['Kabel Power Standard', 'Buku Petunjuk'],
        rules: 'Patuhi SOP keselamatan kerja laboratorium.',
        img: img(baseCode)
      }
      up('assets', (a) => [newAsset, ...(a || [])])
      return { ok: true }
    },
    [refresh, s.auth?.id_pengguna, s.categories, s.locations, toast, up, writeActivityLog]
  )

  // === TRANSAKSI PEMINJAMAN: AJUKAN OLEH MAHASISWA ===
  const submitLoan = useCallback(
    async ({ activeAsset, selectedBarangIds = [], startDate, endDate, qtyNum, fullPurpose, notes, student }) => {
      const idPeminjam = s.auth?.id_pengguna || student?.id_pengguna || 1
      const laboranUser = (s.users || []).find((u) => u.id_peran === 2)
      const idLaboran = laboranUser?.id_pengguna || 2

      if (isSupabaseConfigured && supabase) {
        const availableUnits = activeAsset.availableUnits || []
        const chosenIds =
          selectedBarangIds.length === qtyNum
            ? selectedBarangIds
            : availableUnits.slice(0, qtyNum).map((u) => u.id_barang)

        if (chosenIds.length < qtyNum) {
          toast('Unit fisik yang tersedia di database tidak mencukupi jumlah permintaan.', 'bad', 'Stok Tidak Cukup')
          return { ok: false }
        }

        const { data: loanRow, error: loanErr } = await supabase
          .from('peminjaman')
          .insert({
            id_peminjam: idPeminjam,
            tgl_pinjam: startDate,
            tgl_rencana_kembali: endDate,
            keperluan: notes ? `${fullPurpose} • Catatan: ${notes}` : fullPurpose,
            status_peminjaman: 'menunggu'
          })
          .select()
          .single()

        if (loanErr) {
          toast(`Gagal mengirim pengajuan ke Supabase: ${loanErr.message}`, 'bad', 'Gagal Mengajukan')
          return { ok: false, error: loanErr }
        }

        const detailPayload = chosenIds.map((id_barang) => {
          const unit = availableUnits.find((u) => u.id_barang === id_barang)
          return {
            id_peminjaman: loanRow.id_peminjaman,
            id_barang,
            kondisi_keluar: unit?.kondisi_terakhir === 'rusak_ringan' ? 'rusak_ringan' : 'baik'
          }
        })

        const { error: detErr } = await supabase.from('detail_peminjaman').insert(detailPayload)
        if (detErr) {
          toast(`Gagal menyimpan detail unit barang: ${detErr.message}`, 'bad', 'Gagal Detail')
          return { ok: false, error: detErr }
        }

        await supabase.from('barang').update({ status_barang: 'dipesan' }).in('id_barang', chosenIds)

        await createDbNotifications([
          {
            id_penerima: idPeminjam,
            title: 'Pengajuan Peminjaman Terkirim',
            message: `Pengajuan peminjaman untuk ${activeAsset.name} (${qtyNum} Unit) telah tercatat dan menunggu verifikasi Laboran.`,
            jenis_referensi: 'peminjaman',
            id_referensi: loanRow.id_peminjaman
          },
          {
            id_penerima: idLaboran,
            title: `Pengajuan Peminjaman Baru (#PINJAM-${loanRow.id_peminjaman})`,
            message: `${student.name} mengajukan peminjaman ${activeAsset.name} (${qtyNum} Unit) untuk diverifikasi.`,
            jenis_referensi: 'peminjaman',
            id_referensi: loanRow.id_peminjaman
          }
        ])

        await writeActivityLog({
          id_pengguna: idPeminjam,
          aksi: 'AJUKAN_PEMINJAMAN',
          nama_entitas: 'peminjaman',
          id_rekaman: loanRow.id_peminjaman,
          nilai_baru: { id_barang: chosenIds, tgl_pinjam: startDate, tgl_rencana_kembali: endDate }
        })

        await refresh()
        return { ok: true, id_peminjaman: loanRow.id_peminjaman }
      }

      // Fallback local
      const newLoanId = Date.now()
      const newLoan = {
        id: newLoanId,
        who: student.name,
        meta: `NIM: ${student.nim} • Mahasiswa`,
        tool: activeAsset.name,
        qty: qtyNum,
        code: activeAsset.code,
        date: `${startDate} • 08:30 WIB`,
        dueDate: endDate,
        st: 'Menunggu',
        purpose: fullPurpose,
        note: notes || 'Menunggu verifikasi laboran untuk jadwal serah-terima fisik'
      }
      up('loans', (curr) => [newLoan, ...(curr || [])])
      up('assets', (allAssets) =>
        (allAssets || []).map((item) => {
          if (item.code === activeAsset.code) {
            const newStock = Math.max(0, item.stock - qtyNum)
            return {
              ...item,
              stock: newStock,
              st: newStock === 0 ? 'Dipinjam' : newStock <= 3 ? 'Terbatas' : 'Tersedia'
            }
          }
          return item
        })
      )
      await createDbNotifications([
        {
          target: 'mahasiswa',
          who: student.name,
          title: 'Pengajuan Peminjaman Terkirim',
          message: `Pengajuan peminjaman untuk ${activeAsset.name} (${qtyNum} Unit) telah tercatat dan sedang menunggu verifikasi Laboran.`,
          type: 'approved',
          link: 'm-peminjaman'
        },
        {
          target: 'laboran',
          who: 'Kelompok 2',
          title: 'Pengajuan Peminjaman Baru',
          message: `${student.name} mengajukan peminjaman ${activeAsset.name} (${qtyNum} Unit) untuk diverifikasi.`,
          type: 'reminder',
          link: 'peminjaman'
        }
      ])
      return { ok: true, id_peminjaman: newLoanId }
    },
    [createDbNotifications, refresh, s.auth?.id_pengguna, s.users, toast, up, writeActivityLog]
  )

  const cancelLoan = useCallback(
    async (loan, student) => {
      const userId = s.auth?.id_pengguna || student?.id_pengguna || 1
      if (isSupabaseConfigured && supabase && loan.id_peminjaman) {
        const { error } = await supabase
          .from('peminjaman')
          .update({ status_peminjaman: 'dibatalkan' })
          .eq('id_peminjaman', loan.id_peminjaman)

        if (error) {
          toast(`Gagal membatalkan pengajuan: ${error.message}`, 'bad', 'Gagal Batal')
          return { ok: false, error }
        }

        if (loan.barangIds?.length > 0) {
          await supabase.from('barang').update({ status_barang: 'tersedia' }).in('id_barang', loan.barangIds)
        }

        await createDbNotifications([
          {
            id_penerima: userId,
            title: 'Pengajuan Dibatalkan',
            message: `Pengajuan peminjaman ${loan.tool} telah berhasil dibatalkan oleh Anda.`,
            jenis_referensi: 'peminjaman',
            id_referensi: loan.id_peminjaman
          }
        ])

        await writeActivityLog({
          id_pengguna: userId,
          aksi: 'BATALKAN_PEMINJAMAN',
          nama_entitas: 'peminjaman',
          id_rekaman: loan.id_peminjaman,
          nilai_lama: { status_peminjaman: 'menunggu' },
          nilai_baru: { status_peminjaman: 'dibatalkan' }
        })

        await refresh()
        return { ok: true }
      }

      up('loans', (all) => (all || []).filter((item) => item.id !== loan.id))
      up('assets', (all) =>
        (all || []).map((item) => {
          if (item.code === loan.code) {
            const restored = item.stock + (loan.qty || 1)
            return { ...item, stock: restored, st: restored > 3 ? 'Tersedia' : restored > 0 ? 'Terbatas' : 'Dipinjam' }
          }
          return item
        })
      )
      await createDbNotifications([
        {
          target: 'mahasiswa',
          who: student?.name || 'Mahasiswa',
          title: 'Pengajuan Dibatalkan',
          message: `Pengajuan peminjaman ${loan.tool} telah berhasil dibatalkan oleh Anda.`,
          type: 'reminder',
          link: 'm-peminjaman'
        }
      ])
      return { ok: true }
    },
    [createDbNotifications, refresh, s.auth?.id_pengguna, toast, up, writeActivityLog]
  )

  const approveLoan = useCallback(
    async (loan) => {
      const laboranId = s.auth?.id_pengguna || 2
      if (isSupabaseConfigured && supabase && loan.id_peminjaman) {
        const { error } = await supabase
          .from('peminjaman')
          .update({
            status_peminjaman: 'disetujui',
            id_pemroses: laboranId,
            tgl_keputusan: new Date().toISOString()
          })
          .eq('id_peminjaman', loan.id_peminjaman)

        if (error) {
          toast(`Gagal menyetujui pengajuan: ${error.message}`, 'bad', 'Gagal')
          return { ok: false, error }
        }

        await createDbNotifications([
          {
            id_penerima: loan.id_peminjam || 1,
            title: 'Peminjaman Disetujui Laboran',
            message: `Pengajuan ${loan.tool} telah disetujui. Silakan tunjukkan tiket QR di loket serah-terima.`,
            jenis_referensi: 'peminjaman',
            id_referensi: loan.id_peminjaman
          }
        ])

        await writeActivityLog({
          id_pengguna: laboranId,
          aksi: 'SETUJUI_PEMINJAMAN',
          nama_entitas: 'peminjaman',
          id_rekaman: loan.id_peminjaman,
          nilai_lama: { status_peminjaman: 'menunggu' },
          nilai_baru: { status_peminjaman: 'disetujui' }
        })

        await refresh()
        return { ok: true }
      }

      up('loans', (a) => (a || []).map((l) => (l.id === loan.id ? { ...l, st: 'Siap Ambil', note: 'Disetujui Laboran • Siap diambil di loket' } : l)))
      return { ok: true }
    },
    [createDbNotifications, refresh, s.auth?.id_pengguna, toast, up, writeActivityLog]
  )

  const rejectLoan = useCallback(
    async (loan, reasonText) => {
      const laboranId = s.auth?.id_pengguna || 2
      const reason = reasonText.trim() || 'Jadwal pemakaian bentrok dengan praktikum modul reguler.'

      if (isSupabaseConfigured && supabase && loan.id_peminjaman) {
        const { error } = await supabase
          .from('peminjaman')
          .update({
            status_peminjaman: 'ditolak',
            alasan_penolakan: reason,
            id_pemroses: laboranId,
            tgl_keputusan: new Date().toISOString()
          })
          .eq('id_peminjaman', loan.id_peminjaman)

        if (error) {
          toast(`Gagal menolak pengajuan: ${error.message}`, 'bad', 'Gagal')
          return { ok: false, error }
        }

        if (loan.barangIds?.length > 0) {
          await supabase.from('barang').update({ status_barang: 'tersedia' }).in('id_barang', loan.barangIds)
        }

        await createDbNotifications([
          {
            id_penerima: loan.id_peminjam || 1,
            title: 'Pengajuan Peminjaman Ditolak',
            message: `Pengajuan ${loan.tool} ditolak. Alasan: ${reason}`,
            jenis_referensi: 'peminjaman',
            id_referensi: loan.id_peminjaman
          }
        ])

        await writeActivityLog({
          id_pengguna: laboranId,
          aksi: 'TOLAK_PEMINJAMAN',
          nama_entitas: 'peminjaman',
          id_rekaman: loan.id_peminjaman,
          nilai_lama: { status_peminjaman: 'menunggu' },
          nilai_baru: { status_peminjaman: 'ditolak', alasan_penolakan: reason }
        })

        await refresh()
        return { ok: true }
      }

      up('loans', (a) => (a || []).map((l) => (l.id === loan.id ? { ...l, st: 'Ditolak', note: `Alasan: ${reason}` } : l)))
      return { ok: true }
    },
    [createDbNotifications, refresh, s.auth?.id_pengguna, toast, up, writeActivityLog]
  )

  const confirmHandoverQr = useCallback(
    async (loan) => {
      const laboranId = s.auth?.id_pengguna || 2
      const nowIso = new Date().toISOString()

      if (isSupabaseConfigured && supabase && loan.id_peminjaman) {
        const { error: stErr } = await supabase.from('serah_terima').insert({
          id_peminjaman: loan.id_peminjaman,
          id_laboran: laboranId,
          waktu_serah_terima: nowIso,
          catatan_serah_terima: 'Verifikasi QR fisik & kelengkapan aksesori di loket'
        })
        if (stErr && !String(stErr.message).includes('duplicate')) {
          toast(`Gagal mencatat serah-terima: ${stErr.message}`, 'bad', 'Gagal Serah-Terima')
          return { ok: false, error: stErr }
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
            id_pemroses: laboranId,
            tgl_keputusan: nowIso
          })
          .eq('id_peminjaman', loan.id_peminjaman)

        await createDbNotifications([
          {
            id_penerima: loan.id_peminjam || 1,
            title: 'Serah-Terima Alat Berhasil',
            message: `${loan.tool} telah diserahkan di loket. Tenggat pengembalian: ${loan.dueDate}.`,
            jenis_referensi: 'peminjaman',
            id_referensi: loan.id_peminjaman
          }
        ])

        await writeActivityLog({
          id_pengguna: laboranId,
          aksi: 'SERAH_TERIMA',
          nama_entitas: 'serah_terima',
          id_rekaman: loan.id_peminjaman,
          nilai_baru: { status_peminjaman: 'dipinjam', barangIds: loan.barangIds }
        })

        await refresh()
        return { ok: true }
      }

      const dueStr = loan.dueDate || '7 Hari Kerja Sesuai SOP'
      const newRetId = `#RET-2026-${String(45 + (s.returns || []).length).padStart(3, '0')}`
      up('loans', (a) =>
        (a || []).map((l) => (l.id === loan.id ? { ...l, st: 'Dipinjam', note: `Tenggat: ${dueStr}`, returnId: newRetId } : l))
      )
      up('returns', (prev) => {
        const exists = (prev || []).find((r) => r.loanId === loan.id)
        if (exists) return prev
        return [
          {
            id: newRetId,
            loanId: loan.id,
            who: loan.who,
            meta: loan.meta || 'Mahasiswa PTI',
            tool: loan.tool,
            code: loan.code || '-',
            qty: `${loan.qty || 1} Unit`,
            due: `Tenggat ${dueStr}`,
            back: 'Sedang Dipinjam (Menunggu Loket)',
            cond: 'Sedang Dipinjam • Menunggu Scan QR di Loket',
            st: 'Menunggu',
            fine: 0
          },
          ...(prev || [])
        ]
      })
      return { ok: true }
    },
    [createDbNotifications, refresh, s.auth?.id_pengguna, s.returns, toast, up, writeActivityLog]
  )

  const createManualLoan = useCallback(
    async ({ who, nim, tool, qtyNum, dueDate, selectedBarangIds = [] }) => {
      const laboranId = s.auth?.id_pengguna || 2
      const todayStr = new Date().toISOString().split('T')[0]
      const defaultDue = dueDate || new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]

      if (isSupabaseConfigured && supabase) {
        const matchedUser =
          (s.users || []).find((u) => u.nim_nip?.toLowerCase() === nim.trim().toLowerCase()) ||
          (s.users || []).find((u) => u.nama_lengkap?.toLowerCase().includes(who.trim().toLowerCase())) ||
          (s.users || []).find((u) => u.id_peran === 1)

        const idPeminjam = matchedUser?.id_pengguna || 1

        let chosenIds = [...selectedBarangIds]
        if (chosenIds.length < qtyNum) {
          const selectedUnit = (s.rawBarang || []).find((b) => b.id_barang === chosenIds[0])
          const matchingAsset = (s.assets || []).find(
            (a) =>
              (selectedUnit && a.name === selectedUnit.nama_barang) ||
              a.name.toLowerCase().includes(tool.trim().toLowerCase()) ||
              a.code.toLowerCase() === tool.trim().toLowerCase()
          )
          const extra = (matchingAsset?.availableUnits || [])
            .map((u) => u.id_barang)
            .filter((id) => !chosenIds.includes(id))
          chosenIds = [...chosenIds, ...extra].slice(0, qtyNum)
        }

        if (chosenIds.length < qtyNum) {
          toast('Unit barang fisik yang tersedia tidak mencukupi jumlah unit yang diminta.', 'bad', 'Stok Tidak Cukup')
          return { ok: false }
        }

        const { data: loanRow, error } = await supabase
          .from('peminjaman')
          .insert({
            id_peminjam: idPeminjam,
            id_pemroses: laboranId,
            tgl_pinjam: todayStr,
            tgl_rencana_kembali: defaultDue,
            keperluan: `Peminjaman Manual Loket (${who.trim()} / ${nim.trim()})`,
            status_peminjaman: 'disetujui',
            tgl_keputusan: new Date().toISOString()
          })
          .select()
          .single()

        if (error) {
          toast(`Gagal mencatat peminjaman manual: ${error.message}`, 'bad', 'Gagal Simpan')
          return { ok: false, error }
        }

        await supabase.from('detail_peminjaman').insert(
          chosenIds.map((id_barang) => ({
            id_peminjaman: loanRow.id_peminjaman,
            id_barang,
            kondisi_keluar: 'baik'
          }))
        )
        await supabase.from('barang').update({ status_barang: 'dipesan' }).in('id_barang', chosenIds)

        await writeActivityLog({
          id_pengguna: laboranId,
          aksi: 'CATAT_PINJAM_MANUAL',
          nama_entitas: 'peminjaman',
          id_rekaman: loanRow.id_peminjaman,
          nilai_baru: { who, nim, barangIds: chosenIds }
        })

        await refresh()
        return { ok: true }
      }

      const newLoan = {
        id: Date.now(),
        who: who.trim(),
        meta: `NIM: ${nim.trim()} • Mahasiswa`,
        tool: tool.trim(),
        qty: qtyNum,
        code: '-',
        date: new Date().toLocaleDateString('id-ID'),
        dueDate: defaultDue,
        st: 'Siap Ambil',
        purpose: 'Peminjaman Manual Terdaftar di Loket',
        note: 'Tercatat oleh Laboran langsung di loket'
      }
      up('loans', (a) => [newLoan, ...(a || [])])
      return { ok: true }
    },
    [refresh, s.assets, s.auth?.id_pengguna, s.users, toast, up, writeActivityLog]
  )

  const completeReturn = useCallback(
    async ({ activeModal, days, lost, condNotes, kondisiMasuk }) => {
      const laboranId = s.auth?.id_pengguna || 2
      const fineLate = Number(s.settings?.fineLate) || 5000
      const fineLost = Number(s.settings?.fineLost) || 150000
      const totalFine = days * fineLate + lost * fineLost
      const resolvedCond = kondisiMasuk || (lost > 0 ? 'hilang' : 'baik')
      const finalNotes = lost > 0 ? `${lost} Unit Aksesori Rusak/Hilang • ${condNotes}` : condNotes.trim() || 'Kondisi fisik baik'

      if (isSupabaseConfigured && supabase && activeModal.loanId) {
        const todayIso = new Date().toISOString().split('T')[0]
        const { data: retRow, error: retErr } = await supabase
          .from('pengembalian')
          .insert({
            id_peminjaman: activeModal.loanId,
            id_laboran: laboranId,
            tgl_kembali_aktual: todayIso,
            hari_terlambat: Math.max(0, days),
            catatan_pengembalian: finalNotes
          })
          .select()
          .single()

        if (retErr) {
          toast(`Gagal mencatat pengembalian: ${retErr.message}`, 'bad', 'Gagal Simpan')
          return { ok: false, error: retErr, totalFine }
        }

        const detailLoans = activeModal.detailLoans || []
        if (detailLoans.length > 0) {
          const detPayload = detailLoans.map((dp, idx) => {
            const condForUnit = idx < lost ? 'hilang' : resolvedCond
            return {
              id_pengembalian: retRow.id_pengembalian,
              id_detail_pinjam: dp.id_detail_pinjam,
              kondisi_masuk: condForUnit,
              catatan_kondisi: finalNotes
            }
          })
          await supabase.from('detail_pengembalian').insert(detPayload)

          for (let i = 0; i < detailLoans.length; i++) {
            const dp = detailLoans[i]
            const condForUnit = i < lost ? 'hilang' : resolvedCond
            const nextStatus =
              condForUnit === 'hilang'
                ? 'tidak_tersedia'
                : condForUnit === 'rusak_berat'
                ? 'perbaikan'
                : 'tersedia'
            await supabase
              .from('barang')
              .update({ kondisi_terakhir: condForUnit, status_barang: nextStatus })
              .eq('id_barang', dp.id_barang)
          }
        }

        await supabase
          .from('peminjaman')
          .update({ status_peminjaman: 'selesai' })
          .eq('id_peminjaman', activeModal.loanId)

        await createDbNotifications([
          {
            id_penerima: activeModal.id_peminjam || 1,
            title: 'Pengembalian Alat Diverifikasi',
            message: `Pengembalian ${activeModal.tool} telah diverifikasi.${totalFine > 0 ? ` Denda: Rp ${totalFine.toLocaleString('id-ID')}.` : ''}`,
            jenis_referensi: 'pengembalian',
            id_referensi: retRow.id_pengembalian
          }
        ])

        await writeActivityLog({
          id_pengguna: laboranId,
          aksi: 'CATAT_PENGEMBALIAN',
          nama_entitas: 'pengembalian',
          id_rekaman: retRow.id_pengembalian,
          nilai_baru: { id_peminjaman: activeModal.loanId, hari_terlambat: days, kondisi_masuk: resolvedCond }
        })

        await refresh()
        return { ok: true, totalFine }
      }

      const isLate = totalFine > 0 || days > 0
      up('returns', (a) =>
        (a || []).map((r) =>
          r.id === activeModal.id
            ? {
                ...r,
                st: 'Selesai',
                isLate,
                fine: totalFine,
                cond: finalNotes,
                back: `Kembali ${new Date().toLocaleDateString('id-ID')} (Diverifikasi)`
              }
            : r
        )
      )
      if (activeModal.loanId) {
        up('loans', (loans) =>
          (loans || []).map((l) =>
            l.id === activeModal.loanId
              ? {
                  ...l,
                  st: 'Kembali',
                  returnId: activeModal.id,
                  note: `Alat telah dikembalikan (${new Date().toLocaleDateString('id-ID')}) • Berita Acara ${activeModal.id}`
                }
              : l
          )
        )
      }
      return { ok: true, totalFine }
    },
    [createDbNotifications, refresh, s.auth?.id_pengguna, s.settings?.fineLate, s.settings?.fineLost, toast, up, writeActivityLog]
  )

  const createReport = useCallback(
    async ({ toolCode, toolName, issueType, severity, description, idDetailKembali = null, reporter }) => {
      const reporterId = s.auth?.id_pengguna || reporter?.id_pengguna || 1
      const isLost = /hilang|kehilangan/i.test(issueType || '') || /hilang/i.test(description || '')
      const jenisLaporan = isLost ? 'kehilangan' : 'kerusakan'
      const kronologi = `[Alat: ${toolCode || '-'} | Nama: ${toolName || 'Peralatan Lab'} | Urgensi: ${severity || 'Sedang'}] [${issueType || 'Kendala'}] ${description.trim()}`

      if (isSupabaseConfigured && supabase) {
        const { data: repRow, error } = await supabase
          .from('laporan_kerusakan_kehilangan')
          .insert({
            id_detail_kembali: idDetailKembali ? Number(idDetailKembali) : null,
            id_pelapor: reporterId,
            jenis_laporan: jenisLaporan,
            kronologi,
            status_laporan: 'diajukan'
          })
          .select()
          .single()

        if (error) {
          toast(`Gagal mengirim laporan kendala: ${error.message}`, 'bad', 'Gagal Kirim')
          return { ok: false, error }
        }

        const laboranUser = (s.users || []).find((u) => u.id_peran === 2)
        await createDbNotifications([
          {
            id_penerima: reporterId,
            title: `Laporan Kendala #LKP-${String(repRow.id_laporan).padStart(4, '0')} Terkirim`,
            message: `Laporan kendala untuk ${toolName} telah masuk ke sistem Laboran untuk ditindaklanjuti.`,
            jenis_referensi: 'laporan_kerusakan_kehilangan',
            id_referensi: repRow.id_laporan
          },
          {
            id_penerima: laboranUser?.id_pengguna || 2,
            title: `Laporan Kendala Baru #LKP-${String(repRow.id_laporan).padStart(4, '0')}`,
            message: `${reporter?.name || 'Pelapor'} melaporkan ${jenisLaporan} pada ${toolName} (${severity}).`,
            jenis_referensi: 'laporan_kerusakan_kehilangan',
            id_referensi: repRow.id_laporan
          }
        ])

        await writeActivityLog({
          id_pengguna: reporterId,
          aksi: 'BUAT_LAPORAN_KENDALA',
          nama_entitas: 'laporan_kerusakan_kehilangan',
          id_rekaman: repRow.id_laporan,
          nilai_baru: { jenis_laporan: jenisLaporan, id_detail_kembali: idDetailKembali || null }
        })

        await refresh()
        return { ok: true, id: `#LKP-${String(repRow.id_laporan).padStart(4, '0')}` }
      }

      const newReportId = `#LKP-2026-${String(14 + (s.reports || []).length).padStart(3, '0')}`
      const newReport = {
        id: newReportId,
        id_detail_kembali: idDetailKembali || null,
        who: reporter?.name || 'Agussalim',
        meta: reporter?.meta || `NIM: ${reporter?.nim || 'H0724517'} • Mahasiswa`,
        tool: toolName || 'Peralatan Lab',
        code: toolCode || '-',
        issue: `[${issueType || 'Kendala'}] ${description.trim()}`,
        severity: severity || 'Sedang',
        date: new Date().toLocaleDateString('id-ID'),
        decision: 'Menunggu verifikasi Asisten Laboratorium',
        st: 'Proses',
        progress: 'Laporan diterima • Menunggu inspeksi fisik loket'
      }
      up('reports', (prev) => [newReport, ...(prev || [])])
      await createDbNotifications([
        {
          target: 'mahasiswa',
          who: reporter?.name || 'Agussalim',
          title: `Laporan Kendala ${newReportId} Terkirim`,
          message: `Laporan kendala untuk ${toolName} telah masuk ke sistem Laboran.`,
          type: 'report',
          link: 'm-riwayat'
        },
        {
          target: 'laboran',
          who: 'Kelompok 2',
          title: `Laporan Kendala Baru ${newReportId}`,
          message: `${reporter?.name || 'Pelapor'} melaporkan kendala pada ${toolName} (${severity}).`,
          type: 'report',
          link: 'laporan'
        }
      ])
      return { ok: true, id: newReportId }
    },
    [createDbNotifications, refresh, s.auth?.id_pengguna, s.reports, s.users, toast, up, writeActivityLog]
  )

  const updateReportProgress = useCallback(
    async (report, progressNote) => {
      const laboranId = s.auth?.id_pengguna || 2
      const note = progressNote.trim() || report.progress
      if (isSupabaseConfigured && supabase && report.id_laporan) {
        const { error } = await supabase
          .from('laporan_kerusakan_kehilangan')
          .update({ status_laporan: 'diverifikasi' })
          .eq('id_laporan', report.id_laporan)
        if (error) {
          toast(`Gagal menyimpan progres laporan: ${error.message}`, 'bad', 'Gagal')
          return { ok: false, error }
        }

        const kalabUser = (s.users || []).find((u) => u.id_peran === 3)
        const idKepalaLab = s.auth?.id_peran === 3 ? s.auth.id_pengguna : kalabUser?.id_pengguna || laboranId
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
          id_pengguna: laboranId,
          aksi: 'UPDATE_PROGRES_LAPORAN',
          nama_entitas: 'laporan_kerusakan_kehilangan',
          id_rekaman: report.id_laporan,
          nilai_baru: { status_laporan: 'diverifikasi', catatan_keputusan: note }
        })

        await refresh()
        return { ok: true }
      }

      up('reports', (a) => (a || []).map((r) => (r.id === report.id ? { ...r, progress: note } : r)))
      return { ok: true }
    },
    [refresh, s.auth?.id_pengguna, s.users, toast, up, writeActivityLog]
  )

  const resolveReport = useCallback(
    async (report, jenisKeputusan = 'perbaikan', noteText = '') => {
      const laboranId = s.auth?.id_pengguna || 2
      const kalabUser = (s.users || []).find((u) => u.id_peran === 3)
      const catatan = noteText.trim() || 'Selesai & Kondisi Aset Dipulihkan'

      if (isSupabaseConfigured && supabase && report.id_laporan) {
        const { error } = await supabase
          .from('laporan_kerusakan_kehilangan')
          .update({ status_laporan: 'selesai' })
          .eq('id_laporan', report.id_laporan)
        if (error) {
          toast(`Gagal menyelesaikan laporan: ${error.message}`, 'bad', 'Gagal')
          return { ok: false, error }
        }

        const idKepalaLab = s.auth?.id_peran === 3 ? s.auth.id_pengguna : kalabUser?.id_pengguna || laboranId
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

        await createDbNotifications([
          {
            id_penerima: report.id_pelapor || 1,
            title: `Laporan ${report.id} Selesai Ditangani`,
            message: `${report.tool}: ${DECISION_LABEL[jenisKeputusan] || jenisKeputusan}.`,
            jenis_referensi: 'laporan_kerusakan_kehilangan',
            id_referensi: report.id_laporan
          }
        ])

        await writeActivityLog({
          id_pengguna: laboranId,
          aksi: 'SELESAIKAN_LAPORAN',
          nama_entitas: 'keputusan_tindak_lanjut',
          id_rekaman: report.id_laporan,
          nilai_baru: { status_laporan: 'selesai', jenis_keputusan: jenisKeputusan }
        })

        await refresh()
        return { ok: true }
      }

      up('reports', (a) =>
        (a || []).map((r) =>
          r.id === report.id
            ? {
                ...r,
                st: 'Selesai',
                progress: catatan,
                decision: DECISION_LABEL[jenisKeputusan] || 'Kasus dinyatakan selesai oleh Kepala Lab'
              }
            : r
        )
      )
      return { ok: true }
    },
    [createDbNotifications, refresh, s.auth?.id_pengguna, s.users, toast, up, writeActivityLog]
  )

  return {
    s,
    up,
    login,
    logout,
    authenticate,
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
    dbMode,
    dbError,
    toasts,
    toast,
    dismissToast,
    reset: () => {
      localStorage.removeItem(KEY)
      if (isSupabaseConfigured) {
        set((prev) => ({
          ...prev,
          auth: null,
          settings: seed.settings
        }))
        refresh()
      } else {
        set(seed)
      }
    }
  }
}
