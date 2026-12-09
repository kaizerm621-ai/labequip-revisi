import {useCallback,useMemo,useState} from 'react'
import {Plus,QrCode,ScanLine,Camera,Check,X,Clock,AlertCircle} from 'lucide-react'
import {Btn,Badge,SearchBox,Tabs,PageHead,Pager,Modal,Field,EmptyState,DeadlineBadge,ListRowsSkeleton} from '../../components/ui.jsx'
import {QrCodeBox,QrScannerBox,findLoanByQrPayload} from '../../components/QrTools.jsx'
import Table,{Td,Who} from '../../components/Table.jsx'

const tabs=[
  ['all','Semua'],
  ['Menunggu','Menunggu Persetujuan'],
  ['Siap Ambil','Siap Serah-Terima'],
  ['Dipinjam','Sedang Dipinjam'],
  ['Kembali','Selesai Dikembalikan'],
  ['Ditolak','Ditolak']
]

const T={
  Menunggu:['warn','Menunggu Verifikasi'],
  'Siap Ambil':['ok','Disetujui (Siap Loket)'],
  Dipinjam:['info','Sedang Dipinjam'],
  Kembali:['ok','Selesai Dikembalikan'],
  Ditolak:['bad','Ditolak']
}

const cleanNote=(note)=>{
  if(!note) return null
  const cleaned=note
    .replace(/^Tenggat\s+[^•()]+\s*(\([^)]+\))?(\s*[•–-]\s*)?/i, '')
    .replace(/\(\s*\d+\s*Hari\s+Lagi\s*\)/gi, '')
    .trim()
  return cleaned || null
}

