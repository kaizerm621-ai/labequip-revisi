import {useState} from 'react'
import {
  Clock,Calendar,Boxes,ArrowUpRight,ChevronRight,
  ShieldAlert,BookOpen,QrCode,MapPin,CheckCircle2,
  Wrench,ArrowRight,Copy,Check
} from 'lucide-react'
import {Card,Badge,Btn,SafeImage,Modal,DeadlineBadge} from '../../components/ui.jsx'
import {calculateStudentFine} from '../../store.js'

export default function MhsBeranda({store:{s,toast},go}){
  const student=s.auth?.name
    ? {name:s.auth.name,nim:s.auth.nim||s.student?.nim||'220102045',prodi:s.auth.prodi||s.student?.prodi||'S1 Teknik Elektro / PTI'}
    : (s.student||{name:'Ahmad Fauzi',nim:'220102045',prodi:'S1 Teknik Elektro / PTI'})

  const [qrModal,setQrModal]=useState(null)
  const [copied,setCopied]=useState(false)

  // Filter personal loans for student
  const myLoans=(s.loans||[]).filter(l=>
    l.who?.toLowerCase().includes(student.name.toLowerCase())||
    l.meta?.includes(student.nim)||
    l.who===student.name
  )

  const activeLoans=myLoans.filter(l=>l.st==='Dipinjam'||l.st==='Siap Ambil')
  const waitingLoans=myLoans.filter(l=>l.st==='Menunggu')
  const borrowedLoans=myLoans.filter(l=>l.st==='Dipinjam')
  const readyLoans=myLoans.filter(l=>l.st==='Siap Ambil')

  // Returns and fine obligations
  const myReturns=(s.returns||[]).filter(r=>
    r.who?.toLowerCase().includes(student.name.toLowerCase())||
    r.meta?.includes(student.nim)||
    r.who===student.name
  )
  const totalFine=calculateStudentFine(s, student)

  // Nearest deadline
  const nearestDueLoan=borrowedLoans.length>0 ? borrowedLoans[0] : readyLoans[0]
  const nearestDueText=nearestDueLoan ? (nearestDueLoan.dueDate||'Sesuai SOP') : 'Bebas Tanggungan'

  const handleCopyId=(idStr)=>{
    navigator.clipboard?.writeText(idStr)
    setCopied(true)
    if(toast) toast(`ID ${idStr} disalin ke papan klip.`, 'info')
    setTimeout(()=>setCopied(false),2000)
  }

  // Metric cards configuration
  const metrics=[
    {
      title:'Sedang Dipinjam',
      val:`${borrowedLoans.length} Alat`,
      sub:borrowedLoans.length>0
        ?`${borrowedLoans.reduce((sum,l)=>sum+(Number(l.qty)||1),0)} Unit fisik aktif`
        :'Tidak ada alat aktif',
      icon:Boxes,
      badge:borrowedLoans.length>0?`${borrowedLoans.length} Transaksi`:'Nol Aktif',
      tone:'info',
      action:()=>go('m-peminjaman')
    },
    {
      title:'Menunggu Persetujuan',
      val:`${waitingLoans.length} Pengajuan`,
      sub:waitingLoans.length>0?'Dalam antrean verifikasi laboran':'Semua pengajuan diproses',
      icon:Clock,
      badge:waitingLoans.length>0?'Perlu Verifikasi':'Antrean Bersih',
      tone:waitingLoans.length>0?'warn':'ok',
      action:()=>go('m-peminjaman')
    },
    {
      title:'Tenggat Terdekat',
      val:nearestDueText,
      sub:borrowedLoans.length>0?'Batas waktu loket pkl 16:00 WIB':'Bebas tenggat aktif',
      icon:Calendar,
      badge:borrowedLoans.length>0?'Perlu Pengembalian':'Jadwal Aman',
      tone:borrowedLoans.length>0?'warn':'ok',
      action:()=>go('m-peminjaman')
    },
    {
      title:'Status Tanggungan',
      val:totalFine>0?`Rp ${totalFine.toLocaleString('id-ID')}`:'Rp 0',
      sub:totalFine>0?'Kompensasi perlu diselesaikan di loket':'Bebas denda dan ganti rugi',
      icon:ShieldAlert,
      badge:totalFine>0?'Ada Tanggungan':'Aman / Lunas',
      tone:totalFine>0?'bad':'ok',
      action:()=>go('m-riwayat')
    }
  ]

  return(
    <div className="space-y-8">
      {/* Header Greeting Banner */}
      <div className="bg-white p-6 sm:p-7 rounded-card border border-line/70 shadow-soft flex flex-col md:flex-row items-start md:items-center justify-between gap-5">
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-600 animate-pulse"/>
            <span className="text-xs font-bold uppercase tracking-wider text-plum-600">
              Portal Layanan Laboratorium Terpadu
            </span>
          </div>
          <h1 className="text-[1.625rem] font-black text-plum-900 tracking-tight leading-[1.25]">
            Selamat Datang, {student.name}
          </h1>
          <p className="text-[0.875rem] font-medium text-plum-600 mt-1 leading-[1.5]">
            NIM: <span className="font-mono font-bold tabular-nums text-plum-800">{student.nim}</span> • Program Studi {student.prodi}
          </p>
        </div>

        <div className="flex items-center gap-3 w-full md:w-auto">
          <Btn onClick={()=>go('m-katalog')} className="w-full md:w-auto shadow-sm">
            <Boxes size={15}/> Jelajahi Katalog Alat
          </Btn>
        </div>
      </div>

      {/* Bento Grid: 4 Metric Cards */}
      <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-5">
        {metrics.map(m=>{
          const Icon=m.icon
          return(
            <Card
              key={m.title}
              onClick={m.action}
              className="p-6 bg-white hover:border-plum-400/50 hover:-translate-y-0.5 hover:shadow-md transition-all cursor-pointer flex flex-col justify-between group"
            >
              <div>
                <div className="flex items-center justify-between mb-4">
                  <span className="text-xs font-bold text-plum-500 uppercase tracking-wider">
                    {m.title}
                  </span>
                  <div className="w-9 h-9 rounded-2xl bg-panel grid place-items-center text-plum-700 group-hover:bg-plum-600 group-hover:text-white transition">
                    <Icon size={18}/>
                  </div>
                </div>
                {/* Angka metrik: 24px/800 + tabular-nums */}
                <div className="text-[1.5rem] font-black text-plum-900 tracking-tight leading-[1.2] tabular-nums metric truncate">
                  {m.val}
                </div>
                <Badge t={m.tone} className="mt-1">
                  {m.badge}
                </Badge>
              </div>
              <div className="pt-4 mt-4 border-t border-line/50 flex items-center justify-between text-xs text-plum-700">
                <span className="truncate pr-2 font-medium">{m.sub}</span>
                <ArrowUpRight size={14} className="text-plum-400 group-hover:text-plum-800 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition shrink-0"/>
              </div>
            </Card>
          )
        })}
      </div>

      {/* Main Content: 2 Columns */}
      <div className="grid xl:grid-cols-[1.5fr_1fr] gap-8 items-start">
        {/* Left Column: Active Agenda */}
        <Card className="p-6 sm:p-7 bg-white border border-line/70">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-5 mb-6 border-b border-line/60">
            <div>
              <h2 className="text-lg font-extrabold text-plum-900">Agenda & Pengingat Aktif</h2>
              <p className="text-xs font-semibold text-plum-500 mt-0.5">
                Pantau kesiapan alat di loket lab dan jadwal pengembalian fisik
              </p>
            </div>
            <Btn v="ghost" onClick={()=>go('m-peminjaman')} className="text-xs">
              Peminjaman Saya ({myLoans.length}) <ChevronRight size={14}/>
            </Btn>
          </div>

          {activeLoans.length===0?(
            <div className="text-center py-12 px-4 rounded-2xl bg-canvas border border-line/60">
              <Boxes size={40} className="mx-auto text-plum-300 mb-3"/>
              <p className="font-bold text-plum-900 text-sm">Tidak ada alat yang sedang dipinjam saat ini.</p>
              <p className="text-xs text-plum-500 mt-1 max-w-sm mx-auto">
                Silakan cari modul, alat ukur, atau mikrokontroler di katalog untuk kegiatan praktikum Anda.
              </p>
              <Btn onClick={()=>go('m-katalog')} className="mt-4">
                Buka Katalog Alat
              </Btn>
            </div>
          ):(
            <div className="space-y-4">
              {activeLoans.map(loan=>{
                const asset=(s.assets||[]).find(a=>a.code===loan.code)
                const isReady=loan.st==='Siap Ambil'
                const isBorrowed=loan.st==='Dipinjam'
                return(
                  <div
                    key={loan.id}
                    className="p-5 rounded-2xl bg-canvas border border-line/70 hover:border-plum-300 transition-all flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"
                  >
                    <div className="flex items-center gap-4 min-w-0">
                      <div className="w-16 h-16 rounded-xl bg-panel border border-line/60 overflow-hidden shrink-0 grid place-items-center">
                        <SafeImage
                          src={asset?.img||`/img/${loan.code}.jpg`}
                          alt={loan.tool}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2 mb-1">
                          <span className="font-mono text-xs font-bold text-plum-700 bg-white px-2 py-0.5 rounded-md border border-line/50">
                            {loan.code}
                          </span>
                          <Badge t={isReady?'ok':'info'}>
                            {isReady?'Siap Diambil di Loket':'Sedang Dipinjam'}
                          </Badge>
                          {isBorrowed&&loan.dueDate&&<DeadlineBadge dueDate={loan.dueDate}/>}
                        </div>
                        <h4 className="font-bold text-sm text-plum-900 truncate">{loan.tool}</h4>
                        <p className="text-xs text-plum-600 mt-0.5">
                          Jumlah: <span className="font-bold text-plum-800">{loan.qty} Unit</span> • Tenggat: <span className="font-bold text-plum-900">{loan.dueDate||'Sesuai SOP'}</span>
                        </p>
                        <p className="text-xs text-plum-500 flex items-center gap-1 mt-1">
                          <MapPin size={11} className="shrink-0 text-plum-400"/> {asset?.loc||'Loket Pelayanan Lab'}
                        </p>
                      </div>
                    </div>

                    <div className="flex sm:flex-col items-end gap-2 w-full sm:w-auto justify-end pt-2 sm:pt-0 border-t sm:border-0 border-line/40">
                      <Btn
                        v={isReady?'dark':'ghost'}
                        onClick={()=>setQrModal(loan)}
                        className="w-full sm:w-auto text-xs min-h-[44px] py-2 shadow-xs"
                      >
                        <QrCode size={14}/> Tampilkan QR
                      </Btn>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </Card>

        {/* Right Column: Practical Guides & Lab Hours */}
        <div className="space-y-6">
          {/* Quick Step Guide */}
          <Card className="p-6 bg-panel border border-line/60">
            <div className="flex items-center gap-2 mb-4">
              <BookOpen size={18} className="text-plum-700"/>
              <h3 className="font-extrabold text-xs text-plum-900 uppercase tracking-wider">
                Alur Praktis Peminjaman Lab
              </h3>
            </div>
            <div className="space-y-3 text-xs text-plum-800">
              <div className="flex items-start gap-3 bg-white p-3.5 rounded-xl border border-line/50">
                <div className="w-6 h-6 rounded-full bg-plum-700 text-white font-black grid place-items-center shrink-0 text-xs">
                  1
                </div>
                <div>
                  <p className="font-extrabold text-plum-900">Pilih Alat & Ajukan Jadwal</p>
                  <p className="text-plum-600 text-xs mt-0.5">Buka katalog, periksa ketersediaan stok, dan kirim formulir keperluan praktikum.</p>
                </div>
              </div>

              <div className="flex items-start gap-3 bg-white p-3.5 rounded-xl border border-line/50">
                <div className="w-6 h-6 rounded-full bg-plum-700 text-white font-black grid place-items-center shrink-0 text-xs">
                  2
                </div>
                <div>
                  <p className="font-extrabold text-plum-900">Validasi Laboran & Tiket QR</p>
                  <p className="text-plum-600 text-xs mt-0.5">Saat pengajuan disetujui, tunjukkan tiket QR digital di loket serah-terima fisik laboratorium.</p>
                </div>
              </div>

              <div className="flex items-start gap-3 bg-white p-3.5 rounded-xl border border-line/50">
                <div className="w-6 h-6 rounded-full bg-plum-700 text-white font-black grid place-items-center shrink-0 text-xs">
                  3
                </div>
                <div>
                  <p className="font-extrabold text-plum-900">Kembalikan Tepat Waktu</p>
                  <p className="text-plum-600 text-xs mt-0.5">Pastikan kelengkapan probe dan kabel utuh sesuai SOP untuk menghindari denda keterlambatan.</p>
                </div>
              </div>
            </div>
          </Card>

          {/* Lab Rules Summary */}
          <Card className="p-6 bg-white border border-line/70">
            <div className="flex items-center gap-2 mb-3">
              <CheckCircle2 size={16} className="text-emerald-700"/>
              <h3 className="font-bold text-sm text-plum-900">Jam Layanan Laboratorium</h3>
            </div>
            <p className="text-xs text-plum-600 leading-relaxed font-medium">
              Loket Pelayanan Laboratorium buka hari <b>Senin – Jumat</b> pukul <b>08.00 – 16.00 WIB</b>. Pengembalian melewati tenggat dikenakan denda keterlambatan Rp 5.000 / hari kerja.
            </p>
            <div className="mt-4 pt-4 border-t border-line/50 flex items-center justify-between text-xs">
              <span className="text-plum-500 font-medium">Ada kendala alat praktikum?</span>
              <button
                onClick={()=>go('m-riwayat')}
                className="font-bold text-plum-700 hover:text-plum-900 underline cursor-pointer"
              >
                Laporkan di sini
              </button>
            </div>
          </Card>
        </div>
      </div>

      {/* QUICK TICKET QR MODAL */}
      {qrModal&&(
        <Modal
          title="Tiket QR Serah-Terima Loket"
          onClose={()=>setQrModal(null)}
          maxWidth="max-w-md"
        >
          <div className="space-y-4 text-center">
            <div className="p-5 rounded-2xl bg-white border-2 border-dashed border-plum-300 shadow-soft">
              <div className="flex justify-between items-center pb-3 mb-3 border-b border-line/60 text-left text-xs">
                <div>
                  <p className="font-extrabold text-plum-900">{qrModal.tool}</p>
                  <p className="text-xs font-mono text-plum-500">ID: #PINJAM-{String(qrModal.id).slice(-4)} • {qrModal.code}</p>
                </div>
                <Badge t={qrModal.st==='Siap Ambil'?'ok':'info'}>
                  {qrModal.st==='Siap Ambil'?'SIAP AMBIL':'DIPINJAM'}
                </Badge>
              </div>

              {/* QR Code SVG */}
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

              <div className="mt-2">
                <button
                  type="button"
                  onClick={()=>handleCopyId(`#PINJAM-${String(qrModal.id).slice(-4)}`)}
                  className="inline-flex items-center gap-1.5 font-mono text-xs font-bold text-plum-700 bg-panel px-3 py-1 rounded-full border border-line/60 hover:bg-input transition cursor-pointer"
                >
                  {copied?<Check size={12} className="text-emerald-700"/>:<Copy size={12}/>}
                  <span>#PINJAM-{String(qrModal.id).slice(-4)}</span>
                </button>
              </div>

              <div className="mt-3 text-xs text-left space-y-1 text-plum-600 pt-2 border-t border-line/40">
                <p>Peminjam: <b className="text-plum-900">{qrModal.who}</b></p>
                <p>Jumlah: <b className="text-plum-900">{qrModal.qty} Unit</b></p>
                <p>Tenggat: <b className="text-plum-900">{qrModal.dueDate||'Sesuai SOP'}</b></p>
              </div>
            </div>

            <p className="text-xs text-plum-500 leading-relaxed">
              Tunjukkan kode QR ini ke layar petugas <b>Laboran</b> di loket serah-terima fisik untuk verifikasi alat.
            </p>

            <Btn className="w-full" onClick={()=>setQrModal(null)}>
              Tutup Tiket
            </Btn>
          </div>
        </Modal>
      )}
    </div>
  )
}
