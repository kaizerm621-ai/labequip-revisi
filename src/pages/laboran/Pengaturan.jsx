import {useState} from 'react'
import {Save,Building2,ShieldCheck,Palette,Bell,Check} from 'lucide-react'
import {Btn,Card,PageHead,Field,cx} from '../../components/ui.jsx'

const Sec=({t,d,icon:Icon,children})=>(
  <Card className="p-4 sm:p-5 mb-4 bg-white border border-line/70">
    <div className="flex items-center gap-2 mb-1">
      {Icon&&<Icon size={17} className="text-plum-700"/>}
      <h2 className="font-bold text-[1.0625rem] text-plum-900">{t}</h2>
    </div>
    <p className="text-xs font-medium text-plum-500 mb-4">{d}</p>
    {children}
  </Card>
)

export default function Pengaturan({store:{s,up,toast}}){
  const [f,setF]=useState(s.settings||{})
  const [errors,setErrors]=useState({})

  const ch=(k,v)=>{
    setF(prev=>({...prev,[k]:v}))
    if(errors[k]) setErrors(prev=>({...prev,[k]:''}))
  }

  const validateTariff=(rawValue,label)=>{
    if(rawValue===''||rawValue===null||rawValue===undefined){
      return `${label} wajib diisi (minimal Rp 0).`
    }
    const num=Number(rawValue)
    if(Number.isNaN(num)||!Number.isFinite(num)){
      return `${label} harus berupa angka yang valid.`
    }
    if(num<0){
      return `${label} tidak boleh bernilai negatif.`
    }
    return ''
  }

  const handleSave=()=>{
    const newErrors={}
    const lateErr=validateTariff(f.fineLate,'Tarif denda keterlambatan')
    const lostErr=validateTariff(f.fineLost,'Kompensasi hilang / rusak')
    if(lateErr) newErrors.fineLate=lateErr
    if(lostErr) newErrors.fineLost=lostErr

    if(Object.keys(newErrors).length>0){
      setErrors(newErrors)
      if(toast) toast('Tarif denda tidak valid atau bernilai negatif. Perubahan tidak disimpan.', 'bad', 'Validasi Gagal')
      return
    }

    setErrors({})
    const normalized={
      ...f,
      fineLate:Math.trunc(Number(f.fineLate)),
      fineLost:Math.trunc(Number(f.fineLost))
    }
    setF(normalized)
    up('settings',normalized)
    if(toast) toast('Perubahan pengaturan laboratorium berhasil disimpan.', 'ok', 'Pengaturan Disimpan')
  }

  return(
    <>
      <PageHead
        title="PENGATURAN SISTEM & AKUN"
        sub="Kelola identitas laboratorium, ketentuan durasi peminjaman SOP, besaran denda keterlambatan/kerusakan, dan preferensi notifikasi"
        action={
          <Btn onClick={handleSave} className="shadow-sm">
            <Save size={15}/> Simpan Pengaturan
          </Btn>
        }
      />

      {/* Profil Laboratorium */}
      <Sec
        t="Profil & Identitas Laboratorium"
        d="Informasi unit penanggung jawab yang tercetak pada tiket QR dan berita acara"
        icon={Building2}
      >
        <div className="grid md:grid-cols-2 gap-x-6">
          <Field
            label="Nama Lengkap / Kelompok Laboran"
            value={f.name||''}
            onChange={e=>ch('name',e.target.value)}
          />
          <Field
            label="Unit Kerja / Laboratorium"
            value={f.unit||''}
            onChange={e=>ch('unit',e.target.value)}
          />
          <Field
            label="Email Resmi Pelayanan Laboratorium"
            type="email"
            value={f.email||''}
            onChange={e=>ch('email',e.target.value)}
            className="md:col-span-2"
          />
        </div>
      </Sec>

      {/* Aturan Peminjaman & SOP Denda */}
      <Sec
        t="Ketentuan SOP Peminjaman & Tarif Denda"
        d="Konfigurasi batas maksimal peminjaman, tarif denda keterlambatan per hari, dan kompensasi alat hilang"
        icon={ShieldCheck}
      >
        <div className="grid md:grid-cols-3 gap-x-6">
          <Field
            label="Durasi Maksimal Peminjaman Aset"
            value={f.maxDays||'7 Hari'}
            onChange={e=>ch('maxDays',e.target.value)}
            helper="Sesuai SOP praktikum kampus"
          />
          <Field
            label="Tarif Denda Keterlambatan (Rp / hari)"
            type="number"
            min="0"
            value={f.fineLate ?? ''}
            onChange={e=>{
              const val=e.target.value
              ch('fineLate',val)
              const err=validateTariff(val,'Tarif denda keterlambatan')
              setErrors(prev=>({...prev,fineLate:err}))
            }}
            error={errors.fineLate}
          />
          <Field
            label="Kompensasi Hilang / Rusak (Rp / unit)"
            type="number"
            min="0"
            value={f.fineLost ?? ''}
            onChange={e=>{
              const val=e.target.value
              ch('fineLost',val)
              const err=validateTariff(val,'Kompensasi hilang / rusak')
              setErrors(prev=>({...prev,fineLost:err}))
            }}
            error={errors.fineLost}
          />
        </div>

        <div className="pt-3 border-t border-line/50 mt-2">
          <label className="flex items-center gap-3 text-xs font-bold text-plum-800 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={Boolean(f.autoValidate)}
              onChange={e=>ch('autoValidate',e.target.checked)}
              className="rounded text-plum-700 focus:ring-0 border-line cursor-pointer w-4 h-4"
            />
            <span>Validasi Otomatis Batas Stok & Tanggungan Denda Mahasiswa</span>
          </label>
        </div>
      </Sec>

      {/* Preferensi Sistem & Notifikasi */}
      <Sec
        t="Preferensi Tampilan & Notifikasi"
        d="Kustomisasi tampilan portal dan pengaturan pengingat otomatis"
        icon={Palette}
      >
        <div className="mb-4">
          <p className="text-xs font-bold text-plum-700 mb-2">Tema Antarmuka</p>
          <div className="flex gap-2">
            {['Terang','Gelap','Ikuti Sistem'].map(t=>(
              <button
                key={t}
                type="button"
                onClick={()=>ch('theme',t)}
                className={cx(
                  'rounded-full px-4 py-2 text-xs font-bold transition-all duration-150 cursor-pointer active:scale-[0.98] select-none',
                  f.theme===t
                    ?'bg-plum-800 text-white shadow-xs hover:bg-plum-900 hover:text-white border border-transparent'
                    :'bg-white text-plum-800 border border-line/80 hover:bg-panel hover:text-plum-900 hover:border-plum-400/60'
                )}
              >
                {t}
              </button>
            ))}
          </div>
        </div>

        <div className="pt-3 border-t border-line/50">
          <label className="flex items-center gap-3 text-xs font-bold text-plum-800 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={Boolean(f.notif)}
              onChange={e=>ch('notif',e.target.checked)}
              className="rounded text-plum-700 focus:ring-0 border-line cursor-pointer w-4 h-4"
            />
            <span>Aktifkan Notifikasi Pengingat Jatuh Tempo (H-1 sebelum tenggat loket)</span>
          </label>
        </div>
      </Sec>
    </>
  )
}
