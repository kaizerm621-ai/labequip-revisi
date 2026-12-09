import {useCallback,useMemo,useState} from 'react'
import {ScanLine,CheckCircle,AlertTriangle,Clock,DollarSign} from 'lucide-react'
import {Btn,Badge,SearchBox,Tabs,PageHead,Pager,Modal,Field,EmptyState,DeadlineBadge} from '../../components/ui.jsx'
import {QrScannerBox,findReturnByQrPayload} from '../../components/QrTools.jsx'
import Table,{Td,Who} from '../../components/Table.jsx'
import {countWorkingDaysLate} from '../../store.js'

const rp=n=>'Rp '+Number(n||0).toLocaleString('id-ID')
const tabs=[
  ['all','Semua'],
  ['Menunggu','Pengembalian Hari Ini'],
  ['Terlambat','Terlambat & Denda'],
  ['Selesai','Selesai']
]

const DEFAULT_QC_NOTES={
  baik:'Kondisi fisik baik dan lengkap',
  rusak_ringan:'Terdapat kerusakan ringan / cacat kosmetik pada unit atau aksesori',
  rusak_berat:'Unit mengalami kerusakan berat dan memerlukan servis / perbaikan',
  hilang:'Unit atau komponen utama dinyatakan hilang saat pengembalian'
}

const isAutoOrStaleNote=(note)=>{
  const t=String(note||'').trim()
  if(!t) return true
  if(/sedang dipinjam|menunggu scan qr|menunggu pemeriksaan fisik/i.test(t)) return true
  return Object.values(DEFAULT_QC_NOTES).includes(t)
}

