import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createSupabaseMock } from './helpers/supabaseMock.js'

// Mock modul Supabase & verifikasi peran agar transaksi dapat diuji tanpa jaringan.
const h = vi.hoisted(() => ({
  mockRef: null,
  verifyRoleAccess: vi.fn()
}))

vi.mock('../src/lib/supabase.js', () => ({
  isSupabaseConfigured: true,
  get supabase() {
    return h.mockRef?.supabase ?? null
  }
}))

vi.mock('../src/services/authService.js', () => ({
  verifyRoleAccess: (...args) => h.verifyRoleAccess(...args)
}))

const {
  DEFAULT_SETTINGS,
  countWorkingDaysLate,
  groupBarangToAssets,
  submitLoanTx,
  completeReturnTx
} = await import('../src/services/labequipService.js')

const STAFF = { id_pengguna: 2, id_peran: 2, name: 'Laboran Uji' }
const STUDENT = { id_pengguna: 7, id_peran: 1, name: 'Mahasiswa Uji' }

function updatesOf(calls, table) {
  const out = []
  for (const call of calls) {
    if (call.table !== table) continue
    for (const op of call.ops) {
      if (op[0] === 'update') out.push(op[1])
    }
  }
  return out
}

function insertsOf(calls, table) {
  const out = []
  for (const call of calls) {
    if (call.table !== table) continue
    for (const op of call.ops) {
      if (op[0] === 'insert') out.push(op[1])
    }
  }
  return out
}

function makeAsset(overrides = {}) {
  return {
    name: 'Osiloskop Digital',
    availableUnits: [
      { id_barang: 101, kondisi_terakhir: 'baik' },
      { id_barang: 102, kondisi_terakhir: 'baik' },
      { id_barang: 103, kondisi_terakhir: 'rusak_ringan' }
    ],
    ...overrides
  }
}

beforeEach(() => {
  h.mockRef = createSupabaseMock(() => ({ data: null, error: null }))
  h.verifyRoleAccess.mockReset()
  h.verifyRoleAccess.mockImplementation(async (auth, roles) => {
    if (!auth || !auth.id_pengguna) {
      return { ok: false, message: 'Akses ditolak: sesi pengguna tidak valid.' }
    }
    if (!roles.includes(Number(auth.id_peran))) {
      return { ok: false, message: 'Akses ditolak: peran tidak berwenang.' }
    }
    return {
      ok: true,
      user: {
        id_pengguna: Number(auth.id_pengguna),
        id_peran: Number(auth.id_peran),
        nama_lengkap: auth.name || 'Pengguna Uji'
      }
    }
  })
})

describe('UT-01..UT-06 countWorkingDaysLate & denda keterlambatan', () => {
  it('UT-01: tanggal jatuh tempo sama dengan tanggal referensi menghasilkan 0 hari', () => {
    expect(countWorkingDaysLate('2026-01-12', new Date(2026, 0, 12))).toBe(0)
  })

  it('UT-02: Jumat ke Senin dihitung 1 hari kerja', () => {
    expect(countWorkingDaysLate('2026-01-09', new Date(2026, 0, 12))).toBe(1)
  })

  it('UT-03: rentang yang hanya berisi akhir pekan menghasilkan 0 hari kerja', () => {
    expect(countWorkingDaysLate('2026-01-09', new Date(2026, 0, 11))).toBe(0)
  })

  it('UT-04: format "dd Mon yyyy" dihitung 5 hari kerja dalam satu minggu penuh', () => {
    expect(countWorkingDaysLate('05 Jan 2026', new Date(2026, 0, 12))).toBe(5)
  })

  it('UT-05: tanggal kosong / tidak valid menghasilkan 0 hari', () => {
    expect(countWorkingDaysLate('', new Date(2026, 0, 12))).toBe(0)
    expect(countWorkingDaysLate('bukan-tanggal', new Date(2026, 0, 12))).toBe(0)
    expect(countWorkingDaysLate(null, new Date(2026, 0, 12))).toBe(0)
  })

  it('UT-06: denda keterlambatan = hari kerja × fineLate (5 × 5.000 = 25.000)', () => {
    const days = countWorkingDaysLate('2026-01-05', new Date(2026, 0, 12))
    expect(days).toBe(5)
    expect(days * DEFAULT_SETTINGS.fineLate).toBe(25000)
  })
})

