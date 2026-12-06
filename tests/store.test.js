import { describe, expect, it, vi } from 'vitest'

// Isolasi dari Supabase: cukup uji fungsi agregasi denda murni.
vi.mock('../src/lib/supabase.js', () => ({
  isSupabaseConfigured: false,
  supabase: null
}))

const { calculateStudentFine } = await import('../src/store.js')

describe('UT-19..UT-21 calculateStudentFine (agregasi denda mahasiswa)', () => {
  const state = {
    returns: [
      { id_peminjam: 1, who: 'Ani Lestari', meta: 'D111', fine: 5000 },
      { id_peminjam: 2, who: 'Budi Santoso', meta: 'D222', fine: 10000 },
      { id_peminjam: 1, who: 'Ani Lestari', meta: 'D111', fine: 15000 },
      { id_peminjam: 3, who: 'Citra', meta: 'D333', fine: '25000' }
    ]
  }

  it('UT-19: menjumlahkan denda berdasarkan id_pengguna', () => {
    expect(calculateStudentFine(state, { id_pengguna: 1, name: 'Ani Lestari', nim: 'D111' })).toBe(20000)
  })

  it('UT-20: mencocokkan berdasarkan nama atau NIM bila id tidak tersedia', () => {
    expect(calculateStudentFine(state, { name: 'Budi Santoso' })).toBe(10000)
    expect(calculateStudentFine(state, { name: 'Tidak Ada', nim: 'D333' })).toBe(25000)
  })

  it('UT-21: state kosong / nama default "Mahasiswa" menghasilkan 0 tanpa error', () => {
    expect(calculateStudentFine(null, { name: 'Ani' })).toBe(0)
    expect(calculateStudentFine({}, { name: 'Ani' })).toBe(0)
    expect(calculateStudentFine(state, { name: 'Mahasiswa' })).toBe(0)
  })
})
