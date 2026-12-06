import { supabase, isSupabaseConfigured } from '../lib/supabase.js'
import { sanitizeIdentifier } from '../lib/sanitize.js'

const SAFE_USER_COLS = 'id_pengguna,id_peran,nama_lengkap,nim_nip,email,status_akun'

export function mapPeranToPortalRole(idPeran) {
  return Number(idPeran) === 1 ? 'mahasiswa' : 'laboran'
}

function buildVerifiedAuth(userRow, peranName = '', authSource = 'supabase_auth') {
  const idPeran = Number(userRow.id_peran)
  const portalRole = mapPeranToPortalRole(idPeran)
  const initials = String(userRow.nama_lengkap || 'PT')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('') || 'PT'

  return {
    verified: true,
    authSource,
    role: portalRole,
    id_pengguna: Number(userRow.id_pengguna),
    id_peran: idPeran,
    nama_peran: peranName || (idPeran === 1 ? 'Peminjam/Mahasiswa' : idPeran === 3 ? 'Kepala Lab' : idPeran === 4 ? 'Admin Sistem' : 'Laboran'),
    name: userRow.nama_lengkap,
    nim: userRow.nim_nip,
    nip: userRow.nim_nip,
    email: userRow.email,
    avatar: initials,
    prodi: 'Pendidikan Teknologi Informasi',
    loggedAt: new Date().toISOString()
  }
}

async function fetchRoleName(idPeran) {
  const { data } = await supabase
    .from('peran')
    .select('nama_peran')
    .eq('id_peran', idPeran)
    .maybeSingle()
  return data?.nama_peran || ''
}

export async function fetchActiveUserProfileByEmail(email) {
  if (!isSupabaseConfigured || !supabase || !email) return null
  const { data, error } = await supabase
    .from('pengguna')
    .select(SAFE_USER_COLS)
    .ilike('email', email.trim())
    .maybeSingle()

  if (error || !data || data.status_akun !== 'aktif') return null
  const peranName = await fetchRoleName(data.id_peran)
  return buildVerifiedAuth(data, peranName, 'supabase_auth')
}

async function resolveEmailForIdentifier(identifier) {
  const idTrim = sanitizeIdentifier(identifier)
  if (!idTrim) return null
  if (idTrim.includes('@')) return idTrim.toLowerCase()

  const { data, error } = await supabase
    .from('pengguna')
    .select('email,status_akun')
    .ilike('nim_nip', idTrim)
    .maybeSingle()

  if (error || !data || data.status_akun !== 'aktif') return null
  return data.email
}

export async function loginWithSupabase(identifier, password) {
  if (!isSupabaseConfigured || !supabase) {
    return {
      ok: false,
      message: 'Konfigurasi Supabase (.env) belum tersedia. Hubungi administrator sistem LabEquip.'
    }
  }

  const idTrim = sanitizeIdentifier(identifier)
  if (!idTrim || !password) {
    return { ok: false, message: 'Mohon masukkan NIM/Email dan Kata Sandi akun Anda.' }
  }

  try {
    // 1. Autentikasi utama melalui Supabase Auth (JWT terverifikasi server)
    const resolvedEmail = await resolveEmailForIdentifier(idTrim)
    if (resolvedEmail) {
      const { data: authData, error: authErr } = await supabase.auth.signInWithPassword({
        email: resolvedEmail,
        password
      })

      if (!authErr && authData?.user) {
        const verifiedProfile = await fetchActiveUserProfileByEmail(authData.user.email)
        if (!verifiedProfile) {
          await supabase.auth.signOut({ scope: 'local' })
          return { ok: false, message: 'Akun belum terdaftar aktif pada data pengguna laboratorium.' }
        }
        return { ok: true, role: verifiedProfile.role, auth: verifiedProfile }
      }
    }

    // 2. Cadangan verifikasi hash kata sandi di server database (RPC pgcrypto, tanpa ekspos hash ke klien)
    const { data: rpcData, error: rpcErr } = await supabase.rpc('verifikasi_login_labequip', {
      p_identifier: idTrim,
      p_password: password
    })

    if (!rpcErr && rpcData) {
      const row = Array.isArray(rpcData) ? rpcData[0] : rpcData
      if (row && row.id_pengguna && row.status_akun === 'aktif') {
        const peranName = row.nama_peran || (await fetchRoleName(row.id_peran))
        const verifiedProfile = buildVerifiedAuth(row, peranName, 'supabase_rpc')
        return { ok: true, role: verifiedProfile.role, auth: verifiedProfile }
      }
    }

    return { ok: false, message: 'NIM / Email atau Kata Sandi tidak sesuai. Periksa kembali akun Anda.' }
  } catch {
    return { ok: false, message: 'Gagal terhubung ke layanan autentikasi Supabase.' }
  }
}

export async function restoreVerifiedSession() {
  // Bersihkan kunci localStorage lama agar data sesi klien tidak dapat dipakai untuk spoofing
  try {
    localStorage.removeItem('labequip.v1')
  } catch {}

  if (!isSupabaseConfigured || !supabase) return null

  try {
    const { data: sessionRes } = await supabase.auth.getSession()
    if (!sessionRes?.session) return null

    // Validasi tanda tangan JWT ke server Supabase Auth (bukan hanya membaca token lokal)
    const { data: userRes, error: userErr } = await supabase.auth.getUser()
    if (userErr || !userRes?.user?.email) {
      await supabase.auth.signOut({ scope: 'local' })
      return null
    }

    const verifiedProfile = await fetchActiveUserProfileByEmail(userRes.user.email)
    if (!verifiedProfile) {
      await supabase.auth.signOut({ scope: 'local' })
      return null
    }

    return verifiedProfile
  } catch {
    return null
  }
}

export async function verifyRoleAccess(auth, allowedPeranIds = [1, 2, 3, 4]) {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, message: 'Koneksi Supabase tidak tersedia.' }
  }
  if (!auth?.verified || !auth?.id_pengguna) {
    return { ok: false, message: 'Sesi login tidak valid. Silakan login kembali.' }
  }

  // Jika login melalui Supabase Auth, validasi ulang JWT ke server Auth
  if (auth.authSource === 'supabase_auth') {
    const { data: userRes, error: userErr } = await supabase.auth.getUser()
    if (userErr || !userRes?.user?.email || userRes.user.email.toLowerCase() !== String(auth.email || '').toLowerCase()) {
      return { ok: false, message: 'Sesi autentikasi tidak valid atau telah kedaluwarsa.' }
    }
  }

  // Validasi peran otoritatif langsung dari tabel pengguna di Supabase
  const { data: dbUser, error: dbErr } = await supabase
    .from('pengguna')
    .select(SAFE_USER_COLS)
    .eq('id_pengguna', auth.id_pengguna)
    .maybeSingle()

  if (dbErr || !dbUser || dbUser.status_akun !== 'aktif') {
    return { ok: false, message: 'Akun tidak aktif atau tidak ditemukan di database.' }
  }

  const actualPeran = Number(dbUser.id_peran)
  if (!allowedPeranIds.includes(actualPeran)) {
    return { ok: false, message: 'Akses ditolak: peran Anda tidak memiliki izin untuk tindakan ini.' }
  }

  return { ok: true, user: dbUser }
}

export async function logoutFromSupabase() {
  if (!isSupabaseConfigured || !supabase) return
  try {
    await supabase.auth.signOut()
  } catch {}
}
