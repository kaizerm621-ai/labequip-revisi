import {useCallback,useMemo,useState} from 'react'
import {
  ChevronRight,Boxes,RotateCcw,CheckCircle2,Clock,
  QrCode,ArrowRight,ShieldAlert,AlertTriangle,X,Camera
} from 'lucide-react'
import {Card,Btn,Badge,PageHead,Modal} from '../../components/ui.jsx'
import {QrCodeBox,QrScannerBox,findLoanByQrPayload} from '../../components/QrTools.jsx'

export default function Dashboard({store:{s,up,toast,approveLoan,rejectLoan,confirmHandoverQr},go}){
  const tasks=useMemo(()=>{
    const wait=(s.loans||[]).filter(l=>l.st==='Menunggu')
    const ready=(s.loans||[]).filter(l=>l.st==='Siap Ambil')
    return [...wait.map(l=>({l,kind:'approve'})),...ready.map(l=>({l,kind:'qr'}))]
  },[s.loans])

  const [qrModal,setQrModal]=useState(null)
  const [scanMode,setScanMode]=useState(false)
  const [rejectModal,setRejectModal]=useState(null)
  const [rejectReason,setRejectReason]=useState('')
  const [submitting,setSubmitting]=useState(false)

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
      if(toast) toast(`Pengajuan ${l.tool} (${l.who}) berhasil disetujui.`, 'ok', 'Disetujui')
    }finally{
      setSubmitting(false)
    }
  },[approveLoan,setStatus,submitting,toast])

  const handleReject=useCallback(async()=>{
    if(!rejectModal||submitting) return
    const reason=rejectReason.trim()||'Jadwal pemakaian bentrok dengan praktikum modul reguler.'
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
      }
      if(toast) toast(`Serah-terima fisik ${qrModal.tool} untuk ${qrModal.who} selesai. Tersinkron ke daftar Pengembalian.`, 'ok', 'Serah-Terima Berhasil')
      setScanMode(false)
      setQrModal(null)
    }finally{
      setSubmitting(false)
    }
  },[confirmHandoverQr,qrModal,submitting,toast])

  const handleScanHandover=useCallback(async(decodedText)=>{
    if(!qrModal||submitting) return
    const matched=findLoanByQrPayload(s.loans||[],decodedText)
    const target=matched && matched.st==='Siap Ambil' ? matched : qrModal
    if(!matched){
      if(toast) toast(`Kode "${decodedText}" tidak cocok dengan antrean serah-terima.`, 'bad', 'QR Tidak Cocok')
      setScanMode(false)
      return
    }
    if(matched.st!=='Siap Ambil'){
      if(toast) toast(`Transaksi #PINJAM-${matched.id} berstatus "${matched.st}", belum siap serah-terima.`, 'warn', 'Status Belum Siap')
      setScanMode(false)
      return
    }
    setSubmitting(true)
    try{
      if(confirmHandoverQr){
        const res=await confirmHandoverQr(target)
        if(!res?.ok) return
      }
      if(toast) toast(`QR terverifikasi! Serah-terima ${target.tool} untuk ${target.who} selesai.`, 'ok', 'Scan Serah-Terima Berhasil')
      setScanMode(false)
      setQrModal(null)
    }finally{
      setSubmitting(false)
    }
  },[confirmHandoverQr,qrModal,s.loans,submitting,toast])

  const {totalStock,availableAssets,totalAssets,stockPercentage}=useMemo(()=>{
    const assets=s.assets||[]
    const total=assets.reduce((sum,a)=>sum+(Number(a.stock)||0),0)
    const avail=assets.filter(a=>a.st==='Tersedia'||a.st==='Terbatas').length
    const count=assets.length
    return{
      totalStock:total,
      availableAssets:avail,
      totalAssets:count,
      stockPercentage:count>0?Math.round((avail/count)*100):0
    }
  },[s.assets])

  const {onTimeReturns,returnPercentage,lateReturnsCount}=useMemo(()=>{
    const rets=s.returns||[]
    const total=rets.length
    const onTime=rets.filter(r=>r.st==='Selesai'&&Number(r.fine)===0).length
    const late=rets.filter(r=>r.st==='Terlambat'||Number(r.fine)>0).length
    return{
      onTimeReturns:onTime,
      returnPercentage:total>0?Math.round((onTime/total)*100):100,
      lateReturnsCount:late
    }
  },[s.returns])

  return(
    <>
      <PageHead
        title="HALO, KELOMPOK 2 — ASISTEN LABORAN"
        sub="Pusat Manajemen Laboratorium Pendidikan Teknologi Informasi — FKIP Unsulbar • Monitoring inventaris, verifikasi antrean, dan serah-terima alat real-time"
      />

      <div className="grid xl:grid-cols-[1fr_320px] lg:grid-cols-[1fr_290px] gap-5">
        {/* Left Column: Tasks needing action */}
        <Card className="p-4 sm:p-5 flex flex-col justify-between bg-white border border-line/70">
          <div>
            <div className="flex flex-wrap justify-between items-start gap-3 border-b border-line/50 pb-4 mb-5">
              <div>
                <h2 className="text-[1.0625rem] font-bold text-plum-900 tracking-tight leading-[1.3]">Tugas Perlu Tindakan</h2>
                <p className="text-xs sm:text-[0.84rem] text-plum-500 font-medium mt-0.5 leading-[1.45]">Selesaikan verifikasi pengajuan agar praktikum mahasiswa berjalan lancar.</p>
              </div>
              <span className="flex items-center gap-2 bg-panel border border-line/60 rounded-full px-4 py-1.5 text-xs font-bold text-plum-800">
                <span className={`w-2 h-2 rounded-full ${tasks.length>0?'bg-amber-500':'bg-emerald-500'}`}/>
                {tasks.length} Tugas Menunggu
              </span>
            </div>

            <div className="space-y-4 lg:max-h-[540px] lg:overflow-y-auto lg:overscroll-contain lg:pr-1">
              {tasks.length===0&&(
                <div className="text-center py-14 px-4 bg-canvas rounded-2xl border border-line/60">
                  <CheckCircle2 size={36} className="mx-auto text-emerald-600 mb-2.5"/>
                  <p className="font-extrabold text-plum-900 text-sm">Semua antrean tugas telah selesai!</p>
                  <p className="text-xs text-plum-500 mt-1">Tidak ada pengajuan baru atau serah-terima tertunda saat ini.</p>
                </div>
              )}

              {tasks.map(({l,kind})=>{
                const isApprove=kind==='approve'
                return(
                  <div
                    key={l.id}
                    className="bg-canvas border border-line/70 rounded-2xl p-4 sm:p-5 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4 transition-all hover:border-plum-400/50 shadow-soft"
                  >
                    {/* Blok Konten: Status, Nama Alat Penuh, Rincian */}
                    <div className="w-full md:flex-1 min-w-0 space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge t={isApprove?'warn':'ok'}>
                          {isApprove?'Pengajuan Baru':'Siap Serah-Terima'}
                        </Badge>
                        <span className="text-xs font-mono text-plum-500 font-semibold shrink-0">
                          #PINJAM-{String(l.id).slice(-4)}
                        </span>
                      </div>

                      <h3 className="font-extrabold text-base text-plum-900 leading-snug whitespace-normal break-words">
                        {l.tool}
                      </h3>

                      <div className="text-xs text-plum-700 font-medium space-y-0.5">
                        <p className="whitespace-normal break-words">
                          Pemohon: <b className="text-plum-900">{l.who}</b> • Jumlah: <b className="text-plum-900">{l.qty} Unit</b>
                        </p>
                        <p className="text-plum-500 whitespace-normal break-words">
                          Diajukan: {l.date} • Keperluan: <span className="text-plum-800 font-semibold">{l.purpose||'Praktikum Modul'}</span>
                        </p>
                      </div>
                    </div>

                    {/* Blok Tombol Aksi: Di paling bawah pada layar ponsel */}
                    <div className="w-full md:w-auto pt-3 md:pt-0 border-t md:border-0 border-line/50 shrink-0">
                      {isApprove?(
                        <div className="flex items-center gap-2 w-full md:w-auto">
                          <Btn v="ok" onClick={()=>handleApprove(l)} className="flex-1 md:flex-initial min-h-[44px] sm:min-h-[38px] px-4">
                            Setujui
                          </Btn>
                          <Btn v="bad" onClick={()=>setRejectModal(l)} className="flex-1 md:flex-initial min-h-[44px] sm:min-h-[38px] px-4">
                            Tolak
                          </Btn>
                        </div>
                      ):(
                        <Btn v="dark" onClick={()=>setQrModal(l)} className="w-full md:w-auto min-h-[44px] sm:min-h-[38px] px-4 justify-center">
                          <QrCode size={14}/> Serah-Terima QR
                        </Btn>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>

          <div className="mt-8 pt-5 border-t border-line/50 flex items-center justify-between">
            <button
              onClick={()=>go('peminjaman')}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-plum-700 hover:text-plum-950 transition cursor-pointer"
            >
              Lihat semua antrean peminjaman <ChevronRight size={14}/>
            </button>
            <span className="text-xs text-plum-400 font-medium">Sinkronisasi otomatis</span>
          </div>
        </Card>

        {/* Right Column: Key Metrics & Status */}
        <div className="space-y-4">
          {/* Card 1: Ketersediaan Stok */}
          <Card className="p-4 sm:p-5 bg-white border border-line/70 flex flex-col justify-between">
            <div className="flex justify-between items-center mb-1.5">
              <h3 className="font-bold text-[0.9375rem] text-plum-900">Ketersediaan Stok Alat</h3>
              <span className="grid place-items-center w-7 h-7 rounded-full bg-panel text-plum-700 border border-line/40">
                <Boxes size={15}/>
              </span>
            </div>
            <div className="flex items-baseline gap-2 mt-1.5">
              <span className="text-[1.4375rem] sm:text-[1.5rem] font-extrabold text-plum-900 tracking-tight">{stockPercentage}%</span>
              <Badge t="ok">Stok Terjaga</Badge>
            </div>
            <div className="h-2 rounded-full bg-panel mt-3 p-0.5 border border-line/40 overflow-hidden">
              <div
                className="h-full rounded-full bg-emerald-600 transition-all duration-500"
                style={{width:`${stockPercentage}%`}}
              />
            </div>
            <p className="text-xs font-medium text-plum-600 mt-2.5 leading-relaxed">
              {availableAssets} dari {totalAssets} tipe inventaris siap dipinjam ({totalStock} unit fisik).
            </p>
          </Card>

          {/* Card 2: Tingkat Pengembalian Tepat Waktu */}
          <Card className="p-4 sm:p-5 bg-white border border-line/70 flex flex-col justify-between">
            <div className="flex justify-between items-center mb-1.5">
              <h3 className="font-bold text-[0.9375rem] text-plum-900">Kedisiplinan Pengembalian</h3>
              <span className="grid place-items-center w-7 h-7 rounded-full bg-panel text-plum-700 border border-line/40">
                <RotateCcw size={15}/>
              </span>
            </div>
            <div className="flex items-baseline gap-2 mt-1.5">
              <span className="text-[1.4375rem] sm:text-[1.5rem] font-extrabold text-plum-900 tracking-tight">{returnPercentage}%</span>
              <Badge t={lateReturnsCount>0?'warn':'ok'}>
                {lateReturnsCount>0?`${lateReturnsCount} Terlambat`:'100% Tepat Waktu'}
              </Badge>
            </div>
            <p className="text-xs font-semibold text-plum-700 mt-2.5">
              {onTimeReturns} Transaksi tepat waktu • {lateReturnsCount} Kena Denda
            </p>
            <p className="text-xs font-medium text-plum-500 mt-1 leading-relaxed">
              Tingkat kepatuhan pengembalian mahasiswa sesuai batas jam loket 16.00 WIB.
            </p>
            <div className="mt-4 pt-4 border-t border-line/50">
              <button
                onClick={()=>go('pengembalian')}
                className="flex items-center gap-1.5 text-xs font-bold text-plum-700 hover:text-plum-950 transition cursor-pointer"
              >
                Buka Log Pengembalian Lengkap <ChevronRight size={14}/>
              </button>
            </div>
          </Card>
        </div>
      </div>

      {/* MODAL SERAH-TERIMA QR DI LOKET */}
      {qrModal&&(
        <Modal
          title="Verifikasi Serah-Terima QR Fisik"
          onClose={()=>{setScanMode(false);setQrModal(null)}}
          maxWidth="max-w-md"
          footer={
            <div className="flex gap-3">
              <Btn v="ghost" className="flex-1 min-h-[44px]" disabled={submitting} onClick={()=>{setScanMode(false);setQrModal(null)}}>
                Batal
              </Btn>
              <Btn className="flex-1 min-h-[44px]" disabled={submitting} onClick={handleConfirmQr}>
                {submitting?'Memproses...':'Konfirmasi Serah-Terima'}
              </Btn>
            </div>
          }
        >
          <div className="space-y-4 text-center">
            {scanMode?(
              <QrScannerBox
                onScan={handleScanHandover}
                onClose={()=>setScanMode(false)}
                placeholder={`PINJAM:${qrModal.id_peminjaman||qrModal.id}`}
                helperText="Arahkan kamera ke tiket QR mahasiswa atau masukkan kode manual di bawah."
              />
            ):(
              <div className="p-5 rounded-2xl bg-white border-2 border-dashed border-plum-300">
                <div className="flex items-center justify-between pb-3 mb-3 border-b border-line/50 text-left text-xs">
                  <div>
                    <p className="font-extrabold text-plum-900">{qrModal.tool}</p>
                    <p className="font-mono text-plum-500 text-xs">Kode Aset: {qrModal.unitCodes?.length?qrModal.unitCodes.join(', '):qrModal.code}</p>
                  </div>
                  <Badge t="ok">VALID SCAN</Badge>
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
                  <p>Peminjam: <b className="text-plum-900">{qrModal.who}</b> ({qrModal.meta})</p>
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
                <Camera size={14}/> {scanMode?'Lihat Tiket QR':'Scan QR Kamera Mahasiswa'}
              </Btn>
            </div>

            <p className="text-xs text-plum-600 leading-relaxed">
              Pastikan kelengkapan aksesori dan probe alat telah dicek bersama mahasiswa sebelum konfirmasi serah-terima.
            </p>
          </div>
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
    </>
  )
}
