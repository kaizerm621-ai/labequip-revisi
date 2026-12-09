import {useCallback,useEffect,useMemo,useState} from 'react'
import {Plus,MapPin,QrCode,Boxes,Layers,Wrench,RotateCcw} from 'lucide-react'
import {Card,Badge,Btn,SearchBox,Tabs,PageHead,Pager,Modal,Field,EmptyState,ToolVisualHeader,CatalogGridSkeleton} from '../../components/ui.jsx'
import {QrCodeBox} from '../../components/QrTools.jsx'

const cats=['Semua','Alat Ukur','Mikrokontroler','Jaringan','Komputer & Proyektor']
const tone={Tersedia:'ok',Terbatas:'warn',Dipinjam:'bad',Perbaikan:'mute'}
const PAGE_SIZE=9

export default function Katalog({store:{s,up,toast,createAssetGroup,dbReady,isLoading},go}){
  const [q,setQ]=useState('')
  const [cat,setCat]=useState('Semua')
  const [page,setPage]=useState(1)
  const [add,setAdd]=useState(false)
  const [submitting,setSubmitting]=useState(false)
  const [qrAsset,setQrAsset]=useState(null)
  const [qrUnitCode,setQrUnitCode]=useState('')
  const [form,setForm]=useState({name:'',code:'',loc:'',cat:'Alat Ukur',stock:1,spec:''})
  const [errors,setErrors]=useState({})

  const list=useMemo(()=>(s.assets||[]).filter(a=>
    (cat==='Semua'||a.cat===cat)&&
    (a.name+a.code+(a.unitCodes||[]).join(' ')+a.cat+a.loc).toLowerCase().includes(q.toLowerCase())
  ),[s.assets,cat,q])

  const pageCount=Math.max(1,Math.ceil(list.length/PAGE_SIZE))
  const safePage=Math.min(page,pageCount)
  const visible=list.slice((safePage-1)*PAGE_SIZE,safePage*PAGE_SIZE)
  const from=list.length===0?0:(safePage-1)*PAGE_SIZE+1
  const to=Math.min(safePage*PAGE_SIZE,list.length)

  useEffect(()=>{
    if(page>pageCount) setPage(pageCount)
  },[page,pageCount])

  const handleSave=async()=>{
    if(submitting) return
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
    setSubmitting(true)
    try{
      if(createAssetGroup){
        const res=await createAssetGroup(form)
        if(!res?.ok) return
      }else{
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
          rules:'Patuhi SOP keselamatan kerja laboratorium.'
        }
        up('assets',a=>[newAsset,...(a||[])])
      }

      if(toast) toast(`Aset ${form.name.trim()} (${form.code.trim().toUpperCase()}) berhasil ditambahkan.`, 'ok', 'Aset Tersimpan')

      setAdd(false)
      setForm({name:'',code:'',loc:'',cat:'Alat Ukur',stock:1,spec:''})
    }finally{
      setSubmitting(false)
    }
  }

  const handleResetFilter=useCallback(()=>{
    setQ('')
    setCat('Semua')
    setPage(1)
  },[])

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
          onChange={(v)=>{setQ(v);setPage(1)}}
          ariaLabel="Cari katalog aset laboratorium"
          ph="Cari nama alat, kode aset, rak..."
        />
        <Tabs
          value={cat}
          onChange={(v)=>{setCat(v);setPage(1)}}
          items={cats.map(c=>[c,c==='Semua'?`Semua (${(s.assets||[]).length})`:c])}
        />
      </div>

      {/* Grid Cards */}
      {(!dbReady || (isLoading && (s.assets||[]).length===0)) ? (
        <CatalogGridSkeleton count={6} />
      ) : (
      <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-5">
        {visible.map(a=>{
          const isRepair=a.st==='Perbaikan'
          const isBorrowed=a.st==='Dipinjam'||a.stock===0
          return(
            <Card key={a.code} className="overflow-hidden bg-white border border-line/70 hover:border-plum-400/50 hover:-translate-y-0.5 hover:shadow-md transition-all group flex flex-col justify-between">
              <div>
                {/* Visual Header Banner (Non-photo) */}
                <ToolVisualHeader asset={a} />

                <div className="p-4 sm:p-5">
                  <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-xs mb-2 min-w-0">
                    <span className="font-semibold text-plum-600 min-w-0 break-words">
                      Kondisi Fisik: <b className="text-plum-900">{a.cond}</b>
                    </span>
                    <span className="font-semibold text-plum-500 min-w-0 break-words">
                      {a.cat}
                    </span>
                  </div>

                  <h3 className="font-extrabold text-[0.9375rem] text-plum-900 leading-snug group-hover:text-plum-700 transition line-clamp-2">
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
                    onClick={()=>{setQrAsset(a);setQrUnitCode(a.code)}}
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
      )}

      {(dbReady && !isLoading) && list.length===0&&(
        <EmptyState
          title="Tidak ada aset yang cocok"
          desc="Tidak ditemukan peralatan laboratorium dengan kata kunci atau filter yang Anda pilih."
          onReset={handleResetFilter}
          resetText="Bersihkan Filter & Pencarian"
        />
      )}

      <Pager
        text={list.length===0?'Tidak ada aset yang ditampilkan':`Menampilkan ${from}–${to} dari ${list.length} aset laboratorium`}
        page={safePage}
        pageSize={PAGE_SIZE}
        total={list.length}
        onPageChange={setPage}
      />

      {/* MODAL TAMBAH ASET */}
      {add&&(
        <Modal
          title="Tambah Aset Laboratorium Baru"
          onClose={()=>setAdd(false)}
          maxWidth="max-w-lg"
          footer={
            <div className="flex gap-3">
              <Btn v="ghost" className="flex-1 min-h-[44px]" disabled={submitting} onClick={()=>setAdd(false)}>
                Batal
              </Btn>
              <Btn className="flex-1 min-h-[44px]" disabled={submitting} onClick={handleSave}>
                {submitting?'Menyimpan...':'Simpan Aset Baru'}
              </Btn>
            </div>
          }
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

              {(s.locations||[]).length>0?(
                <label className="block text-xs font-bold text-plum-700">
                  Lokasi Penyimpanan / Rak
                  <select
                    value={form.loc}
                    onChange={e=>{
                      setForm({...form,loc:e.target.value})
                      if(errors.loc) setErrors({...errors,loc:''})
                    }}
                    className="mt-1 w-full rounded-xl border border-line bg-white px-3.5 py-2 text-sm font-medium outline-none text-plum-900 focus:border-plum-600 transition"
                  >
                    <option value="">-- Pilih Lokasi Rak --</option>
                    {(s.locations||[]).map(l=>(
                      <option key={l.id_lokasi} value={l.nama_lokasi}>{l.nama_lokasi}</option>
                    ))}
                  </select>
                  {errors.loc&&<span className="text-xs font-semibold text-rose-600 mt-1 block">{errors.loc}</span>}
                </label>
              ):(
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
              )}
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
          </div>
        </Modal>
      )}

      {/* MODAL QR CODE LABEL ASET */}
      {qrAsset&&(
        <Modal
          title={`Label QR Aset: ${qrUnitCode||qrAsset.code}`}
          onClose={()=>setQrAsset(null)}
          maxWidth="max-w-md"
          footer={
            <Btn className="w-full min-h-[44px]" onClick={()=>setQrAsset(null)}>
              Tutup Label QR
            </Btn>
          }
        >
          <div className="space-y-4 text-center">
            <div className="p-5 rounded-2xl bg-white border-2 border-dashed border-plum-300">
              <p className="font-extrabold text-base text-plum-900">{qrAsset.name}</p>
              <p className="font-mono text-xs font-bold text-plum-600 mt-0.5">{qrUnitCode||qrAsset.code} • {qrAsset.cat}</p>

              {(qrAsset.unitCodes||[]).length>1&&(
                <div className="flex flex-wrap justify-center gap-1.5 mt-3">
                  {qrAsset.unitCodes.map(uc=>(
                    <button
                      key={uc}
                      type="button"
                      onClick={()=>setQrUnitCode(uc)}
                      className={`px-2.5 py-1 rounded-full font-mono text-[11px] font-bold transition cursor-pointer ${
                        (qrUnitCode||qrAsset.code)===uc
                          ?'bg-plum-800 text-white'
                          :'bg-canvas text-plum-800 border border-line/70 hover:bg-panel'
                      }`}
                    >
                      {uc}
                    </button>
                  ))}
                </div>
              )}

              <div className="w-48 h-48 mx-auto bg-canvas rounded-2xl border-2 border-plum-600/30 p-2.5 my-4 grid place-items-center">
                <QrCodeBox
                  value={qrUnitCode||qrAsset.code}
                  size={156}
                  fgColor="#221824"
                />
              </div>

              <p className="text-xs text-plum-600 font-medium">
                Lokasi Rak: <b>{qrAsset.loc}</b> • Kondisi: <b>{qrAsset.cond}</b>
              </p>
            </div>

            <p className="text-xs text-plum-500">
              Cetak label ini dan tempelkan pada kotak instrumen atau rak penyimpanan laboratorium.
            </p>
          </div>
        </Modal>
      )}
    </>
  )
}
