import {useState, useEffect} from 'react'
import {
  GraduationCap,User,Lock,Eye,EyeOff,
  Boxes,QrCode,Clock,Wrench,ArrowRight,
  MapPin,Calendar,Mail
} from 'lucide-react'
import {cx} from '../../components/ui.jsx'

/*
  Token warna dashboard LabEquip (tailwind.config.js):
  ─ canvas   #f8f4ee  → latar halaman utama
  ─ side     #f4f0f3  → latar sidebar
  ─ panel    #ede6ee  → permukaan card/panel
  ─ line     #e2d7e3  → border tipis
  ─ input    #efe7ee  → latar input
  ─ plum-900 #221824  → teks/judul gelap, tombol utama
  ─ plum-800 #382d3c  → elemen sekunder gelap
  ─ plum-600 #584b59  → aksen mid / teks sekunder aktif
  ─ plum-500 #6b5d6c  → icon muted
  ─ plum-400 #7d737f  → teks muted

  Kredensial demo:
  ─ Mahasiswa: user 'H0724517' | pass '123'
  ─ Laboran  : user 'laboran'  | pass '123'
*/
const CREDS={
  mahasiswa:{
    identifiers:['H0724517','agussalim@student.unsulbar.ac.id'],
    password:'123'
  },
  laboran:{
    identifiers:['laboran','laboran.pti@unsulbar.ac.id','LAB-PTI-01'],
    password:'123'
  }
}