describe('UT-07..UT-11 submitLoanTx (batas pengajuan peminjaman)', () => {
  it('UT-07: menolak pengguna tanpa sesi / peran tidak berwenang', async () => {
    const res = await submitLoanTx(null, {}, [])
    expect(res.ok).toBe(false)
    expect(h.mockRef.calls).toHaveLength(0)

    const res2 = await submitLoanTx({ id_pengguna: 9, id_peran: 9 }, {}, [])
    expect(res2.ok).toBe(false)
    expect(h.mockRef.calls).toHaveLength(0)
  })

  it('UT-08: menolak pengajuan bila unit fisik tersedia kurang dari qty', async () => {
    const res = await submitLoanTx(
      STUDENT,
      {
        activeAsset: makeAsset({ availableUnits: [{ id_barang: 101, kondisi_terakhir: 'baik' }] }),
        selectedBarangIds: [],
        startDate: '2026-01-05',
        endDate: '2026-01-12',
        qtyNum: 2,
        fullPurpose: 'Praktikum',
        notes: ''
      },
      []
    )
    expect(res).toEqual({
      ok: false,
      message: 'Unit fisik yang tersedia di database tidak mencukupi jumlah permintaan.'
    })
    expect(h.mockRef.calls).toHaveLength(0)
  })

  it('UT-09: pengajuan valid membuat header + detail dan menandai unit "dipesan"', async () => {
    h.mockRef = createSupabaseMock((table, ops) => {
      if (table === 'peminjaman' && ops.some((o) => o[0] === 'insert')) {
        return { data: { id_peminjaman: 55 }, error: null }
      }
      return { data: null, error: null }
    })

    const res = await submitLoanTx(
      STUDENT,
      {
        activeAsset: makeAsset(),
        selectedBarangIds: [102, 101],
        startDate: '2026-01-05',
        endDate: '2026-01-12',
        qtyNum: 2,
        fullPurpose: 'Praktikum modul sensor',
        notes: 'Probe dikembalikan lengkap'
      },
      [{ id_pengguna: 2, id_peran: 2, nama_lengkap: 'Laboran Uji' }]
    )

    expect(res).toEqual({ ok: true, id_peminjaman: 55 })

    const header = insertsOf(h.mockRef.calls, 'peminjaman')[0]
    expect(header).toMatchObject({
      id_peminjam: 7,
      status_peminjaman: 'menunggu',
      tgl_pinjam: '2026-01-05',
      tgl_rencana_kembali: '2026-01-12'
    })
    expect(header.keperluan).toContain('Catatan: Probe dikembalikan lengkap')

    const detail = insertsOf(h.mockRef.calls, 'detail_peminjaman')[0]
    expect(detail.map((d) => d.id_barang)).toEqual([102, 101])
    expect(detail[0]).toMatchObject({ id_peminjaman: 55, kondisi_keluar: 'baik' })

    expect(updatesOf(h.mockRef.calls, 'barang')).toContainEqual({ status_barang: 'dipesan' })
  })

  it('UT-10: mengembalikan pesan error bila insert header peminjaman gagal', async () => {
    h.mockRef = createSupabaseMock((table) =>
      table === 'peminjaman' ? { error: { message: 'insert peminjaman gagal' } } : {}
    )
    const res = await submitLoanTx(
      STUDENT,
      {
        activeAsset: makeAsset(),
        selectedBarangIds: [101],
        startDate: '2026-01-05',
        endDate: '2026-01-12',
        qtyNum: 1,
        fullPurpose: 'Praktikum',
        notes: ''
      },
      []
    )
    expect(res).toEqual({ ok: false, message: 'insert peminjaman gagal' })
  })

  it('UT-11: mengembalikan pesan error bila insert detail peminjaman gagal', async () => {
    h.mockRef = createSupabaseMock((table, ops) => {
      if (table === 'peminjaman' && ops.some((o) => o[0] === 'insert')) {
        return { data: { id_peminjaman: 56 } }
      }
      if (table === 'detail_peminjaman') return { error: { message: 'insert detail gagal' } }
      return {}
    })
    const res = await submitLoanTx(
      STUDENT,
      {
        activeAsset: makeAsset(),
        selectedBarangIds: [101],
        startDate: '2026-01-05',
        endDate: '2026-01-12',
        qtyNum: 1,
        fullPurpose: 'Praktikum',
        notes: ''
      },
      []
    )
    expect(res).toEqual({ ok: false, message: 'insert detail gagal' })
  })
})

