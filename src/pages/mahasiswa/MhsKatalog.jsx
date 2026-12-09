import {useCallback,useEffect,useMemo,useState} from 'react'
import {
  MapPin,CheckCircle,AlertTriangle,ArrowRight,Shield,
  Layers,Send,Check,Boxes,Filter,AlertCircle,Info,Calendar
} from 'lucide-react'
import {Card,Badge,Btn,SearchBox,Tabs,PageHead,Pager,Modal,Drawer,ToolVisualHeader,Field,EmptyState,CatalogGridSkeleton} from '../../components/ui.jsx'
import {calculateStudentFine} from '../../store.js'

const cats=['Semua','Alat Ukur','Mikrokontroler','Jaringan','Komputer & Proyektor']
const availabilityFilters=[
  ['all','Semua Ketersediaan'],
  ['available','Tersedia Saja'],
  ['limited','Stok Terbatas'],
  ['unavailable','Dipinjam / Servis']
]

const toneMap={Tersedia:'ok',Terbatas:'warn',Dipinjam:'bad',Perbaikan:'mute'}
const PAGE_SIZE=9

export default function MhsKatalog({store:{s,up,addNotification,toast,submitLoan:submitLoanStore,dbReady,isLoading},go}){
  const [q,setQ]=useState('')
  const [cat,setCat]=useState('Semua')
  const [availFilter,setAvailFilter]=useState('all')
  const [page,setPage]=useState(1)
  const [activeAsset,setActiveAsset]=useState(null) // Non-modal side drawer
  const [borrowModal,setBorrowModal]=useState(false) // Focused modal
  const [submitting,setSubmitting]=useState(false)
  const [formErrors,setFormErrors]=useState({})

  const student=useMemo(()=>s.auth?.name
    ? {id_pengguna:s.auth.id_pengguna,name:s.auth.name,nim:s.auth.nim||'-',prodi:s.auth.prodi||'Pendidikan Teknologi Informasi'}
    : {id_pengguna:null,name:'Mahasiswa',nim:'-',prodi:'Pendidikan Teknologi Informasi'},[s.auth])

  const totalFine=useMemo(()=>calculateStudentFine(s, student),[s,student])

  // Default dates
  const todayStr=new Date().toISOString().split('T')[0]
  const defaultReturn=new Date(Date.now()+5*24*60*60*1000).toISOString().split('T')[0]

  const [form,setForm]=useState({
    startDate:todayStr,
    endDate:defaultReturn,
    qty:1,
    selectedBarangIds:[],
    purposeCategory:'Praktikum Terjadwal Modul',
    purpose:'',
    course:'Praktikum Sistem Tertanam',
    notes:''
  })

  // Filter assets
  const list=useMemo(()=>(s.assets||[]).filter(a=>{
    const matchCat=cat==='Semua'||a.cat===cat
    const matchQuery=(a.name+a.code+(a.unitCodes||[]).join(' ')+a.cat+a.loc+(a.spec||'')).toLowerCase().includes(q.toLowerCase())

    let matchAvail=true
    if(availFilter==='available') matchAvail=a.st==='Tersedia'&&a.stock>0
    else if(availFilter==='limited') matchAvail=a.st==='Terbatas'
    else if(availFilter==='unavailable') matchAvail=a.st==='Dipinjam'||a.st==='Perbaikan'||a.stock===0

    return matchCat && matchQuery && matchAvail
  }),[s.assets,cat,q,availFilter])

  const pageCount=Math.max(1,Math.ceil(list.length/PAGE_SIZE))
  const safePage=Math.min(page,pageCount)
  const visible=list.slice((safePage-1)*PAGE_SIZE,safePage*PAGE_SIZE)
  const from=list.length===0?0:(safePage-1)*PAGE_SIZE+1
  const to=Math.min(safePage*PAGE_SIZE,list.length)

  useEffect(()=>{
    if(page>pageCount) setPage(pageCount)
  },[page,pageCount])

  const openDrawer=useCallback((asset)=>{
    setActiveAsset(asset)
    setFormErrors({})
    const defaultIds=(asset.availableUnits||[]).slice(0,1).map(u=>u.id_barang)
    setForm(prev=>({
      ...prev,
      qty:1,
      selectedBarangIds:defaultIds,
      purpose:'',
      notes:''
    }))
  },[])

  const openBorrowModal=useCallback(()=>{
    setFormErrors({})
    if(activeAsset){
      const defaultIds=(activeAsset.availableUnits||[]).slice(0,1).map(u=>u.id_barang)
      setForm(prev=>({...prev,qty:1,selectedBarangIds:defaultIds}))
    }
    setBorrowModal(true)
  },[activeAsset])

  const handleQtyChange=useCallback((rawVal)=>{
    const num=Math.max(1, parseInt(rawVal,10)||1)
    const avail=activeAsset?.availableUnits||[]
    const nextIds=avail.slice(0, Math.min(num, avail.length)).map(u=>u.id_barang)
    setForm(prev=>({...prev,qty:rawVal,selectedBarangIds:nextIds}))
    setFormErrors(prev=>(prev.qty?{...prev,qty:''}:prev))
  },[activeAsset])

  const toggleUnitSelection=useCallback((idBarang)=>{
    const qtyNum=Math.max(1, parseInt(form.qty,10)||1)
    setForm(prev=>{
      const current=prev.selectedBarangIds||[]
      if(qtyNum===1){
        return {...prev,selectedBarangIds:[idBarang]}
      }
      if(current.includes(idBarang)){
        return {...prev,selectedBarangIds:current.filter(id=>id!==idBarang)}
      }
      if(current.length>=qtyNum){
        return {...prev,selectedBarangIds:[...current.slice(1),idBarang]}
      }
      return {...prev,selectedBarangIds:[...current,idBarang]}
    })
    setFormErrors(prev=>(prev.units?{...prev,units:''}:prev))
  },[form.qty])

  const submitLoan=async()=>{
    if(!activeAsset||submitting) return
    const errors={}

    const qtyNum=parseInt(form.qty,10)||0
    if(qtyNum<=0){
      errors.qty='Jumlah unit peminjaman minimal 1 unit.'
    }else if(qtyNum>activeAsset.stock){
      errors.qty=`Jumlah unit (${qtyNum}) melebihi stok yang tersedia (${activeAsset.stock} unit).`
    }

    if((activeAsset.availableUnits||[]).length>0 && form.selectedBarangIds.length!==qtyNum){
      errors.units=`Pilih tepat ${qtyNum} unit fisik (${form.selectedBarangIds.length}/${qtyNum} dipilih).`
    }

    if(!form.startDate){
      errors.startDate='Tanggal mulai pinjam wajib ditentukan.'
    }
    if(!form.endDate){
      errors.endDate='Tanggal rencana pengembalian wajib ditentukan.'
    }

    if(form.startDate && form.endDate){
      const start=new Date(form.startDate)
      const end=new Date(form.endDate)

      if(end < start){
        errors.endDate='Tanggal pengembalian tidak boleh sebelum tanggal mulai pinjam.'
      }else{
        const diffTime=Math.abs(end - start)
        const diffDays=Math.ceil(diffTime / (1000 * 60 * 60 * 24))
        if(diffDays > 7){
          errors.endDate=`Durasi (${diffDays} hari) melebihi batas maksimal SOP Lab (7 hari).`
        }
      }
    }

    if(!form.purpose.trim()){
      errors.purpose='Mohon isi uraian keperluan pengujian atau praktikum alat.'
    }

    if(Object.keys(errors).length>0){
      setFormErrors(errors)
      if(toast) toast('Periksa kembali data formulir peminjaman.', 'bad', 'Validasi Gagal')
      return
    }

    setFormErrors({})
    const fullPurpose=`[${form.purposeCategory}] ${form.course ? `(${form.course}) ` : ''}${form.purpose.trim()}`

    setSubmitting(true)
    try{
      if(submitLoanStore){
        const res=await submitLoanStore({
          activeAsset,
          selectedBarangIds:form.selectedBarangIds,
          startDate:form.startDate,
          endDate:form.endDate,
          qtyNum,
          fullPurpose,
          notes:form.notes.trim(),
          student
        })
        if(!res?.ok) return
      }else{
        const newLoanId=Date.now()
        const newLoan={
          id:newLoanId,
          who:student.name,
          meta:`NIM: ${student.nim} • Mahasiswa`,
          tool:activeAsset.name,
          qty:qtyNum,
          code:activeAsset.code,
          date:`${form.startDate} • 08:30 WIB`,
          dueDate:form.endDate,
          st:'Menunggu',
          purpose:fullPurpose,
          note:form.notes.trim()||'Menunggu verifikasi laboran untuk jadwal serah-terima fisik'
        }
        up('loans',currentLoans=>[newLoan,...(currentLoans||[])])
        up('assets',allAssets=>(allAssets||[]).map(item=>{
          if(item.code===activeAsset.code){
            const newStock=Math.max(0,item.stock - qtyNum)
            return {
              ...item,
              stock:newStock,
              st:newStock===0?'Dipinjam':newStock<=3?'Terbatas':'Tersedia'
            }
          }
          return item
        }))
        if(addNotification){
          addNotification({
            target:'mahasiswa',
            who:student.name,
            title:'Pengajuan Peminjaman Terkirim',
            message:`Pengajuan peminjaman untuk ${activeAsset.name} (${qtyNum} Unit) telah tercatat dan sedang menunggu verifikasi Laboran.`,
            type:'approved',
            link:'m-peminjaman'
          })
          addNotification({
            target:'laboran',
            who:'Kelompok 2',
            title:'Pengajuan Peminjaman Baru',
            message:`${student.name} mengajukan peminjaman ${activeAsset.name} (${qtyNum} Unit) untuk diverifikasi.`,
            type:'reminder',
            link:'peminjaman'
          })
        }
      }

      if(toast) toast(`Pengajuan ${activeAsset.name} (${qtyNum} unit) berhasil dikirim.`, 'ok', 'Pengajuan Terkirim')

      setBorrowModal(false)
      setActiveAsset(null)
    }finally{
      setSubmitting(false)
    }
  }

  const handleResetFilters=useCallback(()=>{
    setQ('')
    setCat('Semua')
    setAvailFilter('all')
    setPage(1)
  },[])

  return(
    <div className="space-y-6">
      <PageHead
        title="KATALOG ALAT LABORATORIUM"
        sub="Cari dan pilih peralatan praktikum, periksa ketersediaan stok fisik di rak lab, baca spesifikasi teknis, dan ajukan peminjaman secara mandiri."
      />

      {/* Search & Filter Controls */}
      <div className="space-y-4 bg-white p-5 rounded-card border border-line/70">
        <div className="flex flex-col lg:flex-row gap-4 items-stretch lg:items-center justify-between">
          <SearchBox
            value={q}
            onChange={(v)=>{setQ(v);setPage(1)}}
            ariaLabel="Cari katalog alat praktikum"
            ph="Cari nama alat, kode aset (misal: ELK-OSC-001), atau rak..."
          />

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold text-plum-500 flex items-center gap-1">
              <Filter size={13}/> Status:
            </span>
            <div className="flex gap-1.5 flex-wrap">
              {availabilityFilters.map(([k,label])=>(
                <button
                  key={k}
                  onClick={()=>{setAvailFilter(k);setPage(1)}}
                  className={`px-3.5 py-1.5 min-h-[38px] rounded-full text-xs font-bold transition-all duration-150 ease-out cursor-pointer active:scale-[0.98] select-none ${
                    availFilter===k
                      ?'bg-plum-800 text-white shadow-xs hover:bg-plum-900 hover:text-white border border-transparent'
                      :'bg-white text-plum-800 border border-line/80 hover:bg-panel hover:text-plum-900 hover:border-plum-400/60'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Category Tabs */}
        <div className="pt-3 border-t border-line/50 flex items-center gap-2 flex-wrap">
          <span className="text-xs font-bold text-plum-500">Kategori:</span>
          <Tabs
            value={cat}
            onChange={(v)=>{setCat(v);setPage(1)}}
            items={cats.map(c=>[c,c==='Semua'?`Semua Kategori (${(s.assets||[]).length})`:c])}
          />
        </div>
      </div>

      {/* Grid Cards */}
      {(!dbReady || (isLoading && (s.assets||[]).length===0)) ? (
        <CatalogGridSkeleton count={6} />
      ) : (
      <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-5">
        {visible.map(a=>{
          const isAvailable=a.st==='Tersedia'||a.st==='Terbatas'
          return(
            <Card
              key={a.code}
              onClick={()=>openDrawer(a)}
              className="group overflow-hidden bg-white hover:border-plum-400/50 hover:-translate-y-0.5 hover:shadow-md transition-all cursor-pointer flex flex-col h-full"
            >
              <div className="flex-1 flex flex-col">
                {/* Visual Header Banner (Non-photo) */}
                <ToolVisualHeader asset={a} />

                {/* Card Content */}
                <div className="p-5 flex-1 flex flex-col">
                  <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-xs mb-2 min-w-0">
                    <span className="font-semibold text-plum-600 min-w-0 break-words">
                      Kondisi Fisik: <span className="text-plum-900 font-bold">{a.cond}</span>
                    </span>
                    <span className="font-semibold text-plum-500 min-w-0 break-words">
                      {a.cat}
                    </span>
                  </div>

                  <h3 className="font-extrabold text-[0.9375rem] text-plum-900 leading-snug group-hover:text-plum-700 transition line-clamp-2">
                    {a.name}
                  </h3>

                  <p className="flex items-center gap-1.5 text-xs font-medium text-plum-500 mt-2">
                    <MapPin size={13} className="shrink-0 text-plum-400"/>
                    <span className="truncate">{a.loc}</span>
                  </p>

                  {a.spec&&(
                    <div className="mt-3 bg-canvas p-2.5 rounded-xl border border-line/50">
                      <p className="text-xs text-plum-600 line-clamp-2 leading-relaxed">
                        {a.spec}
                      </p>
                    </div>
                  )}
                </div>
              </div>

              {/* Card Footer Actions */}
              <div className="p-5 pt-0 mt-auto">
                <div className="pt-3 border-t border-line/50 flex flex-wrap items-center justify-between gap-x-2 gap-y-1 min-w-0">
                  <span className="text-xs font-bold text-plum-800 min-w-0 break-words">
                    {isAvailable ? `${a.stock} Unit Siap Dipinjam` : 'Tidak Dapat Dipinjam'}
                  </span>
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-plum-700 group-hover:text-plum-900 group-hover:translate-x-0.5 transition shrink-0">
                    <span>Detail & Spesifikasi</span>
                    <ArrowRight size={14}/>
                  </span>
                </div>
              </div>
            </Card>
          )
        })}
      </div>
      )}

      {(dbReady && !isLoading) && list.length===0&&(
        <EmptyState
          title="Tidak ada peralatan yang cocok"
          desc="Tidak ditemukan inventaris yang sesuai dengan filter atau kata kunci pencarian Anda."
          onReset={handleResetFilters}
          resetText="Bersihkan Semua Filter"
        />
      )}

      <Pager
        text={list.length===0?'Tidak ada aset yang ditampilkan':`Menampilkan ${from}–${to} dari ${list.length} aset laboratorium`}
        page={safePage}
        pageSize={PAGE_SIZE}
        total={list.length}
        onPageChange={setPage}
      />

      {/* NON-MODAL SIDE DRAWER: Tool Details */}
      <Drawer
        isOpen={Boolean(activeAsset)}
        onClose={()=>setActiveAsset(null)}
        title={activeAsset?.name||'Detail Peralatan'}
        subtitle={activeAsset?`${activeAsset.code} • ${activeAsset.cat}`:''}
        badge={activeAsset&&(
          <Badge t={toneMap[activeAsset.st]}>
            {activeAsset.st==='Perbaikan'?'Sedang Diservis':`${activeAsset.stock} Unit Tersedia`}
          </Badge>
        )}
        footer={activeAsset&&(
          activeAsset.stock>0 && activeAsset.st!=='Perbaikan' ? (
            <Btn
              onClick={openBorrowModal}
              className="w-full py-3.5 text-sm shadow-sm"
            >
              <Send size={16}/> Ajukan Peminjaman
            </Btn>
          ):(
            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-center">
              <p className="text-xs font-bold text-amber-900">
                {activeAsset.st==='Perbaikan'
                  ?'Alat sedang dalam perbaikan dan kalibrasi vendor.'
                  :'Stok saat ini kosong (sedang dipinjam penuh).'}
              </p>
              <p className="text-xs text-amber-800 mt-1">
                Silakan pilih alat sejenis di katalog atau hubungi asisten laboran.
              </p>
            </div>
          )
        )}
      >
        {activeAsset&&(
          <div className="space-y-5">
            {/* Visual Header Banner (Non-photo) */}
            <ToolVisualHeader asset={activeAsset} isDetail={true} />

            {/* Quick Status Bar */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-2xl bg-white border border-line/70 shadow-soft">
              <div>
                <p className="text-xs font-bold text-plum-500 uppercase tracking-wide">Lokasi Penyimpanan</p>
                <p className="text-[0.8125rem] font-bold text-plum-900 mt-1 leading-snug">{activeAsset.loc}</p>
              </div>
              <div>
                <p className="text-xs font-bold text-plum-500 uppercase tracking-wide">Kondisi Fisik</p>
                <p className="text-[0.8125rem] font-bold text-emerald-700 mt-1 leading-snug">{activeAsset.cond}</p>
              </div>
            </div>

            {/* Technical Specifications */}
            <div className="p-4 sm:p-5 rounded-2xl bg-white border border-line/70 shadow-soft space-y-2.5">
              <div className="flex items-center gap-2">
                <Layers size={16} className="text-plum-600 shrink-0"/>
                <h4 className="text-xs font-bold text-plum-900 uppercase tracking-wider">
                  Spesifikasi Teknis
                </h4>
              </div>
              <p className="text-[0.8125rem] text-plum-700 leading-relaxed">
                {activeAsset.spec||'Spesifikasi standar laboratorium untuk kegiatan praktikum elektro dan instrumentasi.'}
              </p>
            </div>

            {/* Accessories Checklist */}
            <div className="p-4 sm:p-5 rounded-2xl bg-white border border-line/70 shadow-soft space-y-3">
              <div className="flex items-center gap-2">
                <CheckCircle size={16} className="text-plum-600 shrink-0"/>
                <h4 className="text-xs font-bold text-plum-900 uppercase tracking-wider">
                  Kelengkapan Aksesori Bawaan
                </h4>
              </div>
              {activeAsset.accessories&&activeAsset.accessories.length>0?(
                <ul className="space-y-2.5">
                  {activeAsset.accessories.map((acc,i)=>(
                    <li key={i} className="flex items-center gap-2.5 text-[0.8125rem] text-plum-800">
                      <span className="w-4 h-4 rounded-full bg-emerald-100 text-emerald-800 grid place-items-center shrink-0">
                        <Check size={11} className="stroke-[3]"/>
                      </span>
                      <span>{acc}</span>
                    </li>
                  ))}
                </ul>
              ):(
                <p className="text-xs text-plum-500">Unit utama dan kabel daya standar.</p>
              )}
            </div>

            {/* Rules and SOP */}
            <div className="p-4 sm:p-5 rounded-2xl bg-panel border border-line/70 space-y-2">
              <div className="flex items-center gap-2">
                <Shield size={16} className="text-plum-600 shrink-0"/>
                <h4 className="text-xs font-bold text-plum-900 uppercase tracking-wider">
                  Ketentuan SOP Laboratorium
                </h4>
              </div>
              <p className="text-[0.8125rem] text-plum-700 leading-relaxed">
                {activeAsset.rules||'Wajib memeriksa kelengkapan saat serah-terima fisik dan menjaga kebersihan peralatan.'}
              </p>
            </div>
          </div>
        )}
      </Drawer>

      {/* FOCUSED MODAL: Formulir Pengajuan Peminjaman */}
      {borrowModal&&activeAsset&&(
        <Modal
          title={`Ajukan Peminjaman: ${activeAsset.name}`}
          onClose={()=>setBorrowModal(false)}
          maxWidth="max-w-lg"
          footer={
            <div className="flex gap-3">
              <Btn v="ghost" className="flex-1 min-h-[44px]" disabled={submitting} onClick={()=>setBorrowModal(false)}>
                Batal
              </Btn>
              <Btn className="flex-1 min-h-[44px]" disabled={submitting} onClick={submitLoan}>
                {submitting?'Mengirim...':'Kirim Pengajuan'}
              </Btn>
            </div>
          }
        >
          <div className="space-y-4">
            {/* Warning if student has unpaid fines */}
            {totalFine>0&&(
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 flex items-start gap-2.5 text-xs text-amber-900">
                <AlertTriangle size={16} className="shrink-0 text-amber-700 mt-0.5"/>
                <div>
                  <p className="font-bold">Perhatian Tanggungan Denda:</p>
                  <p className="mt-0.5 text-amber-800">
                    Anda memiliki tanggungan denda sebesar <b>Rp {totalFine.toLocaleString('id-ID')}</b>. Pengajuan tetap dapat dikirim, namun Laboran dapat meminta penyelesaian saat serah-terima fisik di loket.
                  </p>
                </div>
              </div>
            )}

            {/* Selected Tool Summary Box */}
            <div className="p-3.5 rounded-xl bg-panel border border-line/60 flex items-center justify-between gap-3 text-xs">
              <div className="min-w-0">
                <p className="font-extrabold text-plum-900 break-words">{activeAsset.name}</p>
                <p className="text-plum-600 font-mono text-xs mt-0.5 break-words">Kode: {activeAsset.code} • {activeAsset.loc}</p>
              </div>
              <Badge t="ok" className="shrink-0">{activeAsset.stock} Unit Tersedia</Badge>
            </div>

            {/* Dates row with inline errors */}
            <div className="grid sm:grid-cols-2 gap-3">
              <Field
                label="Tanggal Mulai Pinjam"
                type="date"
                value={form.startDate}
                min={todayStr}
                onChange={e=>{
                  setForm({...form,startDate:e.target.value})
                  if(formErrors.startDate) setFormErrors({...formErrors,startDate:''})
                }}
                error={formErrors.startDate}
              />
              <Field
                label="Tanggal Rencana Kembali"
                type="date"
                value={form.endDate}
                min={form.startDate||todayStr}
                onChange={e=>{
                  setForm({...form,endDate:e.target.value})
                  if(formErrors.endDate) setFormErrors({...formErrors,endDate:''})
                }}
                error={formErrors.endDate}
                helper="Maks. 7 hari sesuai SOP"
              />
            </div>

            {/* Qty & Category row */}
            <div className="grid sm:grid-cols-2 gap-3">
              <Field
                label="Jumlah Unit"
                type="number"
                min="1"
                max={activeAsset.stock}
                value={form.qty}
                onChange={e=>handleQtyChange(e.target.value)}
                error={formErrors.qty}
                helper={`Tersedia ${activeAsset.stock} unit`}
              />

              <label className="block text-xs font-bold text-plum-700">
                Kategori Keperluan
                <select
                  value={form.purposeCategory}
                  onChange={e=>setForm({...form,purposeCategory:e.target.value})}
                  className="mt-1 w-full rounded-xl border border-line bg-white px-3.5 py-2 text-sm font-medium outline-none text-plum-900 focus:border-plum-600 transition"
                >
                  <option>Praktikum Terjadwal Modul</option>
                  <option>Tugas Akhir / Skripsi</option>
                  <option>Penelitian Dosen & Mahasiswa</option>
                  <option>Proyek Mandiri / Lomba</option>
                </select>
              </label>
            </div>

            {/* Specific physical unit (id_barang) selection */}
            {(activeAsset.availableUnits||[]).length>0&&(
              <div>
                <div className="flex flex-wrap justify-between items-center gap-x-2 gap-y-1 mb-1.5">
                  <span className="text-xs font-bold text-plum-700">
                    Pilih Unit Fisik ({form.selectedBarangIds.length}/{Math.max(1,parseInt(form.qty,10)||1)} Unit)
                  </span>
                  <span className="text-xs text-plum-500">Klik kode aset</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {activeAsset.availableUnits.map(unit=>{
                    const selected=form.selectedBarangIds.includes(unit.id_barang)
                    return(
                      <button
                        key={unit.id_barang}
                        type="button"
                        onClick={()=>toggleUnitSelection(unit.id_barang)}
                        className={`px-3 py-1.5 rounded-full font-mono text-xs font-bold transition-all cursor-pointer select-none ${
                          selected
                            ?'bg-plum-800 text-white shadow-xs border border-transparent'
                            :'bg-white text-plum-800 border border-line/80 hover:bg-panel'
                        }`}
                      >
                        {unit.kode_aset}
                      </button>
                    )
                  })}
                </div>
                {formErrors.units&&(
                  <p className="text-xs font-semibold text-rose-600 mt-1 animate-shake">{formErrors.units}</p>
                )}
              </div>
            )}

            {/* Course / Supervisor */}
            <Field
              label="Mata Kuliah / Dosen Pembimbing"
              placeholder="Contoh: Praktikum IoT / Dr. Ir. H. Rahmat, M.T."
              value={form.course}
              onChange={e=>setForm({...form,course:e.target.value})}
            />

            {/* Purpose description with inline error */}
            <label className="block text-xs font-bold text-plum-700">
              Rincian Keperluan Pengujian / Praktikum <span className="text-rose-500">*</span>
              <textarea
                rows="2"
                value={form.purpose}
                onChange={e=>{
                  setForm({...form,purpose:e.target.value})
                  if(formErrors.purpose) setFormErrors({...formErrors,purpose:''})
                }}
                placeholder="Jelaskan kebutuhan pengujian modul, topik penelitian, atau tujuan praktikum..."
                className={`mt-1 w-full rounded-xl border p-3 text-sm font-medium outline-none transition-all duration-150 placeholder:text-plum-400 ${formErrors.purpose?'border-rose-500 bg-rose-50/40 focus:border-rose-600 animate-shake':'border-line bg-white focus:border-plum-600 text-plum-900'}`}
              />
              {formErrors.purpose&&(
                <p className="text-xs font-semibold text-rose-600 mt-1 animate-shake">{formErrors.purpose}</p>
              )}
            </label>

            {/* Optional Notes */}
            <label className="block text-xs font-bold text-plum-700">
              Catatan Tambahan untuk Laboran (Opsional)
              <input
                type="text"
                value={form.notes}
                onChange={e=>setForm({...form,notes:e.target.value})}
                placeholder="Contoh: Memerlukan kabel jumper tambahan male-female"
                className="mt-1 w-full rounded-xl border border-line bg-white px-3.5 py-2.5 min-h-[44px] text-sm font-medium outline-none text-plum-900 focus:border-plum-600 transition placeholder:text-plum-400"
              />
            </label>
          </div>
        </Modal>
      )}
    </div>
  )
}