export default function Peminjaman({store:{s,up,toast,approveLoan,rejectLoan,confirmHandoverQr,createManualLoan,dbReady,isLoading}}){
  const [q,setQ]=useState('')
  const [tab,setTab]=useState('all')
  const [qrModal,setQrModal]=useState(null)
  const [scanMode,setScanMode]=useState(false)
  const [loketScanModal,setLoketScanModal]=useState(false)
  const [rejectModal,setRejectModal]=useState(null)
  const [rejectReason,setRejectReason]=useState('')
  const [man,setMan]=useState(false)
  const [submitting,setSubmitting]=useState(false)
  const [form,setForm]=useState({who:'',nim:'',tool:'',selectedBarangIds:[],qty:1,dueDate:''})
  const [errors,setErrors]=useState({})

  const setStatus=useCallback((id,st,note)=>{
    up('loans',a=>(a||[]).map(l=>l.id===id?{...l,st,note:note||l.note}:l))
  },[up])

  const handleApprove=useCallback(async(l)=>{
    if(submitting) return
    setSubmitting(true)
    try{
      if(approveLoan){
        const res=await approveLoan(l)
        if(!res?.ok) return
      }else{
        setStatus(l.id,'Siap Ambil','Disetujui Laboran • Siap diambil di loket')
      }
      if(toast) toast(`Pengajuan ${l.tool} (${l.who}) telah disetujui.`, 'ok', 'Disetujui')
    }finally{
      setSubmitting(false)
    }
  },[approveLoan,setStatus,submitting,toast])

  const handleReject=useCallback(async()=>{
    if(!rejectModal||submitting) return
    const reason=rejectReason.trim()||'Jadwal bertabrakan dengan modul praktikum reguler.'
    setSubmitting(true)
    try{
      if(rejectLoan){
        const res=await rejectLoan(rejectModal,reason)
        if(!res?.ok) return
      }else{
        setStatus(rejectModal.id,'Ditolak',`Alasan: ${reason}`)
      }
      if(toast) toast(`Pengajuan ${rejectModal.tool} ditolak.`, 'bad', 'Pengajuan Ditolak')
      setRejectModal(null)
      setRejectReason('')
    }finally{
      setSubmitting(false)
    }
  },[rejectModal,rejectReason,rejectLoan,setStatus,submitting,toast])

  const handleConfirmQr=useCallback(async()=>{
    if(!qrModal||submitting) return
    setSubmitting(true)
    try{
      if(confirmHandoverQr){
        const res=await confirmHandoverQr(qrModal)
        if(!res?.ok) return
      }else{
        const dueStr = qrModal.dueDate || '7 Hari Kerja Sesuai SOP'
        const newRetId = `#RET-2026-${String(45 + (s.returns||[]).length).padStart(3,'0')}`
        setStatus(qrModal.id,'Dipinjam',`Tenggat: ${dueStr}`)
        up('loans', a=>(a||[]).map(l=>l.id===qrModal.id?{...l, returnId:newRetId}:l))
        up('returns', prev=>{
          const exists = (prev||[]).find(r=>r.loanId===qrModal.id)
          if(exists) return prev
          const newRet = {
            id: newRetId,
            loanId: qrModal.id,
            who: qrModal.who,
            meta: qrModal.meta || 'Mahasiswa PTI',
            tool: qrModal.tool,
            code: qrModal.code || '-',
            qty: `${qrModal.qty||1} Unit`,
            due: `Tenggat ${dueStr}`,
            back: 'Sedang Dipinjam (Menunggu Loket)',
            cond: 'Sedang Dipinjam • Menunggu Scan QR di Loket',
            st: 'Menunggu',
            fine: 0
          }
          return [newRet, ...(prev||[])]
        })
      }
      if(toast) toast(`Serah-terima fisik ${qrModal.tool} selesai. Status diubah ke Sedang Dipinjam & terdaftar di antrean Pengembalian.`, 'ok', 'Verifikasi Berhasil')
      setScanMode(false)
      setQrModal(null)
    }finally{
      setSubmitting(false)
    }
  },[qrModal,confirmHandoverQr,s.returns,setStatus,submitting,up,toast])

  const handleLoketScan=useCallback(async(decodedText)=>{
    if(submitting) return
    const matched=findLoanByQrPayload(s.loans||[],decodedText)
    if(!matched){
      if(toast) toast(`QR "${decodedText}" tidak ditemukan dalam data peminjaman.`, 'bad', 'QR Tidak Cocok')
      return
    }
    if(matched.st!=='Siap Ambil'){
      if(toast) toast(`Peminjaman #PINJAM-${matched.id} (${matched.tool}) berstatus "${matched.st}", hanya status Siap Ambil yang bisa serah-terima.`, 'warn', 'Belum Siap Serah-Terima')
      setLoketScanModal(false)
      setScanMode(false)
      return
    }
    setSubmitting(true)
    try{
      if(confirmHandoverQr){
        const res=await confirmHandoverQr(matched)
        if(!res?.ok) return
      }
      if(toast) toast(`QR valid! Serah-terima fisik ${matched.tool} untuk ${matched.who} berhasil diproses.`, 'ok', 'Serah-Terima QR Berhasil')
      setLoketScanModal(false)
      setScanMode(false)
      setQrModal(null)
    }finally{
      setSubmitting(false)
    }
  },[s.loans,confirmHandoverQr,submitting,toast])

  const availableUnitsList=useMemo(
    ()=>(s.assets||[]).flatMap(a=>(a.availableUnits||[]).map(u=>({...u,groupName:a.name}))),
    [s.assets]
  )

  const handleAddManual=useCallback(async()=>{
    if(submitting) return
    const newErrors={}
    if(!form.who.trim()) newErrors.who='Nama peminjam wajib diisi.'
    if(!form.nim.trim()) newErrors.nim='NIM peminjam wajib diisi.'
    if(!form.tool.trim() && form.selectedBarangIds.length===0) newErrors.tool='Nama alat praktikum wajib diisi.'
    const qtyNum=form.selectedBarangIds.length>0 ? form.selectedBarangIds.length : (parseInt(form.qty,10)||0)
    if(isNaN(qtyNum)||qtyNum<=0) newErrors.qty='Jumlah unit minimal 1 unit.'

    if(Object.keys(newErrors).length>0){
      setErrors(newErrors)
      if(toast) toast('Periksa kembali data formulir manual.', 'bad', 'Validasi Gagal')
      return
    }

    setErrors({})
    setSubmitting(true)
    try{
      if(createManualLoan){
        const res=await createManualLoan({
          who:form.who,
          nim:form.nim,
          tool:form.tool,
          qtyNum,
          dueDate:form.dueDate,
          selectedBarangIds:form.selectedBarangIds
        })
        if(!res?.ok) return
      }else{
        const defaultDue=new Date(Date.now()+7*24*60*60*1000).toISOString().split('T')[0]
        const newLoan={
          id:Date.now(),
          who:form.who.trim(),
          meta:`NIM: ${form.nim.trim()} • Mahasiswa`,
          tool:form.tool.trim(),
          qty:qtyNum,
          code:'-',
          date:new Date().toLocaleDateString('id-ID'),
          dueDate:form.dueDate||defaultDue,
          st:'Siap Ambil',
          purpose:'Peminjaman Manual Terdaftar di Loket',
          note:'Tercatat oleh Laboran langsung di loket'
        }
        up('loans',a=>[newLoan,...(a||[])])
      }

      if(toast) toast(`Peminjaman manual untuk ${form.who} berhasil dicatat.`, 'ok', 'Tersimpan')
      setMan(false)
      setForm({who:'',nim:'',tool:'',selectedBarangIds:[],qty:1,dueDate:''})
    }finally{
      setSubmitting(false)
    }
  },[form,createManualLoan,submitting,up,toast])

  const tabCounts=useMemo(()=>{
    const loans=s.loans||[]
    const map={all:loans.length}
    for(const l of loans){
      map[l.st]=(map[l.st]||0)+1
    }
    return map
  },[s.loans])

  const countByTab=useCallback((k)=>tabCounts[k]||0,[tabCounts])

  const list=useMemo(()=>(s.loans||[]).filter(l=>{
    const matchTab=tab==='all'||l.st===tab
    const matchQ=(l.who+l.code+l.tool+(l.purpose||'')+(l.note||'')).toLowerCase().includes(q.toLowerCase())
    return matchTab&&matchQ
  }),[s.loans,tab,q])

  return(
    <>
      <PageHead
        title="MANAJEMEN PEMINJAMAN"
        sub="Verifikasi pengajuan alat masuk, proses serah-terima tiket QR fisik di loket, dan pantau tenggat pengembalian"
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Btn v="ghost" onClick={()=>setLoketScanModal(true)}>
              <ScanLine size={15}/> Scan QR Serah-Terima
            </Btn>
            <Btn onClick={()=>setMan(true)}>
              <Plus size={15}/> Catat Pinjam Manual
            </Btn>
          </div>
        }
      />

      {/* Search & Tabs */}
      <div className="flex flex-col lg:flex-row gap-4 items-stretch lg:items-center justify-between mb-5 bg-white p-4 rounded-card border border-line/70">
        <SearchBox
          value={q}
          onChange={setQ}
          ariaLabel="Cari transaksi peminjaman"
          ph="Cari nama peminjam, NIM, alat, kode aset..."
        />
        <Tabs
          value={tab}
          onChange={setTab}
          items={tabs.map(([k,l])=>[k,`${l} (${countByTab(k)})`])}
        />
      </div>

      {/* Main Table & Mobile Cards */}
      {(!dbReady || (isLoading && (s.loans||[]).length===0)) ? (
        <ListRowsSkeleton count={4} />
      ) : (
      <>
      {/* Main Table - Desktop View */}
      <div className="hidden md:block">
        <Table heads={['PEMINJAM & IDENTITAS','PERALATAN & KODE ASET','JADWAL & COUNTDOWN TENGGAT','STATUS VERIFIKASI','AKSI OPERASIONAL']}>
          {list.map(l=>{
            const isWaiting=l.st==='Menunggu'
            const isReady=l.st==='Siap Ambil'
            const isBorrowed=l.st==='Dipinjam'
            const isRejected=l.st==='Ditolak'

            return(
              <tr key={l.id} className="hover:bg-canvas/50 transition">
                <Td>
                  <Who a={l.who} b={l.meta||'Mahasiswa'}/>
                </Td>
                <Td>
                  <p className="font-bold text-plum-900">{l.tool} <span className="text-plum-600 font-semibold">({l.qty} Unit)</span></p>
                  <p className="text-xs font-mono text-plum-500 mt-0.5">Kode: {l.code} • #PINJAM-{String(l.id).slice(-4)}</p>
                </Td>
                <Td className="text-xs">
                  <p className="text-plum-500">Diajukan: {l.date}</p>
                  {l.dueDate&&(
                    <div className="mt-1 flex items-center gap-1.5">
                      <span className="font-bold text-plum-800">Tenggat: {l.dueDate}</span>
                      {isBorrowed&&<DeadlineBadge dueDate={l.dueDate} className="ml-1"/>}
                    </div>
                  )}
                </Td>
                <Td>
                  <Badge t={T[l.st]?.[0]||'mute'}>
                    {T[l.st]?.[1]||l.st}
                  </Badge>
                  {cleanNote(l.note)&&(
                    <p className="text-xs text-plum-500 font-medium mt-1 max-w-xs leading-snug">
                      {cleanNote(l.note)}
                    </p>
                  )}
                </Td>
                <Td>
                  {isWaiting&&(
                    <div className="flex items-center gap-2">
                      <Btn v="ok" className="text-xs py-1.5 px-3" onClick={()=>handleApprove(l)}>
                        Setujui
                      </Btn>
                      <Btn v="bad" className="text-xs py-1.5 px-3" onClick={()=>setRejectModal(l)}>
                        Tolak
                      </Btn>
                    </div>
                  )}

                  {isReady&&(
                    <Btn v="dark" className="text-xs py-1.5 px-3 shadow-xs" onClick={()=>setQrModal(l)}>
                      <QrCode size={13}/> Serah-Terima (QR)
                    </Btn>
                  )}

                  {isBorrowed&&(
                    <div className="space-y-1">
                      <span className="text-xs font-semibold text-sky-900 bg-sky-50 border border-sky-200 px-3 py-1 rounded-full inline-block">
                        Dalam Pemakaian
                      </span>
                      {l.returnId&&(
                        <p className="text-[11px] font-mono text-plum-500 font-semibold">Retur: {l.returnId}</p>
                      )}
                    </div>
                  )}

                  {l.st==='Kembali'&&(
                    <span className="text-xs font-semibold text-emerald-900 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-full inline-block">
                      Selesai Dikembalikan
                    </span>
                  )}

                  {isRejected&&(
                    <span className="text-xs font-semibold text-rose-800 bg-rose-50 border border-rose-200 px-3 py-1 rounded-full inline-block">
                      Ditolak
                    </span>
                  )}
                </Td>
              </tr>
            )
          })}
        </Table>
      </div>

      {/* Mobile Card View (< 768px) */}
      <div className="md:hidden space-y-3.5">
        {list.map(l=>{
          const isWaiting=l.st==='Menunggu'
          const isReady=l.st==='Siap Ambil'
          const isBorrowed=l.st==='Dipinjam'
          const isRejected=l.st==='Ditolak'

          return(
            <div key={l.id} className="bg-white rounded-card p-4 border border-line/70 shadow-soft space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-xs font-mono text-plum-500 block">#PINJAM-{String(l.id).slice(-4)} • Kode: {l.code}</span>
                  <h3 className="text-sm font-bold text-plum-900 mt-0.5">{l.tool} <span className="text-plum-600 font-semibold">({l.qty} Unit)</span></h3>
                </div>
                <Badge t={T[l.st]?.[0]||'mute'}>
                  {T[l.st]?.[1]||l.st}
                </Badge>
              </div>

              <div className="bg-canvas/60 rounded-xl p-3 text-xs space-y-1.5 border border-line/40">
                <div className="flex items-center justify-between">
                  <span className="text-plum-500">Peminjam:</span>
                  <span className="font-bold text-plum-900">{l.who}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-plum-500">Identitas:</span>
                  <span className="text-plum-700 font-medium">{l.meta||'Mahasiswa'}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-plum-500">Diajukan:</span>
                  <span className="text-plum-800">{l.date}</span>
                </div>
                {l.dueDate&&(
                  <div className="flex items-center justify-between pt-1 border-t border-line/40">
                    <span className="text-plum-500 font-semibold">Tenggat:</span>
                    <div className="flex items-center gap-1.5">
                      <span className="font-bold text-plum-900">{l.dueDate}</span>
                      {isBorrowed&&<DeadlineBadge dueDate={l.dueDate}/>}
                    </div>
                  </div>
                )}
                {l.purpose&&(
                  <div className="pt-1 border-t border-line/40 text-xs">
                    <span className="text-plum-500">Keperluan: </span>
                    <span className="text-plum-700 font-medium">{l.purpose}</span>
                  </div>
                )}
              </div>

              {cleanNote(l.note)&&(
                <p className="text-xs text-plum-500 font-medium bg-panel/40 px-3 py-1.5 rounded-lg border border-line/30">
                  {cleanNote(l.note)}
                </p>
              )}

              {/* Actions */}
              <div className="pt-2 border-t border-line/50">
                {isWaiting&&(
                  <div className="flex items-center gap-2">
                    <Btn v="ok" className="flex-1 min-h-[44px] text-xs py-2 px-3" onClick={()=>handleApprove(l)}>
                      Setujui
                    </Btn>
                    <Btn v="bad" className="flex-1 min-h-[44px] text-xs py-2 px-3" onClick={()=>setRejectModal(l)}>
                      Tolak
                    </Btn>
                  </div>
                )}

                {isReady&&(
                  <Btn v="dark" className="w-full min-h-[44px] text-xs py-2 px-3 shadow-xs" onClick={()=>setQrModal(l)}>
                    <QrCode size={15}/> Serah-Terima (QR)
                  </Btn>
                )}

                {isBorrowed&&(
                  <div className="w-full min-h-[40px] flex flex-col items-center justify-center text-xs font-semibold text-sky-900 bg-sky-50 border border-sky-200 px-3 py-2 rounded-xl">
                    <span>Dalam Pemakaian</span>
                    {l.returnId&&<span className="font-mono text-[11px] text-plum-600 font-semibold mt-0.5">Retur: {l.returnId}</span>}
                  </div>
                )}

                {l.st==='Kembali'&&(
                  <div className="w-full min-h-[40px] flex items-center justify-center text-xs font-semibold text-emerald-900 bg-emerald-50 border border-emerald-200 px-3 py-2 rounded-full">
                    Selesai Dikembalikan
                  </div>
                )}

                {isRejected&&(
                  <div className="w-full min-h-[40px] flex items-center justify-center text-xs font-semibold text-rose-800 bg-rose-50 border border-rose-200 px-3 py-2 rounded-full">
                    Ditolak
                  </div>
                )}
              </div>
            </div>
          )
        })}
      </div>

      {(dbReady && !isLoading) && list.length===0&&(
        <EmptyState
          title="Tidak ada transaksi peminjaman pada tab ini"
          desc="Tidak ditemukan data yang cocok dengan kriteria filter atau pencarian Anda."
          onReset={()=>{setQ('');setTab('all')}}
          resetText="Reset Semua Filter"
        />
      )}
      </>
      )}

      <Pager text={`Menampilkan 1–${list.length} dari ${(s.loans||[]).length} transaksi peminjaman`}/>

      {/* MODAL SERAH-TERIMA QR */}
      {qrModal&&(
        <Modal
          title="Verifikasi Serah-Terima Tiket QR Loket"
          onClose={()=>{setScanMode(false);setQrModal(null)}}
          maxWidth="max-w-md"
          footer={
            <div className="flex gap-3">
              <Btn v="ghost" className="flex-1 min-h-[44px]" disabled={submitting} onClick={()=>{setScanMode(false);setQrModal(null)}}>
                Batal
              </Btn>
              <Btn className="flex-1 min-h-[44px]" disabled={submitting} onClick={handleConfirmQr}>
                {submitting?'Memproses...':'Verifikasi & Serahkan Alat'}
              </Btn>
            </div>
          }
        >
          <div className="space-y-4 text-center">
            {scanMode?(
              <QrScannerBox
                onScan={handleLoketScan}
                onClose={()=>setScanMode(false)}
                placeholder={`PINJAM:${qrModal.id_peminjaman||qrModal.id}`}
                helperText="Pindai tiket QR mahasiswa dengan kamera atau masukkan kode manual di bawah."
              />
            ):(
              <div className="p-5 rounded-2xl bg-white border-2 border-dashed border-plum-300">
                <div className="flex items-center justify-between pb-3 mb-3 border-b border-line/50 text-left text-xs">
                  <div>
                    <p className="font-extrabold text-plum-900">{qrModal.tool}</p>
                    <p className="font-mono text-plum-500 text-xs">Kode Aset: {qrModal.unitCodes?.length?qrModal.unitCodes.join(', '):qrModal.code}</p>
                  </div>
                  <Badge t="ok">TIKET TERVERIFIKASI</Badge>
                </div>

                {/* Real QR Ticket */}
                <div className="w-44 h-44 mx-auto bg-canvas rounded-2xl border-2 border-plum-600/30 p-2 grid place-items-center">
                  <QrCodeBox
                    value={`PINJAM:${qrModal.id_peminjaman||qrModal.id}`}
                    size={146}
                    fgColor="#221824"
                  />
                </div>
                <p className="font-mono text-xs font-bold text-plum-700 mt-2">
                  PINJAM:{qrModal.id_peminjaman||qrModal.id}
                </p>

                <div className="mt-3 text-xs text-left space-y-1 text-plum-700 pt-2 border-t border-line/40">
                  <p>Peminjam: <b className="text-plum-900">{qrModal.who}</b></p>
                  <p>Jumlah Fisik: <b className="text-plum-900">{qrModal.qty} Unit</b></p>
                  <p>Tenggat Pengembalian: <b className="text-plum-900">{qrModal.dueDate||'7 Hari SOP'}</b></p>
                </div>
              </div>
            )}

            <div className="flex justify-center">
              <Btn
                v="ghost"
                className="text-xs"
                onClick={()=>setScanMode(!scanMode)}
              >
                <Camera size={14}/> {scanMode?'Lihat Tiket QR':'Scan Tiket QR Kamera'}
              </Btn>
            </div>

            <p className="text-xs text-plum-600 leading-relaxed">
              Klik konfirmasi setelah fisik alat dan kabel/probe diserahkan kepada mahasiswa.
            </p>
          </div>
        </Modal>
      )}

      {/* MODAL SCAN QR LOKET SERAH-TERIMA */}
      {loketScanModal&&(
        <Modal
          title="Scan QR Serah-Terima Loket"
          onClose={()=>setLoketScanModal(false)}
          maxWidth="max-w-md"
          footer={
            <Btn v="ghost" className="w-full min-h-[44px]" onClick={()=>setLoketScanModal(false)}>
              Tutup Scanner
            </Btn>
          }
        >
          <QrScannerBox
            onScan={handleLoketScan}
            onClose={()=>setLoketScanModal(false)}
            placeholder="PINJAM:1 atau ELK-OSC-001"
            helperText="Arahkan kamera ke tiket QR mahasiswa (PINJAM:ID) atau ketik kode secara manual."
          />
        </Modal>
      )}

      {/* MODAL TOLAK PENGAJUAN */}
      {rejectModal&&(
        <Modal
          title="Tolak Pengajuan Peminjaman"
          onClose={()=>setRejectModal(null)}
          maxWidth="max-w-md"
          footer={
            <div className="flex gap-3">
              <Btn v="ghost" className="flex-1 min-h-[44px]" disabled={submitting} onClick={()=>setRejectModal(null)}>
                Batal
              </Btn>
              <Btn v="bad" className="flex-1 min-h-[44px]" disabled={submitting} onClick={handleReject}>
                {submitting?'Memproses...':'Tolak Pengajuan'}
              </Btn>
            </div>
          }
        >
          <div className="space-y-4">
            <p className="text-xs text-plum-600">
              Sampaikan alasan penolakan secara jelas agar mahasiswa dapat memilih waktu atau peralatan lain.
            </p>
            <div className="p-3 bg-panel rounded-xl border border-line/60 text-xs">
              <p className="font-bold text-plum-900">{rejectModal.tool} ({rejectModal.qty} Unit)</p>
              <p className="text-plum-500 mt-0.5">Pemohon: {rejectModal.who}</p>
            </div>
            <label className="block text-xs font-bold text-plum-700">
              Alasan Penolakan <span className="text-rose-500">*</span>
              <textarea
                rows="3"
                value={rejectReason}
                onChange={e=>setRejectReason(e.target.value)}
                placeholder="Contoh: Alat sedang dijadwalkan untuk praktikum modul reguler semester 5..."
                className="mt-1 w-full rounded-xl border border-line bg-white p-3 text-sm font-medium outline-none text-plum-900 focus:border-plum-600 transition placeholder:text-plum-400"
              />
            </label>
          </div>
        </Modal>
      )}

      {/* MODAL CATAT PINJAM MANUAL */}
      {man&&(
        <Modal
          title="Catat Peminjaman Fisik Manual"
          onClose={()=>setMan(false)}
          maxWidth="max-w-md"
          footer={
            <div className="flex gap-3">
              <Btn v="ghost" className="flex-1 min-h-[44px]" disabled={submitting} onClick={()=>setMan(false)}>
                Batal
              </Btn>
              <Btn className="flex-1 min-h-[44px]" disabled={submitting} onClick={handleAddManual}>
                {submitting?'Menyimpan...':'Simpan Transaksi'}
              </Btn>
            </div>
          }
        >
          <div className="space-y-4">
            <Field
              label="Nama Mahasiswa / Dosen"
              placeholder="Contoh: Budi Santoso"
              value={form.who}
              onChange={e=>{
                setForm({...form,who:e.target.value})
                if(errors.who) setErrors({...errors,who:''})
              }}
              error={errors.who}
            />

            <Field
              label="NIM / NIP Identitas"
              placeholder="220102099"
              value={form.nim}
              onChange={e=>{
                setForm({...form,nim:e.target.value})
                if(errors.nim) setErrors({...errors,nim:''})
              }}
              error={errors.nim}
            />

            {availableUnitsList.length>0?(
              <label className="block text-xs font-bold text-plum-700">
                Pilih Unit Alat Spesifik
                <select
                  value={form.selectedBarangIds[0]||''}
                  onChange={e=>{
                    const idNum=Number(e.target.value)
                    const unit=availableUnitsList.find(u=>u.id_barang===idNum)
                    setForm({
                      ...form,
                      selectedBarangIds:idNum?[idNum]:[],
                      tool:unit?unit.nama_barang:'',
                      qty:1
                    })
                    if(errors.tool) setErrors({...errors,tool:''})
                  }}
                  className="mt-1 w-full rounded-xl border border-line bg-white px-3.5 py-2.5 min-h-[44px] text-sm font-medium outline-none text-plum-900 focus:border-plum-600 transition"
                >
                  <option value="">-- Pilih unit barang tersedia --</option>
                  {availableUnitsList.map(u=>(
                    <option key={u.id_barang} value={u.id_barang}>
                      {u.kode_aset} — {u.nama_barang}
                    </option>
                  ))}
                </select>
                {errors.tool&&<span className="text-xs font-semibold text-rose-600 mt-1 block">{errors.tool}</span>}
              </label>
            ):(
              <Field
                label="Nama Alat Praktikum"
                placeholder="Multimeter Digital Fluke 87V"
                value={form.tool}
                onChange={e=>{
                  setForm({...form,tool:e.target.value})
                  if(errors.tool) setErrors({...errors,tool:''})
                }}
                error={errors.tool}
              />
            )}

            <div className="grid grid-cols-2 gap-3">
              <Field
                label="Jumlah Unit"
                type="number"
                min="1"
                value={form.qty}
                onChange={e=>{
                  setForm({...form,qty:e.target.value})
                  if(errors.qty) setErrors({...errors,qty:''})
                }}
                error={errors.qty}
              />

              <Field
                label="Tenggat Pengembalian"
                type="date"
                value={form.dueDate}
                onChange={e=>setForm({...form,dueDate:e.target.value})}
                helper="Opsional (Default 7 hari)"
              />
            </div>
          </div>
        </Modal>
      )}
    </>
  )
}