describe('UT-12..UT-15 completeReturnTx (batas pengembalian & denda)', () => {
  const baseModal = {
    loanId: 55,
    id_peminjam: 7,
    tool: 'Osiloskop Digital',
    dueDate: '2026-01-05',
    detailLoans: [
      { id_detail_pinjam: 1, id_barang: 101 },
      { id_detail_pinjam: 2, id_barang: 102 }
    ]
  }

  it('UT-12: mahasiswa (peran 1) tidak boleh memproses pengembalian', async () => {
    const res = await completeReturnTx(
      STUDENT,
      { activeModal: baseModal, days: 0, lost: 0, condNotes: '', kondisiMasuk: 'baik', actualReturnDate: '2026-01-05' },
      { fineLate: 5000, fineLost: 150000 }
    )
    expect(res.ok).toBe(false)
    expect(h.mockRef.calls).toHaveLength(0)
  })

  it('UT-13: keterlambatan 3 hari kerja menghasilkan denda 15.000 dan status peminjaman selesai', async () => {
    h.mockRef = createSupabaseMock((table, ops) => {
      if (table === 'pengembalian' && ops.some((o) => o[0] === 'insert')) {
        return { data: { id_pengembalian: 77 } }
      }
      return {}
    })

    const res = await completeReturnTx(
      STAFF,
      { activeModal: baseModal, days: 3, lost: 0, condNotes: '', kondisiMasuk: 'baik', actualReturnDate: '2026-01-08' },
      { fineLate: 5000, fineLost: 150000 }
    )

    expect(res).toEqual({ ok: true, totalFine: 15000 })

    const retInsert = insertsOf(h.mockRef.calls, 'pengembalian')[0]
    expect(retInsert).toMatchObject({
      id_peminjaman: 55,
      id_laboran: 2,
      tgl_kembali_aktual: '2026-01-08',
      hari_terlambat: 3
    })

    const detailInserts = insertsOf(h.mockRef.calls, 'detail_pengembalian')[0]
    expect(detailInserts.map((d) => d.kondisi_masuk)).toEqual(['baik', 'baik'])

    const barangUpdates = updatesOf(h.mockRef.calls, 'barang')
    expect(barangUpdates).toHaveLength(2)
    expect(barangUpdates.every((u) => u.status_barang === 'tersedia')).toBe(true)

    expect(updatesOf(h.mockRef.calls, 'peminjaman')).toContainEqual({ status_peminjaman: 'selesai' })
  })

  it('UT-14: satu unit hilang menagih fineLost dan menetapkan unit tidak tersedia', async () => {
    h.mockRef = createSupabaseMock((table, ops) => {
      if (table === 'pengembalian' && ops.some((o) => o[0] === 'insert')) {
        return { data: { id_pengembalian: 78 } }
      }
      return {}
    })

    const res = await completeReturnTx(
      STAFF,
      { activeModal: baseModal, days: 0, lost: 1, condNotes: '', kondisiMasuk: 'hilang', actualReturnDate: '2026-01-06' },
      { fineLate: 5000, fineLost: 150000 }
    )

    expect(res).toEqual({ ok: true, totalFine: 150000 })
    const barangUpdates = updatesOf(h.mockRef.calls, 'barang')
    expect(barangUpdates[0]).toMatchObject({ kondisi_terakhir: 'hilang', status_barang: 'tidak_tersedia' })
    expect(barangUpdates[1]).toMatchObject({ kondisi_terakhir: 'baik', status_barang: 'tersedia' })
  })

  it('UT-15: kegagalan insert pengembalian mengembalikan totalFine tanpa menandai selesai', async () => {
    h.mockRef = createSupabaseMock((table) =>
      table === 'pengembalian' ? { error: { message: 'insert pengembalian gagal' } } : {}
    )

    const res = await completeReturnTx(
      STAFF,
      { activeModal: baseModal, days: 2, lost: 0, condNotes: '', kondisiMasuk: 'baik', actualReturnDate: '2026-01-07' },
      { fineLate: 5000, fineLost: 150000 }
    )

    expect(res).toEqual({ ok: false, message: 'insert pengembalian gagal', totalFine: 10000 })
    expect(updatesOf(h.mockRef.calls, 'peminjaman')).toHaveLength(0)
  })
})

