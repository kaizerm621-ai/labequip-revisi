import {useState} from 'react'
import {Plus,MapPin,QrCode,Boxes,Layers,Wrench,RotateCcw} from 'lucide-react'
import {Card,Badge,Btn,SearchBox,Tabs,PageHead,Pager,Modal,Field,EmptyState,SafeImage} from '../../components/ui.jsx'

const cats=['Semua','Alat Ukur','Mikrokontroler','Jaringan','Komputer & Proyektor']
const tone={Tersedia:'ok',Terbatas:'warn',Dipinjam:'bad',Perbaikan:'mute'}

export default function Katalog({store:{s,up,toast},go}){
  const [q,setQ]=useState('')
  const [cat,setCat]=useState('Semua')
  const [add,setAdd]=useState(false)
  const [qrAsset,setQrAsset]=useState(null)
  const [form,setForm]=useState({name:'',code:'',loc:'',cat:'Alat Ukur',stock:1,spec:''})
  const [errors,setErrors]=useState({})

  const list=(s.assets||[]).filter(a=>
    (cat==='Semua'||a.cat===cat)&&
    (a.name+a.code+a.cat+a.loc).toLowerCase().includes(q.toLowerCase())
  )

  const handleSave=()=>{
    const newErrors={}
    if(!form.name.trim()) newErrors.name='Nama alat wajib diisi.'
    if(!form.code.trim()) newErrors.code='Kode aset unik wajib diisi (misal: ELK-OSC-002).'
    if(!form.loc.trim()) newErrors.loc='Lokasi penyimpanan / rak wajib diisi.'
    const stockNum=parseInt(form.stock,10)
    if(isNaN(stockNum)||stockNum<0) newErrors.stock='Jumlah stok tidak valid.'

    if(Object.keys(newErrors).length>0){
      setErrors(newErrors)
      if(toast) toast('Mohon lengkapi semua field bertanda wajib.', 'bad', 'Validasi Gagal')
      return
    }

    setErrors({})
    const newAsset={
      code:form.code.trim().toUpperCase(),
      name:form.name.trim(),
      cat:form.cat,
      loc:form.loc.trim(),
      stock:stockNum,
      cond:'Baik',
      st:stockNum>3?'Tersedia':stockNum>0?'Terbatas':'Dipinjam',
      spec:form.spec.trim()||'Spesifikasi standar laboratorium.',
      accessories:['Kabel Power Standard','Buku Petunjuk'],
      rules:'Patuhi SOP keselamatan kerja laboratorium.',
      img:`/img/${form.code.trim().toUpperCase()}.jpg`
    }

    up('assets',a=>[newAsset,...(a||[])])
    if(toast) toast(`Aset ${newAsset.name} (${newAsset.code}) berhasil ditambahkan.`, 'ok', 'Aset Tersimpan')

    setAdd(false)
    setForm({name:'',code:'',loc:'',cat:'Alat Ukur',stock:1,spec:''})
  }

  const handleResetFilter=()=>{
    setQ('')
    setCat('Semua')
  }

  return(
    <>
      <PageHead
        title="KATALOG ALAT LABORATORIUM"
        sub="Kelola data aset terpusat, kode QR unik, lokasi penyimpanan rak, dan pemantauan stok fisik real-time"
        action={
          <Btn onClick={()=>setAdd(true)}>
            <Plus size={15}/> Tambah Aset Baru
          </Btn>
        }
      />

      {/* Search and Category Filter */}
      <div className="flex flex-wrap gap-4 items-center justify-between mb-6 bg-white p-4 rounded-card border border-line/70">
        <SearchBox
          value={q}
          onChange={setQ}
          ariaLabel="Cari katalog aset laboratorium"
          ph="Cari nama alat, kode aset, rak..."
        />
        <Tabs
          value={cat}
          onChange={setCat}
          items={cats.map(c=>[c,c==='Semua'?`Semua (${(s.assets||[]).length})`:c])}
        />
      </div>

      {/* Grid Cards */}
      <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-6">
        {list.map(a=>{
          const isRepair=a.st==='Perbaikan'
          const isBorrowed=a.st==='Dipinjam'||a.stock===0
          return(
            <Card key={a.code} className="overflow-hidden bg-white border border-line/70 hover:border-plum-400/50 hover:-translate-y-0.5 hover:shadow-md transition-all group flex flex-col justify-between">
              <div>
                {/* Photo with micro-zoom */}
                <div className="relative aspect-[16/10] bg-panel overflow-hidden">
                  <SafeImage
                    src={a.img||`/img/${a.code}.jpg`}
                    alt={a.name}
                    className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-plum-950/40 via-transparent to-transparent opacity-60"/>
                  <span className="absolute left-3 top-3">
                    <Badge className="bg-white/95 text-plum-900 border-white/60 shadow-xs">
                      {a.cat}
                    </Badge>
                  </span>
                  <span className="absolute right-3 top-3">
                    <Badge t={tone[a.st]}>
                      {isRepair?'Dalam Perbaikan':isBorrowed?'0 Tersedia':`${a.stock} Unit Tersedia`}
                    </Badge>
                  </span>
                </div>

                <div className="p-5">
                  <div className="flex justify-between items-center text-xs mb-2">
                    <span className="font-mono font-bold text-plum-700 bg-panel px-2.5 py-0.5 rounded-md border border-line/50">
                      {a.code}
                    </span>
                    <span className="font-semibold text-plum-600">
                      Kondisi: <b className="text-plum-900">{a.cond}</b>
                    </span>
                  </div>

                  <h3 className="font-extrabold text-base text-plum-900 leading-snug group-hover:text-plum-700 transition">
                    {a.name}
                  </h3>
                  <p className="flex items-center gap-1.5 text-xs font-medium text-plum-500 mt-1.5">
                    <MapPin size={13} className="shrink-0 text-plum-400"/>
                    <span className="truncate">{a.loc}</span>
                  </p>

                  {a.spec&&(
                    <p className="text-xs text-plum-600 mt-3 line-clamp-2 leading-relaxed bg-canvas p-2.5 rounded-xl border border-line/50">
                      {a.spec}
                    </p>
                  )}
                </div>
              </div>

              <div className="p-5 pt-0">
                <div className="pt-3 border-t border-line/50 flex gap-2">
                  <Btn
                    className="flex-1 text-xs min-h-[44px] py-2"
                    v={isRepair?'ghost':'dark'}
                    onClick={()=>go(isRepair?'laporan':'peminjaman')}
                  >
                    {isRepair?'Lihat Laporan Servis':'Kelola Peminjaman'}
                  </Btn>
                  <Btn
                    v="ghost"
                    aria-label="QR Aset"
                    onClick={()=>setQrAsset(a)}
                    className="px-3.5 min-h-[44px]"
                    title="Buka QR Label Aset"
                  >
                    <QrCode size={16}/>
                  </Btn>
                </div>
              </div>
            </Card>
          )
        })}
      </div>

      {list.length===0&&(
        <EmptyState
          title="Tidak ada aset yang cocok"
          desc="Tidak ditemukan peralatan laboratorium dengan kata kunci atau filter yang Anda pilih."
          onReset={handleResetFilter}
          resetText="Bersihkan Filter & Pencarian"
        />
      )}

      <Pager text={`Menampilkan 1–${list.length} dari ${(s.assets||[]).length} aset laboratorium`}/>

      {/* MODAL TAMBAH ASET */}
      {add&&(
        <Modal
          title="Tambah Aset Laboratorium Baru"
          onClose={()=>setAdd(false)}
          maxWidth="max-w-lg"
        >
          <div className="space-y-4">
            <Field
              label="Nama Alat Praktikum"
              placeholder="Contoh: Digital Storage Oscilloscope"
              value={form.name}
              onChange={e=>{
                setForm({...form,name:e.target.value})
                if(errors.name) setErrors({...errors,name:''})
              }}
              error={errors.name}
            />

            <div className="grid sm:grid-cols-2 gap-3">
              <Field
                label="Kode Aset Unik"
                placeholder="ELK-OSC-002"
                value={form.code}
                onChange={e=>{
                  setForm({...form,code:e.target.value})
                  if(errors.code) setErrors({...errors,code:''})
                }}
                error={errors.code}
                helper="Gunakan format KATEGORI-KODE"
              />

              <Field
                label="Jumlah Stok Fisik"
                type="number"
                min="0"
                value={form.stock}
                onChange={e=>{
                  setForm({...form,stock:e.target.value})
                  if(errors.stock) setErrors({...errors,stock:''})
                }}
                error={errors.stock}
              />
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <label className="block text-xs font-bold text-plum-700">
                Kategori Alat
                <select
                  value={form.cat}
                  onChange={e=>setForm({...form,cat:e.target.value})}
                  className="mt-1 w-full rounded-xl border border-line bg-white px-3.5 py-2 text-sm font-medium outline-none text-plum-900 focus:border-plum-600 transition"
                >
                  {cats.slice(1).map(c=>(
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </label>

              <Field
                label="Lokasi Penyimpanan / Rak"
                placeholder="Lab Instrumentasi • Rak B-03"
                value={form.loc}
                onChange={e=>{
                  setForm({...form,loc:e.target.value})
                  if(errors.loc) setErrors({...errors,loc:''})
                }}
                error={errors.loc}
              />
            </div>

            <label className="block text-xs font-bold text-plum-700">
              Spesifikasi Teknis Singkat
              <textarea
                rows="2"
                value={form.spec}
                onChange={e=>setForm({...form,spec:e.target.value})}
                placeholder="Rentang pengukuran, bandwidth, kapasitas daya, atau resolusi..."
                className="mt-1 w-full rounded-xl border border-line bg-white p-3 text-sm font-medium outline-none text-plum-900 focus:border-plum-600 transition placeholder:text-plum-400"
              />
            </label>

            <div className="flex gap-3 pt-3 border-t border-line/50">
              <Btn v="ghost" className="flex-1" onClick={()=>setAdd(false)}>
                Batal
              </Btn>
              <Btn className="flex-1" onClick={handleSave}>
                Simpan Aset Baru
              </Btn>
            </div>
          </div>
        </Modal>
      )}

      {/* MODAL QR CODE LABEL ASET */}
      {qrAsset&&(
        <Modal
          title={`Label QR Aset: ${qrAsset.code}`}
          onClose={()=>setQrAsset(null)}
          maxWidth="max-w-md"
        >
          <div className="space-y-4 text-center">
            <div className="p-5 rounded-2xl bg-white border-2 border-dashed border-plum-300">
              <p className="font-extrabold text-base text-plum-900">{qrAsset.name}</p>
              <p className="font-mono text-xs font-bold text-plum-600 mt-0.5">{qrAsset.code} • {qrAsset.cat}</p>

              <div className="w-48 h-48 mx-auto bg-canvas rounded-2xl border-2 border-plum-600/30 p-3 my-4 grid place-items-center">
                <svg viewBox="0 0 160 160" className="w-full h-full text-plum-900">
                  <rect width="160" height="160" fill="white" rx="6"/>
                  <rect x="12" y="12" width="40" height="40" fill="#2d2232" rx="4"/>
                  <rect x="20" y="20" width="24" height="24" fill="white"/>
                  <rect x="26" y="26" width="12" height="12" fill="#2d2232"/>
                  <rect x="108" y="12" width="40" height="40" fill="#2d2232" rx="4"/>
                  <rect x="116" y="20" width="24" height="24" fill="white"/>
                  <rect x="122" y="26" width="12" height="12" fill="#2d2232"/>
                  <rect x="12" y="108" width="40" height="40" fill="#2d2232" rx="4"/>
                  <rect x="20" y="116" width="24" height="24" fill="white"/>
                  <rect x="26" y="122" width="12" height="12" fill="#2d2232"/>
                  <rect x="64" y="24" width="8" height="20" fill="#2d2232"/>
                  <rect x="80" y="16" width="16" height="8" fill="#2d2232"/>
                  <rect x="72" y="60" width="16" height="16" fill="#2d2232"/>
                  <rect x="24" y="64" width="16" height="8" fill="#2d2232"/>
                  <rect x="112" y="64" width="24" height="8" fill="#2d2232"/>
                  <rect x="60" y="96" width="28" height="8" fill="#2d2232"/>
                  <rect x="100" y="96" width="12" height="20" fill="#2d2232"/>
                  <rect x="124" y="116" width="16" height="16" fill="#2d2232"/>
                  <rect x="68" y="124" width="20" height="12" fill="#2d2232"/>
                </svg>
              </div>

              <p className="text-xs text-plum-600 font-medium">
                Lokasi Rak: <b>{qrAsset.loc}</b> • Kondisi: <b>{qrAsset.cond}</b>
              </p>
            </div>

            <p className="text-xs text-plum-500">
              Cetak label ini dan tempelkan pada kotak instrumen atau rak penyimpanan laboratorium.
            </p>

            <Btn className="w-full" onClick={()=>setQrAsset(null)}>
              Tutup Label QR
            </Btn>
          </div>
        </Modal>
      )}
    </>
  )
}