export default function Pengembalian({store:{s,up,toast,completeReturn}}){
  const [q,setQ]=useState('')
  const [tab,setTab]=useState('all')
  const [activeModal,setActiveModal]=useState(null)
  const [actualReturnDate,setActualReturnDate]=useState(()=>new Date().toISOString().split('T')[0])
  const [days,setDays]=useState(0)
  const [lost,setLost]=useState(0)
  const [kondisiMasuk,setKondisiMasuk]=useState('baik')
  const [condNotes,setCondNotes]=useState(DEFAULT_QC_NOTES.baik)
  const [scanModal,setScanModal]=useState(false)
  const [submitting,setSubmitting]=useState(false)

  const fineLate=Number.isFinite(Number(s.settings?.fineLate))?Number(s.settings.fineLate):5000
  const fineLost=Number.isFinite(Number(s.settings?.fineLost))?Number(s.settings.fineLost):150000
  const totalFine=days*fineLate + lost*fineLost

  const openProcessModal=useCallback((ret)=>{
    const finished=ret.st==='Selesai'||ret.back?.startsWith('Kembali')
    const todayIso=new Date().toISOString().split('T')[0]
    setActiveModal(ret)

    if(finished){
      setActualReturnDate(ret.actualReturnDate||todayIso)
      setDays(Number(ret.daysLate ?? (fineLate>0?Math.round(Number(ret.fine)/fineLate):0))||0)
      setLost(Number(ret.lostCount||0))
      setKondisiMasuk(ret.kondisiMasuk||'baik')
      setCondNotes(ret.cond||DEFAULT_QC_NOTES.baik)
      return
    }

    const dueRef=ret.dueDate||ret.due
    const autoDays=countWorkingDaysLate(dueRef, new Date(todayIso+'T00:00:00'))
    setActualReturnDate(todayIso)
    setDays(autoDays)
    setLost(0)
    setKondisiMasuk('baik')
    setCondNotes(isAutoOrStaleNote(ret.cond)?DEFAULT_QC_NOTES.baik:ret.cond)
  },[fineLate])

  const handleReturnDateChange=(nextDate)=>{
    setActualReturnDate(nextDate)
    if(!activeModal || !nextDate) return
    const dueRef=activeModal.dueDate||activeModal.due
    const autoDays=countWorkingDaysLate(dueRef, new Date(nextDate+'T00:00:00'))
    setDays(autoDays)
  }

  const handleConditionChange=(nextCond)=>{
    setKondisiMasuk(nextCond)
    const maxUnits=activeModal?.detailLoans?.length||parseInt(activeModal?.qty,10)||1
    if(nextCond==='rusak_berat'||nextCond==='hilang'){
      setLost(prev=>(prev>0?Math.min(prev,maxUnits):1))
    }else{
      setLost(0)
    }
    if(isAutoOrStaleNote(condNotes)){
      setCondNotes(DEFAULT_QC_NOTES[nextCond]||DEFAULT_QC_NOTES.baik)
    }
  }

  const handleLostChange=(rawVal)=>{
    const maxUnits=activeModal?.detailLoans?.length||parseInt(activeModal?.qty,10)||1
    const nextLost=Math.max(0,Math.min(maxUnits,parseInt(rawVal,10)||0))
    setLost(nextLost)
    if(nextLost>0){
      const targetCond=(kondisiMasuk==='rusak_berat'||kondisiMasuk==='hilang')?kondisiMasuk:'rusak_berat'
      setKondisiMasuk(targetCond)
      if(isAutoOrStaleNote(condNotes)){
        setCondNotes(DEFAULT_QC_NOTES[targetCond])
      }
    }else if(kondisiMasuk==='rusak_berat'||kondisiMasuk==='hilang'){
      setKondisiMasuk('baik')
      if(isAutoOrStaleNote(condNotes)){
        setCondNotes(DEFAULT_QC_NOTES.baik)
      }
    }
  }

  const handleFinish=useCallback(async()=>{
    if(!activeModal||submitting) return
    setSubmitting(true)
    try{
      if(completeReturn){
        const res=await completeReturn({
          activeModal,
          days,
          lost,
          condNotes,
          kondisiMasuk,
          actualReturnDate
        })
        if(!res?.ok) return
      }else{
        const isLate=totalFine>0||days>0
        const finalCond=isAutoOrStaleNote(condNotes)?(DEFAULT_QC_NOTES[kondisiMasuk]||DEFAULT_QC_NOTES.baik):condNotes.trim()

        up('returns',a=>(a||[]).map(r=>r.id===activeModal.id?{
          ...r,
          st:'Selesai',
          isLate:isLate,
          daysLate:days,
          lostCount:lost,
          kondisiMasuk,
          actualReturnDate,
          fine:totalFine,
          cond:finalCond,
          back:`Kembali ${new Date(actualReturnDate+'T00:00:00').toLocaleDateString('id-ID')} (Diverifikasi)`
        }:r))

        // T01 / B04: Hubungkan peminjaman terkait saat pengembalian selesai
        if(activeModal.loanId){
          up('loans',loans=>(loans||[]).map(l=>l.id===activeModal.loanId?{
            ...l,
            st:'Kembali',
            returnId:activeModal.id,
            note:`Alat telah dikembalikan (${new Date(actualReturnDate+'T00:00:00').toLocaleDateString('id-ID')}) • Berita Acara ${activeModal.id}`
          }:l))
        }
      }

      if(toast) toast(`Pengembalian ${activeModal.id} (${activeModal.tool}) selesai diverifikasi. ${totalFine>0?`Denda: ${rp(totalFine)}`:''}`, 'ok', 'Pengembalian Selesai')
      setActiveModal(null)
      setDays(0)
      setLost(0)
      setKondisiMasuk('baik')
    }finally{
      setSubmitting(false)
    }
  },[activeModal,completeReturn,days,lost,condNotes,kondisiMasuk,actualReturnDate,submitting,totalFine,up,toast])

  const handleQuickScanSimulate=useCallback((ret)=>{
    setScanModal(false)
    openProcessModal(ret)
    if(toast) toast(`QR Aset ${ret.code} terbaca. Membuka form verifikasi pengembalian.`, 'info', 'QR Terdeteksi')
  },[openProcessModal,toast])

  const handleRealScan=useCallback((decodedText)=>{
    const matched=findReturnByQrPayload(s.returns||[],decodedText)
    if(!matched){
      if(toast) toast(`Kode QR "${decodedText}" tidak cocok dengan transaksi pengembalian.`, 'bad', 'QR Tidak Ditemukan')
      return
    }
    setScanModal(false)
    openProcessModal(matched)
    if(toast) toast(`QR ${matched.code} (${matched.tool}) terbaca. Membuka verifikasi pengembalian.`, 'ok', 'QR Terdeteksi')
  },[s.returns,openProcessModal,toast])

  const isTodayReturn=(r)=>{
    return r.st==='Menunggu' || (r.due&&r.due.toLowerCase().includes('hari ini')) || (r.back&&r.back.toLowerCase().includes('hari ini'))
  }

  const tabCounts=useMemo(()=>{
    const items=s.returns||[]
    return {
      all:items.length,
      Menunggu:items.filter(isTodayReturn).length,
      Terlambat:items.filter(r=>r.st==='Terlambat'||Number(r.fine)>0).length,
      Selesai:items.filter(r=>r.st==='Selesai').length
    }
  },[s.returns])

  const countByTab=useCallback((k)=>tabCounts[k]||0,[tabCounts])

  const list=useMemo(()=>(s.returns||[]).filter(r=>{
    const matchTab=tab==='all'
      || (tab==='Menunggu' ? isTodayReturn(r)
      : tab==='Terlambat' ? (r.st==='Terlambat'||Number(r.fine)>0)
      : r.st===tab)
    const matchQ=(r.who+r.id+r.code+r.tool+(r.cond||'')).toLowerCase().includes(q.toLowerCase())
    return matchTab&&matchQ
  }),[s.returns,tab,q])

  return(
    <>
      <PageHead
        title="PENCATATAN PENGEMBALIAN & KONDISI"
        sub="Verifikasi pemindaian QR aset saat dikembalikan, periksa kelengkapan fisik, dan kalkulasi denda keterlambatan/kerusakan"
        action={
          <Btn onClick={()=>setScanModal(true)}>
            <ScanLine size={15}/> Scan Pengembalian (QR)
          </Btn>
        }
      />

      {/* Search & Tabs */}
      <div className="flex flex-col lg:flex-row gap-4 items-stretch lg:items-center justify-between mb-5 bg-white p-4 rounded-card border border-line/70">
        <SearchBox
          value={q}
          onChange={setQ}
          ariaLabel="Cari pengembalian"
          ph="Cari nama peminjam, ID transaksi (#RET), alat..."
        />
        <Tabs
          value={tab}
          onChange={setTab}
          items={tabs.map(([k,l])=>[k,`${l} (${countByTab(k)})`])}
        />
      </div>

      {/* Main Table - Desktop */}
      <div className="hidden md:block">
        <Table heads={['ID TRANSAKSI','PEMINJAM & NIM','DETAIL ALAT','TENGGAT VS KEMBALI','PEMERIKSAAN FISIK & QC','STATUS & DENDA','AKSI OPERASIONAL']}>
          {list.map(r=>{
            const isFinished=r.st==='Selesai'||r.back?.startsWith('Kembali')
            return(
              <tr key={r.id} className="hover:bg-canvas/50 transition">
                <Td className="font-mono text-xs">
                  <span className="font-bold text-plum-900 block">{r.id}</span>
                  {r.loanId&&(
                    <span className="text-[11px] text-plum-500 font-semibold block mt-0.5">#PINJAM-{String(r.loanId).slice(-4)}</span>
                  )}
                </Td>
                <Td>
                  <Who a={r.who} b={r.meta||'Mahasiswa PTI'}/>
                </Td>
                <Td>
                  <p className="font-bold text-plum-900">{r.tool}</p>
                  <p className="text-xs text-plum-500 font-medium">
                    <span className="font-mono font-bold text-plum-700">{r.code}</span> • {r.qty}
                  </p>
                </Td>
                <Td className="text-xs">
                  <p className="text-plum-500">{r.due}</p>
                  <p className="font-semibold text-plum-900 mt-0.5">{r.back}</p>
                </Td>
                <Td className="text-xs font-medium text-plum-800 max-w-xs">
                  {r.cond}
                </Td>
                <Td>
                  <Badge t={isFinished ? (Number(r.fine) > 0 ? 'warn' : 'ok') : (r.st === 'Terlambat' ? 'bad' : 'warn')}>
                    {isFinished
                      ? (Number(r.fine) > 0 ? `Selesai • Denda ${rp(r.fine)}` : 'Selesai (Tuntas)')
                      : (r.st === 'Terlambat' ? `Terlambat (${rp(r.fine)})` : 'Menunggu Loket')}
                  </Badge>
                </Td>
                <Td>
                  {isFinished?(
                    <Btn v="ghost" className="text-xs py-1.5 px-3" onClick={()=>openProcessModal(r)}>
                      Lihat Berita Acara
                    </Btn>
                  ):(
                    <Btn className="text-xs py-1.5 px-3 shadow-xs" onClick={()=>openProcessModal(r)}>
                      {r.st==='Menunggu'?'Scan & Verifikasi':'Proses Kembali'}
                    </Btn>
                  )}
                </Td>
              </tr>
            )
          })}
        </Table>
      </div>

      {/* Mobile Card View (< 768px) */}
      <div className="md:hidden space-y-3.5">
        {list.map(r=>{
          const isFinished=r.st==='Selesai'||r.back?.startsWith('Kembali')

          return(
            <div key={r.id} className="bg-white rounded-card p-4 border border-line/70 shadow-soft space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="font-mono text-xs font-bold text-plum-700 block">{r.id}</span>
                  {r.loanId&&(
                    <span className="font-mono text-[11px] text-plum-500 font-semibold block">#PINJAM-{String(r.loanId).slice(-4)}</span>
                  )}
                  <h3 className="text-sm font-bold text-plum-900 mt-0.5">{r.tool}</h3>
                  <p className="text-xs text-plum-500 font-medium font-mono">Kode: {r.code} • {r.qty}</p>
                </div>
                <Badge t={isFinished ? (Number(r.fine) > 0 ? 'warn' : 'ok') : (r.st === 'Terlambat' ? 'bad' : 'warn')}>
                  {isFinished
                    ? (Number(r.fine) > 0 ? `Selesai • Denda ${rp(r.fine)}` : 'Selesai (Tuntas)')
                    : (r.st === 'Terlambat' ? `Terlambat (${rp(r.fine)})` : 'Menunggu Loket')}
                </Badge>
              </div>

              <div className="bg-canvas/60 rounded-xl p-3 text-xs space-y-1.5 border border-line/40">
                <div className="flex items-center justify-between">
                  <span className="text-plum-500">Peminjam:</span>
                  <span className="font-bold text-plum-900">{r.who}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-plum-500">Identitas:</span>
                  <span className="text-plum-700 font-medium">{r.meta||'Mahasiswa PTI'}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-plum-500">Tenggat:</span>
                  <span className="text-plum-800">{r.due}</span>
                </div>
                <div className="flex items-center justify-between pt-1 border-t border-line/40">
                  <span className="text-plum-500">Pengembalian:</span>
                  <span className="font-semibold text-plum-900">{r.back}</span>
                </div>
              </div>

              {r.cond&&(
                <div className="text-xs text-plum-700 bg-panel/40 px-3 py-2 rounded-lg border border-line/30">
                  <span className="font-semibold text-plum-900 block mb-0.5">QC & Kondisi Fisik:</span>
                  {r.cond}
                </div>
              )}

              <div className="pt-2 border-t border-line/50">
                {isFinished?(
                  <Btn v="ghost" className="w-full min-h-[44px] text-xs py-2 px-3" onClick={()=>openProcessModal(r)}>
                    Lihat Berita Acara
                  </Btn>
                ):(
                  <Btn className="w-full min-h-[44px] text-xs py-2 px-3 shadow-xs" onClick={()=>openProcessModal(r)}>
                    {r.st==='Menunggu'?'Scan & Verifikasi':'Proses Kembali'}
                  </Btn>
                )}
              </div>
            </div>
          )
        })}
      </div>

      {list.length===0&&(
        <EmptyState
          title="Tidak ada riwayat pengembalian pada tab ini"
          desc="Tidak ditemukan arsip pengembalian dengan kriteria pencarian yang Anda tentukan."
          onReset={()=>{setQ('');setTab('all')}}
          resetText="Reset Semua Filter"
        />
      )}

      <Pager text={`Menampilkan 1–${list.length} dari ${(s.returns||[]).length} transaksi pengembalian`}/>

      {/* MODAL PROSES PENGEMBALIAN & KALKULASI DENDA */}
      {activeModal&&(()=>{
        const isFinished = activeModal.st==='Selesai' || activeModal.back?.startsWith('Kembali')
        return(
        <Modal
          title={isFinished ? `Berita Acara Pengembalian: ${activeModal.id}` : `Pemeriksaan Fisik Pengembalian: ${activeModal.id}`}
          onClose={()=>setActiveModal(null)}
          maxWidth="max-w-md"
          footer={
            <div className="flex gap-3">
              <Btn v="ghost" className="flex-1 min-h-[44px]" disabled={submitting} onClick={()=>setActiveModal(null)}>
                {isFinished ? 'Tutup Berita Acara' : 'Batal'}
              </Btn>
              {!isFinished && (
                <Btn className="flex-1 min-h-[44px]" disabled={submitting} onClick={handleFinish}>
                  {submitting ? 'Menyimpan...' : 'Selesaikan Pengembalian'}
                </Btn>
              )}
            </div>
          }
        >
          <div className="space-y-4">
            <div className="p-3.5 rounded-xl bg-panel border border-line/60 text-xs">
              <p className="font-extrabold text-plum-900">{activeModal.tool} ({activeModal.code})</p>
              <p className="text-plum-600 mt-0.5">Peminjam: <b className="text-plum-800">{activeModal.who}</b> ({activeModal.meta})</p>
              <p className="text-plum-500 mt-0.5">{activeModal.due}</p>
            </div>

            {isFinished && (
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-xs text-emerald-800 font-semibold flex items-center gap-2">
                <CheckCircle size={14}/> Transaksi ini telah selesai diverifikasi dan dikunci (hanya-baca).
              </div>
            )}

            <Field
              label="Tanggal Kembali Aktual"
              type="date"
              value={actualReturnDate}
              onChange={e=>handleReturnDateChange(e.target.value)}
              helper={activeModal.dueDate?`Tenggat: ${activeModal.dueDate}`:'Hari keterlambatan dihitung otomatis'}
              disabled={isFinished}
            />

            <div className="grid grid-cols-2 gap-3">
              <Field
                label="Hari Keterlambatan"
                type="number"
                min="0"
                value={days}
                onChange={e=>setDays(Math.max(0, parseInt(e.target.value,10)||0))}
                helper={`Tarif: ${rp(fineLate)}/hari`}
                disabled={isFinished}
              />

              <Field
                label="Unit Rusak Berat / Hilang"
                type="number"
                min="0"
                max={activeModal.detailLoans?.length||parseInt(activeModal.qty,10)||1}
                value={lost}
                onChange={e=>handleLostChange(e.target.value)}
                helper={`Tarif: ${rp(fineLost)}/unit`}
                disabled={isFinished}
              />
            </div>

            <label className="block text-xs font-bold text-plum-700">
              Kondisi Fisik Masuk
              <select
                value={kondisiMasuk}
                onChange={e=>handleConditionChange(e.target.value)}
                disabled={isFinished}
                className={`mt-1 w-full rounded-xl border border-line px-3.5 py-2.5 min-h-[44px] text-sm font-medium outline-none text-plum-900 focus:border-plum-600 transition ${isFinished?'bg-panel opacity-70 cursor-not-allowed':'bg-white'}`}
              >
                <option value="baik">Baik (Lengkap & Normal)</option>
                <option value="rusak_ringan">Rusak Ringan (Cacat Kosmetik / Kabel)</option>
                <option value="rusak_berat">Rusak Berat (Perlu Servis / Perbaikan)</option>
                <option value="hilang">Hilang</option>
              </select>
            </label>

            <label className="block text-xs font-bold text-plum-700">
              Catatan Pemeriksaan Fisik &amp; QC
              <input
                type="text"
                value={condNotes}
                onChange={e=>setCondNotes(e.target.value)}
                placeholder="Contoh: Lengkap dengan kabel power dan probe uji"
                readOnly={isFinished}
                disabled={isFinished}
                className={`mt-1 w-full rounded-xl border border-line px-3.5 py-2 text-sm font-medium outline-none text-plum-900 focus:border-plum-600 transition ${isFinished?'bg-panel opacity-70 cursor-not-allowed':'bg-white'}`}
              />
            </label>

            {/* Total fine calculation box */}
            <div className="rounded-xl bg-white border border-line/70 p-3.5 flex justify-between items-center text-xs">
              <div>
                <p className="font-bold text-plum-700">Total Kompensasi Denda</p>
                <p className="text-xs text-plum-500">
                  {days>0?`${days} hari terlambat`:''} {lost>0?`${days>0?'• ':''}${lost} unit ${kondisiMasuk==='hilang'?'hilang':'rusak berat'}`:''} {totalFine===0?'Bebas Denda':''}
                </p>
              </div>
              <span className={`text-base font-black ${totalFine>0?'text-rose-700':'text-emerald-700'}`}>
                {rp(totalFine)}
              </span>
            </div>
          </div>
        </Modal>
        )
      })()}

      {/* MODAL SCAN PENGEMBALIAN QR */}
      {scanModal&&(
        <Modal
          title="Scan QR Pengembalian Alat"
          onClose={()=>setScanModal(false)}
          maxWidth="max-w-md"
          footer={
            <Btn v="ghost" className="w-full min-h-[44px]" onClick={()=>setScanModal(false)}>
              Tutup Scanner
            </Btn>
          }
        >
          <div className="space-y-4 text-center">
            <QrScannerBox
              onScan={handleRealScan}
              onClose={()=>setScanModal(false)}
              placeholder="PINJAM:1, #RET-..., atau ELK-OSC-001"
              helperText="Pindai tiket QR peminjaman / label QR aset dengan kamera, atau masukkan kode manual."
            />

            {(s.returns||[]).filter(r=>r.st!=='Selesai').length>0&&(
              <div className="space-y-2 text-left max-h-40 overflow-y-auto overscroll-contain pt-1">
                <p className="text-[11px] font-bold uppercase tracking-wider text-plum-500">Atau Pilih Cepat Antrean Aktif:</p>
                {(s.returns||[]).filter(r=>r.st!=='Selesai').slice(0,3).map(item=>(
                  <button
                    key={item.id}
                    onClick={()=>handleQuickScanSimulate(item)}
                    className="w-full p-3 rounded-xl bg-panel border border-line/70 hover:border-plum-400 flex items-center justify-between text-xs transition cursor-pointer min-h-[44px]"
                  >
                    <div>
                      <p className="font-extrabold text-plum-900">{item.tool}</p>
                      <p className="text-xs text-plum-500 font-mono">{item.code} • {item.who}</p>
                    </div>
                    <Badge t="warn">Proses</Badge>
                  </button>
                ))}
              </div>
            )}
          </div>
        </Modal>
      )}
    </>
  )
}