describe('UT-16..UT-18 groupBarangToAssets (pengelompokan & utilitas)', () => {
  const categories = [{ id_kategori: 1, nama_kategori: 'Alat Ukur' }]
  const locations = [{ id_lokasi: 2, nama_lokasi: 'Lab PTI' }]

  it('UT-16: unit dengan kategori, lokasi, dan nama sama digabung menjadi satu aset', () => {
    const assets = groupBarangToAssets(
      [
        { id_barang: 1, id_kategori: 1, id_lokasi: 2, nama_barang: 'Multimeter', kode_aset: 'A-02', status_barang: 'tersedia', kondisi_terakhir: 'baik', status_aktif: true },
        { id_barang: 2, id_kategori: 1, id_lokasi: 2, nama_barang: 'multimeter', kode_aset: 'A-01', status_barang: 'tersedia', kondisi_terakhir: 'baik', status_aktif: true },
        { id_barang: 3, id_kategori: 1, id_lokasi: 2, nama_barang: 'Multimeter', kode_aset: 'A-03', status_barang: 'dipinjam', kondisi_terakhir: 'baik', status_aktif: true }
      ],
      categories,
      locations
    )

    expect(assets).toHaveLength(1)
    // Nama aset mengikuti unit pertama hasil urut kode_aset (A-01), bukan bentuk normalisasi.
    expect(assets[0]).toMatchObject({
      name: 'multimeter',
      cat: 'Alat Ukur',
      loc: 'Lab PTI',
      stock: 2,
      totalUnits: 3,
      st: 'Terbatas',
      code: 'A-01'
    })
    expect(assets[0].unitCodes).toEqual(['A-01', 'A-02', 'A-03'])
  })

  it('UT-17: unit nonaktif diabaikan dan stok 0 dengan perbaikan berstatus "Perbaikan"', () => {
    const assets = groupBarangToAssets(
      [
        { id_barang: 4, id_kategori: 1, id_lokasi: 2, nama_barang: 'Osiloskop', kode_aset: 'B-01', status_barang: 'perbaikan', kondisi_terakhir: 'rusak_berat', status_aktif: true },
        { id_barang: 5, id_kategori: 1, id_lokasi: 2, nama_barang: 'Osiloskop', kode_aset: 'B-00', status_barang: 'tersedia', kondisi_terakhir: 'baik', status_aktif: false }
      ],
      categories,
      locations
    )

    expect(assets).toHaveLength(1)
    expect(assets[0]).toMatchObject({ stock: 0, totalUnits: 1, st: 'Perbaikan', cond: 'Rusak Berat' })
  })

  it('UT-18: aset stok > 3 berstatus "Tersedia" dan memakai SOP bawaan katalog', () => {
    const rows = Array.from({ length: 4 }, (_, i) => ({
      id_barang: 10 + i,
      id_kategori: 1,
      id_lokasi: 2,
      nama_barang: 'ESP32 DevKit',
      kode_aset: `C-0${i + 1}`,
      status_barang: 'tersedia',
      kondisi_terakhir: 'baik',
      status_aktif: true
    }))
    const assets = groupBarangToAssets(rows, categories, locations)

    expect(assets[0].st).toBe('Tersedia')
    expect(assets[0].stock).toBe(4)
    expect(assets[0].accessories).toContain('Modul ESP32 DevKit v1')
    expect(assets[0].rules).toContain('GPIO')
  })
})