export default function Login({store,onSuccess}){
  const {authenticate,login,s,toast}=store||{}

  useEffect(()=>{
    window.scrollTo(0,0)
  },[])

  const [identifier,setIdentifier]=useState('')
  const [password,setPassword]=useState('')
  const [showPass,setShowPass]=useState(false)
  const [errors,setErrors]=useState({})
  const [loading,setLoading]=useState(false)

  const detectRole=(id,pass)=>{
    const low=id.trim().toLowerCase()
    if(CREDS.mahasiswa.identifiers.some(c=>c.toLowerCase()===low)&&pass===CREDS.mahasiswa.password) return 'mahasiswa'
    if(CREDS.laboran.identifiers.some(c=>c.toLowerCase()===low)&&pass===CREDS.laboran.password)   return 'laboran'
    return null
  }

  const handleLogin=async(e)=>{
    if(e) e.preventDefault()
    const newErrors={}
    if(!identifier.trim()) newErrors.identifier='Mohon masukkan NIM atau Email akun Anda.'
    if(!password)          newErrors.password  ='Mohon masukkan kata sandi akun Anda.'

    if(Object.keys(newErrors).length>0){
      setErrors(newErrors)
      if(toast) toast('Periksa kembali NIM / Email dan Kata Sandi Anda.','bad','Validasi Gagal')
      return
    }

    setErrors({})
    setLoading(true)

    try{
      if(authenticate){
        const res=await authenticate(identifier,password)
        setLoading(false)
        if(!res?.ok){
          setErrors({form:res?.message||'NIM / Email atau Kata Sandi tidak sesuai. Periksa kembali akun Anda.'})
          if(toast) toast('NIM / Email atau Kata Sandi tidak sesuai.','bad','Login Gagal')
          return
        }
        if(res.role==='mahasiswa'){
          if(toast) toast(`Selamat datang, ${res.auth?.name||'Mahasiswa'}!`,'ok','Login Berhasil')
          if(onSuccess) onSuccess('mahasiswa')
        }else{
          if(toast) toast('Selamat datang, Laboran! Anda masuk ke Portal Manajemen Lab.','ok','Login Berhasil')
          if(onSuccess) onSuccess('laboran')
        }
        return
      }

      setLoading(false)
      const role=detectRole(identifier,password)
      if(!role){
        setErrors({form:'NIM / Email atau Kata Sandi tidak sesuai. Periksa kembali akun Anda.'})
        if(toast) toast('NIM / Email atau Kata Sandi tidak sesuai.','bad','Login Gagal')
        return
      }
      const student=s?.student||{name:'Agussalim',nim:'H0724517',avatar:'AG'}
      if(role==='mahasiswa'){
        if(login) login({role:'mahasiswa',name:student.name,nim:student.nim,identifier:identifier.trim(),loggedAt:new Date().toISOString()})
        if(toast) toast(`Selamat datang, ${student.name}!`,'ok','Login Berhasil')
        if(onSuccess) onSuccess('mahasiswa')
      }else{
        if(login) login({role:'laboran',name:'Kelompok 2',nip:'LAB-PTI-01',identifier:identifier.trim(),loggedAt:new Date().toISOString()})
        if(toast) toast('Selamat datang, Laboran! Anda masuk ke Portal Manajemen Lab.','ok','Login Berhasil')
        if(onSuccess) onSuccess('laboran')
      }
    }catch{
      setLoading(false)
      setErrors({form:'Terjadi kendala saat memproses login. Silakan coba kembali.'})
    }
  }

  const features=[
    {icon:Boxes, title:'Cek Stok Alat',          desc:'Pantau ketersediaan multimeter, oscilloscope, router, & mikrokontroler di rak laboratorium.'},
    {icon:QrCode,title:'Peminjaman & Tiket QR',   desc:'Alur pengajuan mandiri dan verifikasi serah-terima fisik cepat via tiket QR digital.'},
    {icon:Clock, title:'Pantau Status & Tenggat', desc:'Hitung mundur jadwal pengembalian real-time dan transparansi denda keterlambatan.'},
    {icon:Wrench,title:'Laporan Kendala',          desc:'Laporkan alat rusak atau komponen bermasalah langsung ke asisten lab untuk penanganan.'}
  ]

  /* ─────────────── FOCUS CLASS ─────────────── */
  const focusRing='focus:border-plum-600 focus:ring-2 focus:ring-plum-600/15 focus:bg-white'
  const inputBase ='w-full border rounded-xl text-sm font-medium outline-none transition-all duration-150 text-plum-900 placeholder:text-plum-400 min-h-[44px]'

  return(
    /* Latar seluruh halaman = canvas LabEquip */
    <div className="min-h-screen w-full flex flex-col lg:flex-row font-sans bg-canvas selection:bg-plum-900 selection:text-panel">

      {/* ═══════════════════════════════════════════════════════
          KOLOM KIRI — plum-900 gelap, aksen panel/line LabEquip (order-2 di mobile agar form tampil pertama)
          ═══════════════════════════════════════════════════════ */}
      <div className="order-2 lg:order-1 relative w-full lg:w-[48%] xl:w-[45%] bg-plum-900 text-white flex flex-col justify-between p-6 sm:p-10 lg:p-14 overflow-hidden">

        <div className="relative z-10">

          {/* Logo + Institusi */}
          <div className="flex items-center gap-3.5 mb-7">
            {/* Logo kotak — gunakan panel (lavender terang) supaya tetap dalam palet */}
            <div className="w-12 h-12 rounded-2xl bg-panel text-plum-900 grid place-items-center font-black text-2xl shadow-md">
              L
            </div>
            <div>
              <span className="text-xl sm:text-2xl font-black tracking-tight text-white block leading-tight">
                LabEquip PTI
              </span>
              <span className="text-xs font-semibold text-plum-400 tracking-wider uppercase">
                Universitas Sulawesi Barat
              </span>
            </div>
          </div>

          {/* Judul Utama: 40px mobile-sm → clamp ke h1 skala LabEquip */}
          <h1 className="text-[2rem] sm:text-[2.5rem] font-black tracking-tight leading-[1.15] text-white">
            Selamat datang di{' '}
            {/* Aksen judul = panel (lavender terang, cukup kontras di atas plum-900) */}
            <span className="text-panel">LabEquip</span>
          </h1>

          <p className="text-[0.9375rem] font-semibold text-plum-300 mt-2 tracking-wide leading-[1.4]">
            Pendidikan Teknologi Informasi — Universitas Sulawesi Barat
          </p>

          {/* Garis pemisah — plum-600 (aksen mid) */}
          <div className="w-20 h-[3px] rounded-full bg-plum-600 my-5" />

          <p className="text-xs sm:text-sm text-plum-400 leading-relaxed max-w-sm">
            Sistem layanan mandiri peminjaman alat praktikum, pengecekan ketersediaan stok fisik di rak laboratorium, dan pencatatan riwayat pengembalian terintegrasi untuk civitas akademika PTI Unsulbar.
          </p>

          {/* Daftar Poin Fitur */}
          <div className="mt-8 space-y-4">
            {features.map((item,idx)=>{
              const Icon=item.icon
              return(
                <div key={idx} className="flex items-start gap-3.5 group">
                  {/* Ikon pakai plum-800 (sedikit lebih terang dari latar) */}
                  <div className="w-9 h-9 rounded-xl bg-plum-800 border border-line/30 flex items-center justify-center text-plum-300 shrink-0 mt-0.5 group-hover:bg-panel group-hover:text-plum-900 transition-colors duration-150">
                    <Icon size={18}/>
                  </div>
                  <div>
                    <p className="text-xs sm:text-sm font-bold text-white">{item.title}</p>
                    <p className="text-xs text-plum-400 leading-snug mt-0.5">{item.desc}</p>
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        {/* Footer kiri */}
        <div className="relative z-10 pt-8 mt-8 border-t border-line/20 flex items-center justify-between text-xs text-plum-400">
          <span>Laboratorium Terpadu PTI — FKIP Unsulbar</span>
          <span className="font-mono text-plum-300 font-semibold">v1.2</span>
        </div>

        {/* Dekorasi gelombang bawah — plum-800 dan plum-700 agar tetap satu palet */}
        <div className="absolute -bottom-10 -right-10 w-64 h-64 rounded-full bg-plum-800/60 blur-3xl pointer-events-none"/>
        <svg
          className="absolute bottom-0 left-0 right-0 w-full h-28 pointer-events-none z-0"
          viewBox="0 0 600 120" preserveAspectRatio="none"
        >
          {/* plum-800 #382d3c */}
          <path fill="#382d3c" opacity="0.95" d="M0,55 C160,120 380,10 600,70 L600,120 L0,120 Z"/>
          {/* plum-700 #46384a */}
          <path fill="#46384a" opacity="0.7"  d="M0,80 C200,40 420,110 600,60 L600,120 L0,120 Z"/>
        </svg>
      </div>

      {/* ═══════════════════════════════════════════════════════
          KOLOM KANAN — canvas (krim hangat), kartu putih bersih (order-1 di mobile agar langsung tampak di layar pertama)
          ═══════════════════════════════════════════════════════ */}
      <div className="order-1 lg:order-2 w-full lg:w-[52%] xl:w-[55%] flex flex-col justify-between p-4 sm:p-8 lg:p-12 xl:p-14">

        {/* Kartu Form Login */}
        <div className="w-full max-w-[420px] mx-auto my-auto py-2 sm:py-4">
          <div className="bg-white rounded-card shadow-soft border border-line p-6 sm:p-9">

            {/* Ikon di atas judul */}
            <div className="w-14 h-14 rounded-2xl bg-plum-900 text-panel flex items-center justify-center mx-auto mb-5 shadow-md">
              <GraduationCap size={30}/>
            </div>

            <div className="text-center mb-5">
              <h2 className="text-[1.375rem] font-extrabold text-plum-900 tracking-tight leading-[1.25]">Login ke LabEquip</h2>
              <p className="text-xs text-plum-500 font-medium mt-1 leading-[1.45]">
                Masukkan NIM / NIDN atau Email dan Kata Sandi akun PTI Anda.
              </p>
            </div>

            <form onSubmit={handleLogin} className="space-y-4" noValidate>

              {/* Error Global */}
              {errors.form&&(
                <div className="text-xs font-semibold text-bad bg-red-50 border border-red-200 rounded-xl px-3.5 py-2.5 animate-shake">
                  {errors.form}
                </div>
              )}

              {/* Field NIM / Email */}
              <div>
                <label className="block text-xs font-bold text-plum-900 mb-1.5">
                  Username / NIM atau Email
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-plum-400">
                    <User size={16}/>
                  </div>
                  <input
                    type="text"
                    value={identifier}
                    onChange={e=>{setIdentifier(e.target.value);setErrors(p=>({...p,identifier:'',form:''}))}}
                    placeholder="NIM, NIDN, atau Email akun Anda"
                    autoComplete="username"
                    className={cx(
                      inputBase,'pl-10 pr-4 py-2.5 bg-input',
                      errors.identifier
                        ?'border-bad/60 bg-red-50/40 focus:border-bad animate-shake'
                        :`border-line ${focusRing}`
                    )}
                  />
                </div>
                {errors.identifier&&(
                  <p className="text-xs font-semibold text-bad mt-1 animate-shake">{errors.identifier}</p>
                )}
              </div>

              {/* Field Kata Sandi */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-bold text-plum-900">Kata Sandi</label>
                  <button
                    type="button"
                    onClick={()=>{ if(toast) toast('Hubungi Teknisi Lab PTI untuk reset kata sandi akun Anda.','info','Lupa Sandi') }}
                    className="text-xs font-semibold text-plum-600 hover:text-plum-900 hover:underline cursor-pointer transition-colors duration-120 py-1"
                  >
                    Lupa password?
                  </button>
                </div>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-plum-400">
                    <Lock size={16}/>
                  </div>
                  <input
                    type={showPass?'text':'password'}
                    value={password}
                    onChange={e=>{setPassword(e.target.value);setErrors(p=>({...p,password:'',form:''}))}}
                    placeholder="Masukkan kata sandi akun"
                    autoComplete="current-password"
                    className={cx(
                      inputBase,'pl-10 pr-11 py-2.5 bg-input',
                      errors.password
                        ?'border-bad/60 bg-red-50/40 focus:border-bad animate-shake'
                        :`border-line ${focusRing}`
                    )}
                  />
                  <button
                    type="button"
                    onClick={()=>setShowPass(!showPass)}
                    className="absolute inset-y-0 right-0 w-11 h-11 flex items-center justify-center text-plum-400 hover:text-plum-600 cursor-pointer transition-colors duration-150"
                    aria-label="Tampilkan atau sembunyikan kata sandi"
                  >
                    {showPass?<EyeOff size={16}/>:<Eye size={16}/>}
                  </button>
                </div>
                {errors.password&&(
                  <p className="text-xs font-semibold text-bad mt-1 animate-shake">{errors.password}</p>
                )}
              </div>

              {/* Tombol Login — plum-900 persis seperti tombol aktif di sidebar/nav */}
              <button
                type="submit"
                disabled={loading}
                className="w-full mt-2 py-3 px-4 min-h-[44px] rounded-xl bg-plum-900 hover:bg-plum-800 text-white text-sm font-bold transition-all duration-150 cursor-pointer active:scale-[0.98] shadow-soft flex items-center justify-center gap-2 disabled:opacity-60"
              >
                {loading?(
                  <span>Memproses Login...</span>
                ):(
                  <>
                    <span>Login</span>
                    <ArrowRight size={16}/>
                  </>
                )}
              </button>
            </form>

            {/* Bantuan */}
            <p className="text-center text-xs text-plum-400 mt-5">
              Kendala akun? Hubungi{' '}
              <span className="font-semibold text-plum-600">Asisten atau Teknisi Lab PTI</span>
            </p>
          </div>
        </div>

        {/* ═══ 3 BLOK INFO HORIZONTAL + HAK CIPTA ═══ */}
        <div className="w-full max-w-4xl mx-auto pt-5 mt-2 border-t border-line">
          <div className="grid sm:grid-cols-3 gap-3 mb-4">

            {/* Blok Lokasi */}
            <div className="bg-white p-3.5 rounded-[20px] border border-line shadow-soft flex items-start gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-panel text-plum-600 flex items-center justify-center shrink-0 mt-0.5">
                <MapPin size={16}/>
              </div>
              <div>
                <p className="text-xs font-bold text-plum-900">Lokasi Laboratorium</p>
                <p className="text-xs text-plum-500 leading-snug mt-0.5">
                  Lab Terpadu PTI, Gedung Lab Lantai 2, Kampus Padhang-Padhang
                </p>
              </div>
            </div>

            {/* Blok Layanan */}
            <div className="bg-white p-3.5 rounded-[20px] border border-line shadow-soft flex items-start gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-panel text-plum-600 flex items-center justify-center shrink-0 mt-0.5">
                <Calendar size={16}/>
              </div>
              <div>
                <p className="text-xs font-bold text-plum-900">Layanan Peminjaman</p>
                <p className="text-xs text-plum-500 leading-snug mt-0.5">
                  Senin – Jumat: 08.00 – 16.00 WITA (Loket Serah Terima Alat)
                </p>
              </div>
            </div>

            {/* Blok Kontak */}
            <div className="bg-white p-3.5 rounded-[20px] border border-line shadow-soft flex items-start gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-panel text-plum-600 flex items-center justify-center shrink-0 mt-0.5">
                <Mail size={16}/>
              </div>
              <div>
                <p className="text-xs font-bold text-plum-900">Pusat Bantuan</p>
                <p className="text-xs text-plum-500 leading-snug mt-0.5">
                  lab.pti@unsulbar.ac.id • Asisten Lab & Dosen Pembina
                </p>
              </div>
            </div>

          </div>

          <p className="text-center text-xs text-plum-400 font-medium py-1">
            © 2026 LabEquip • Pendidikan Teknologi Informasi — Universitas Sulawesi Barat
          </p>
        </div>

      </div>
    </div>
  )
}
