import {useState} from 'react'
import {
  QrCode,ChevronDown,ChevronUp,Calendar,Clock,MapPin,Info,CheckCircle2,
  Boxes,Trash2,Wrench,Copy,Check
} from 'lucide-react'
import {Badge,Btn,SearchBox,Tabs,PageHead,Pager,Modal,SafeImage,EmptyState,DeadlineBadge} from '../../components/ui.jsx'

const tabs=[
  ['all','Semua'],
  ['Menunggu','Menunggu Persetujuan'],
  ['Siap Ambil','Siap Diambil'],
  ['Dipinjam','Sedang Dipinjam'],
  ['Kembali','Dikembalikan'],
  ['Ditolak','Ditolak']
]

const toneMap={
  Menunggu:'warn',
  'Siap Ambil':'ok',
  Dipinjam:'info',
  Kembali:'ok',
  Ditolak:'bad'
}

const labelMap={
  Menunggu:'Menunggu Persetujuan',
  'Siap Ambil':'Siap Diambil di Loket',
  Dipinjam:'Sedang Dipinjam',
  Kembali:'Selesai Dikembalikan',
  Ditolak:'Ditolak Laboran'
}

export default function MhsPeminjaman({store:{s,up,addNotification,toast},go}){
  const [q,setQ]=useState('')
  const [tab,setTab]=useState('all')
  const [expandedId,setExpandedId]=useState(null) // Non-modal inline expandable
  const [qrTicket,setQrTicket]=useState(null) // Focused QR modal
  const [copied,setCopied]=useState(false)

  const student=s.auth?.name
    ? {name:s.auth.name,nim:s.auth.nim||s.student?.nim||'220102045',prodi:s.auth.prodi||s.student?.prodi||'S1 Teknik Elektro / PTI'}
    : (s.student||{name:'Ahmad Fauzi',nim:'220102045',prodi:'S1 Teknik Elektro / PTI'})

  // Filter personal loans for student
  const myLoans=(s.loans||[]).filter(l=>
    l.who?.toLowerCase().includes(student.name.toLowerCase())||
    l.meta?.includes(student.nim)||
    l.who===student.name
  )

  // Filter by tab and search query
  const filteredList=myLoans.filter(l=>{
    const matchTab=tab==='all'||l.st===tab
    const matchQ=(l.tool+l.code+(l.purpose||'')+(l.note||'')+l.st+String(l.id)).toLowerCase().includes(q.toLowerCase())
    return matchTab&&matchQ
  })

  const toggleExpand=(id)=>{
    setExpandedId(prev=>(prev===id?null:id))
  }

  const countByTab=(k)=>{
    if(k==='all') return myLoans.length
    return myLoans.filter(l=>l.st===k).length
  }

  const handleCopyId=(idStr)=>{
    navigator.clipboard?.writeText(idStr)
    setCopied(true)
    if(toast) toast(`ID ${idStr} disalin ke papan klip.`, 'info')
    setTimeout(()=>setCopied(false),2000)
  }

  // Cancel Loan Action (only for 'Menunggu')
  const cancelLoan=(loan)=>{
    if(confirm(`Batalkan pengajuan peminjaman untuk "${loan.tool}" (${loan.qty} unit)?`)){
      // Remove from loans
      up('loans',allLoans=>(allLoans||[]).filter(item=>item.id!==loan.id))

      // Restore stock in assets if applicable
      up('assets',allAssets=>(allAssets||[]).map(item=>{
        if(item.code===loan.code){
          const restoredStock=item.stock + (loan.qty||1)
          return {
            ...item,
            stock:restoredStock,
            st:restoredStock>3?'Tersedia':restoredStock>0?'Terbatas':'Dipinjam'
          }
        }
        return item
      }))

      if(addNotification){
        addNotification({
          target:'mahasiswa',
          who:student.name,
          title:'Pengajuan Dibatalkan',
          message:`Pengajuan peminjaman ${loan.tool} telah berhasil dibatalkan oleh Anda.`,
          type:'reminder',
          link:'m-peminjaman'
        })
      }

      if(toast) toast(`Pengajuan ${loan.tool} berhasil dibatalkan.`, 'info', 'Dibatalkan')
    }
  }

  return(
    <div className="space-y-6">
      <PageHead
        title="PEMINJAMAN SAYA"
        sub="Pantau status verifikasi pengajuan alat praktikum, akses detail jadwal serah-terima secara langsung, dan buka tiket QR saat pengambilan fisik di loket laboratorium."
        action={
          <Btn onClick={()=>go('m-katalog')}>
            <Boxes size={15}/> Ajukan Peminjaman Baru
          </Btn>
        }
      />

      {/* Filter and Search */}
      <div className="flex flex-col lg:flex-row gap-4 items-stretch lg:items-center justify-between bg-white p-4 rounded-card border border-line/70">
        <SearchBox
          value={q}
          onChange={setQ}
          ariaLabel="Cari peminjaman saya"
          ph="Cari nama alat, ID peminjaman, atau kode aset..."
        />
        <Tabs
          value={tab}
          onChange={setTab}
          items={tabs.map(([k,l])=>[k,`${l} (${countByTab(k)})`])}
        />
      </div>

      {/* Loan Items List with Inline Expandable */}
      <div className="space-y-4">
        {filteredList.map(loan=>{
          const isExpanded=expandedId===loan.id
          const asset=(s.assets||[]).find(a=>a.code===loan.code)
          const canShowQr=loan.st==='Siap Ambil'||loan.st==='Dipinjam'
          const canCancel=loan.st==='Menunggu'
          const isBorrowed=loan.st==='Dipinjam'

          return(
            <div
              key={loan.id}
              className="bg-white rounded-2xl border border-line/70 shadow-soft overflow-hidden transition-all hover:border-plum-300"
            >
              {/* Main Summary Header */}
              <div
                onClick={()=>toggleExpand(loan.id)}
                className="p-5 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 cursor-pointer select-none group"
              >
                <div className="flex items-center gap-4 min-w-0">
                  {/* Tool Thumbnail without caption */}
                  <div className="w-14 h-14 rounded-xl bg-panel border border-line/60 overflow-hidden shrink-0 grid place-items-center">
                    <SafeImage
                      src={asset?.img||`/img/${loan.code}.jpg`}
                      alt={loan.tool}
                      className="w-full h-full object-cover"
                    />
                  </div>

                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <span className="font-mono text-xs font-bold text-plum-700 bg-panel px-2.5 py-0.5 rounded-md border border-line/40">
                        {loan.code}
                      </span>
                      <span className="text-xs font-mono text-plum-500">
                        #PINJAM-{String(loan.id).slice(-4)}
                      </span>
                      <Badge t={toneMap[loan.st]}>
                        {labelMap[loan.st]||loan.st}
                      </Badge>
                      {isBorrowed&&loan.dueDate&&<DeadlineBadge dueDate={loan.dueDate}/>}
                    </div>
                    <h3 className="font-extrabold text-base text-plum-900 group-hover:text-plum-700 transition truncate">
                      {loan.tool}
                    </h3>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-plum-600 mt-1">
                      <span>Jumlah: <b className="text-plum-900">{loan.qty} Unit</b></span>
                      <span>•</span>
                      <span>Diajukan: {loan.date}</span>
                      {loan.dueDate&&(
                        <>
                          <span>•</span>
                          <span>Tenggat: <b className="text-plum-900">{loan.dueDate}</b></span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {/* Right Actions */}
                <div className="flex items-center gap-2 w-full md:w-auto justify-between md:justify-end pt-3 md:pt-0 border-t md:border-0 border-line/40">
                  {canShowQr&&(
                    <Btn
                      v={loan.st==='Siap Ambil'?'dark':'ghost'}
                      onClick={(e)=>{
                        e.stopPropagation()
                        setQrTicket(loan)
                      }}
                      className="text-xs min-h-[44px] sm:min-h-[38px] py-2 px-3 shadow-xs"
                    >
                      <QrCode size={14}/> Tampilkan QR
                    </Btn>
                  )}

                  {canCancel&&(
                    <Btn
                      v="bad"
                      onClick={(e)=>{
                        e.stopPropagation()
                        cancelLoan(loan)
                      }}
                      className="text-xs min-h-[44px] sm:min-h-[38px] py-2"
                    >
                      <Trash2 size={13}/> Batalkan
                    </Btn>
                  )}

                  <button
                    type="button"
                    className="flex items-center gap-1 text-xs font-bold text-plum-700 hover:text-plum-900 bg-canvas px-3 py-2 min-h-[44px] sm:min-h-[38px] rounded-full border border-line/60 transition cursor-pointer"
                  >
                    <span>{isExpanded?'Tutup Detail':'Buka Detail'}</span>
                    {isExpanded?<ChevronUp size={14}/>:<ChevronDown size={14}/>}
                  </button>
                </div>
              </div>

              {/* NON-MODAL EXPANDABLE / INLINE DETAIL */}
              {isExpanded&&(
                <div className="px-5 pb-5 pt-2 border-t border-line/50 bg-canvas/40 transition-all duration-180 ease-out">
                  <div className="grid md:grid-cols-3 gap-4 p-4 rounded-xl bg-white border border-line/60">
                    {/* Schedule & Location */}
                    <div className="space-y-1.5">
                      <p className="text-xs font-bold text-plum-500 uppercase tracking-wider flex items-center gap-1.5">
                        <MapPin size={13} className="text-plum-700"/> Lokasi & Loket Lab
                      </p>
                      <p className="text-xs font-extrabold text-plum-900">
                        {asset?.loc||'Loket Pelayanan Lab Elektronika'}
                      </p>
                      <p className="text-xs text-plum-500">
                        Jam Layanan: 08:00 – 16:00 WIB (Senin–Jumat)
                      </p>
                    </div>

                    {/* Purpose / Course */}
                    <div className="space-y-1.5">
                      <p className="text-xs font-bold text-plum-500 uppercase tracking-wider flex items-center gap-1.5">
                        <Calendar size={13} className="text-plum-700"/> Keperluan Praktikum
                      </p>
                      <p className="text-xs font-semibold text-plum-900 leading-snug">
                        {loan.purpose||'Praktikum Terjadwal Mandiri'}
                      </p>
                      <p className="text-xs text-plum-500">
                        Pemohon: {loan.who} ({student.nim})
                      </p>
                    </div>

                    {/* Laboran Note / Rejection Reason */}
                    <div className="space-y-1.5">
                      <p className="text-xs font-bold text-plum-500 uppercase tracking-wider flex items-center gap-1.5">
                        <Info size={13} className="text-plum-700"/> Catatan & Status Laboran
                      </p>
                      <p className="text-xs font-semibold text-plum-900">
                        {loan.note||'Pemeriksaan fisik dilakukan saat penyerahan alat di loket.'}
                      </p>
                      {loan.st==='Ditolak'&&(
                        <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-900 font-semibold mt-1">
                          Alasan Penolakan: {loan.note||'Ketersediaan jadwal bertabrakan atau alat dalam kalibrasi.'} Silakan pilih alat lain di katalog.
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Visual Process Stepper */}
                  <div className="mt-4 pt-3 border-t border-line/50 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div className="flex items-center gap-2">
                      <div className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-900 font-bold grid place-items-center text-xs">
                        1
                      </div>
                      <span className="font-semibold text-plum-900">Diajukan</span>
                      <span className="text-plum-300">→</span>
                      <div className={`w-5 h-5 rounded-full ${loan.st==='Ditolak'?'bg-rose-100 text-rose-800':loan.st!=='Menunggu'?'bg-emerald-100 text-emerald-900':'bg-amber-100 text-amber-900'} font-bold grid place-items-center text-xs`}>
                        2
                      </div>
                      <span className="font-semibold text-plum-900">
                        {loan.st==='Ditolak'?'Ditolak':'Verifikasi Laboran'}
                      </span>
                      <span className="text-plum-300">→</span>
                      <div className={`w-5 h-5 rounded-full ${loan.st==='Dipinjam'?'bg-emerald-100 text-emerald-900':'bg-stone-100 text-stone-600'} font-bold grid place-items-center text-xs`}>
                        3
                      </div>
                      <span className="font-semibold text-plum-900">Serah-Terima QR</span>
                    </div>

                    <div className="flex items-center gap-2">
                      {loan.st==='Dipinjam'&&(
                        <Btn
                          v="ghost"
                          onClick={()=>go('m-riwayat')}
                          className="text-xs min-h-[42px] sm:min-h-[36px] py-1.5 px-3"
                        >
                          <Wrench size={13}/> Laporkan Kendala
                        </Btn>
                      )}

                      {canShowQr&&(
                        <Btn
                          v="ok"
                          onClick={()=>setQrTicket(loan)}
                          className="text-xs min-h-[42px] sm:min-h-[36px] py-1.5 px-4"
                        >
                          <QrCode size={13}/> Tampilkan Tiket QR
                        </Btn>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )
        })}

        {filteredList.length===0&&(
          <EmptyState
            title="Tidak ada transaksi peminjaman pada tab ini"
            desc="Tidak ditemukan pengajuan atau peminjaman yang cocok dengan filter atau kata kunci Anda."
            onReset={()=>{setQ('');setTab('all')}}
            resetText="Bersihkan Filter & Pencarian"
          />
        )}
      </div>

      <Pager text={`Menampilkan 1–${filteredList.length} dari ${myLoans.length} peminjaman Anda`}/>

      {/* FOCUSED MODAL: QR Ticket */}
      {qrTicket&&(
        <Modal
          title="Tiket Digital Serah-Terima QR"
          onClose={()=>setQrTicket(null)}
          maxWidth="max-w-md"
        >
          <div className="space-y-4 text-center">
            {/* Ticket Card Style */}
            <div className="p-5 rounded-2xl bg-white border-2 border-dashed border-plum-300 shadow-soft">
              <div className="flex items-center justify-between pb-3 mb-4 border-b border-line/60 text-left">
                <div>
                  <span className="font-extrabold text-sm text-plum-900 tracking-tight">LabEquip Pass</span>
                  <p className="text-xs text-plum-500 font-semibold">Sistem Serah-Terima Laboratorium</p>
                </div>
                <Badge t="ok">VALID PASS</Badge>
              </div>

              {/* QR Code Container */}
              <div className="w-44 h-44 mx-auto bg-canvas rounded-2xl border-2 border-plum-600/30 p-2.5 grid place-items-center">
                <svg viewBox="0 0 160 160" className="w-full h-full text-plum-800">
                  <rect width="160" height="160" fill="white" rx="6"/>
                  <rect x="12" y="12" width="40" height="40" fill="#4a3e4e" rx="4"/>
                  <rect x="20" y="20" width="24" height="24" fill="white"/>
                  <rect x="26" y="26" width="12" height="12" fill="#4a3e4e"/>
                  <rect x="108" y="12" width="40" height="40" fill="#4a3e4e" rx="4"/>
                  <rect x="116" y="20" width="24" height="24" fill="white"/>
                  <rect x="122" y="26" width="12" height="12" fill="#4a3e4e"/>
                  <rect x="12" y="108" width="40" height="40" fill="#4a3e4e" rx="4"/>
                  <rect x="20" y="116" width="24" height="24" fill="white"/>
                  <rect x="26" y="122" width="12" height="12" fill="#4a3e4e"/>
                  <rect x="64" y="24" width="8" height="20" fill="#4a3e4e"/>
                  <rect x="80" y="16" width="16" height="8" fill="#4a3e4e"/>
                  <rect x="72" y="60" width="16" height="16" fill="#4a3e4e"/>
                  <rect x="24" y="64" width="16" height="8" fill="#4a3e4e"/>
                  <rect x="112" y="64" width="24" height="8" fill="#4a3e4e"/>
                  <rect x="60" y="96" width="28" height="8" fill="#4a3e4e"/>
                  <rect x="100" y="96" width="12" height="20" fill="#4a3e4e"/>
                  <rect x="124" y="116" width="16" height="16" fill="#4a3e4e"/>
                  <rect x="68" y="124" width="20" height="12" fill="#4a3e4e"/>
                </svg>
              </div>

              {/* Booking Code with Copy */}
              <div className="mt-3">
                <button
                  type="button"
                  onClick={()=>handleCopyId(`#PINJAM-${String(qrTicket.id).slice(-4)}`)}
                  className="inline-flex items-center gap-1.5 font-mono text-xs font-black text-plum-800 bg-panel px-3 py-1 rounded-full border border-line/60 hover:bg-input transition cursor-pointer"
                >
                  {copied?<Check size={12} className="text-emerald-700"/>:<Copy size={12}/>}
                  <span>#PINJAM-{String(qrTicket.id).slice(-4)} • {qrTicket.code}</span>
                </button>
              </div>

              {/* Details in ticket */}
              <div className="mt-4 pt-4 border-t border-line/50 text-left space-y-1.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-plum-500">Peminjam</span>
                  <span className="font-bold text-plum-900">{qrTicket.who}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-plum-500">Peralatan</span>
                  <span className="font-bold text-plum-900">{qrTicket.tool} ({qrTicket.qty} Unit)</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-plum-500">Tenggat Pengembalian</span>
                  <span className="font-bold text-plum-900">{qrTicket.dueDate||'Sesuai SOP'}</span>
                </div>
              </div>
            </div>

            <p className="text-xs text-plum-600 px-2 leading-relaxed">
              Tunjukkan kode QR ini ke layar petugas <b>Laboran</b> di loket laboratorium untuk validasi serah-terima fisik dan pengecekan kelengkapan alat.
            </p>

            <Btn className="w-full py-3" onClick={()=>setQrTicket(null)}>
              Tutup Tiket QR
            </Btn>
          </div>
        </Modal>
      )}
    </div>
  )
}
