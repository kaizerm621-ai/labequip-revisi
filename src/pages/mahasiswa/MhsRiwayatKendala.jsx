import {useState} from 'react'
import {
  Wrench,AlertTriangle,CheckCircle,ShieldAlert,Plus,FileText,
  History,DollarSign,ArrowRight,CheckCircle2,Layers,AlertCircle
} from 'lucide-react'
import {Card,Badge,Btn,SearchBox,Tabs,PageHead,Pager,Modal,Field,EmptyState} from '../../components/ui.jsx'
import Table,{Td,Who} from '../../components/Table.jsx'
import {calculateStudentFine} from '../../store.js'

const tabs=[
  ['returns','Riwayat Pengembalian & Denda'],
  ['reports','Laporan Kendala Saya']
]

const toneMap={
  Selesai:'ok',
  Terlambat:'bad',
  Menunggu:'warn',
  Proses:'warn',
  Perbaikan:'info'
}

const severityTone={
  Ringan:'ok',
  Sedang:'warn',
  Berat:'bad'
}

export default function MhsRiwayatKendala({store:{s,up,addNotification,toast,createReport},go}){
  const [activeTab,setActiveTab]=useState('returns')
  const [q,setQ]=useState('')
  const [reportModal,setReportModal]=useState(false)
  const [formErrors,setFormErrors]=useState({})

  const student=s.auth?.name
    ? {id_pengguna:s.auth.id_pengguna,name:s.auth.name,nim:s.auth.nim||s.student?.nim||'H0724517',prodi:s.auth.prodi||s.student?.prodi||'Pendidikan Teknologi Informasi'}
    : (s.student||{id_pengguna:1,name:'Agussalim',nim:'H0724517',prodi:'Pendidikan Teknologi Informasi'})

  // Filter returns for student
  const myReturns=(s.returns||[]).filter(r=>
    (student.id_pengguna && r.id_peminjam===student.id_pengguna)||
    r.who?.toLowerCase().includes(student.name.toLowerCase())||
    r.meta?.includes(student.nim)||
    r.who===student.name
  )

  // Filter reports for student
  const myReports=(s.reports||[]).filter(r=>
    (student.id_pengguna && r.id_pelapor===student.id_pengguna)||
    r.who?.toLowerCase().includes(student.name.toLowerCase())||
    r.meta?.includes(student.nim)||
    r.who===student.name
  )

  // Report form state
  const [form,setForm]=useState({
    toolCode:s.assets?.[0]?.code||'ELK-ESP-015',
    idDetailKembali:'',
    issueType:'Kerusakan Komponen / Retak Fisik',
    severity:'Sedang',
    description:''
  })

  // Summary statistics
  const totalFine=calculateStudentFine(s, student)
  const completedReturns=myReturns.filter(r=>r.st==='Selesai').length
  const activeReports=myReports.filter(r=>r.st!=='Selesai').length

  const handleCreateReport=async()=>{
    const errors={}
    if(!form.description.trim()){
      errors.description='Mohon isi uraian kronologi dan detail kendala yang dialami.'
    }

    if(Object.keys(errors).length>0){
      setFormErrors(errors)
      if(toast) toast('Periksa kembali rincian deskripsi kendala.', 'bad', 'Validasi Gagal')
      return
    }

    setFormErrors({})
    const selectedAsset=(s.assets||[]).find(a=>a.code===form.toolCode)||{name:'Peralatan Lab',code:form.toolCode}
    let newReportId=`#LKP-2026-${String(14+(s.reports||[]).length).padStart(3,'0')}`

    if(createReport){
      const res=await createReport({
        toolCode:selectedAsset.code,
        toolName:selectedAsset.name,
        issueType:form.issueType,
        severity:form.severity,
        description:form.description.trim(),
        idDetailKembali:form.idDetailKembali||null,
        reporter:{id_pengguna:student.id_pengguna,name:student.name,nim:student.nim,meta:`NIM: ${student.nim} • Mahasiswa`}
      })
      if(!res?.ok) return
      if(res.id) newReportId=res.id
    }else{
      const newReport={
        id:newReportId,
        who:student.name,
        meta:`NIM: ${student.nim} • Mahasiswa`,
        tool:selectedAsset.name,
        code:selectedAsset.code,
        issue:`[${form.issueType}] ${form.description.trim()}`,
        severity:form.severity,
        date:new Date().toLocaleDateString('id-ID'),
        decision:'Menunggu verifikasi Asisten Laboratorium',
        st:'Proses',
        progress:'Laporan diterima • Menunggu inspeksi fisik loket'
      }
      up('reports',prevReports=>[newReport,...(prevReports||[])])
      if(addNotification){
        addNotification({
          target:'mahasiswa',
          who:student.name,
          title:`Laporan Kendala ${newReportId} Terkirim`,
          message:`Laporan kendala untuk ${selectedAsset.name} telah masuk ke sistem Laboran untuk ditindaklanjuti.`,
          type:'report',
          link:'m-riwayat'
        })
        addNotification({
          target:'laboran',
          who:'Kelompok 2',
          title:`Laporan Kendala Baru ${newReportId}`,
          message:`${student.name} melaporkan kendala pada ${selectedAsset.name} (${form.severity}).`,
          type:'report',
          link:'laporan'
        })
      }
    }

    if(toast) toast(`Laporan kendala ${newReportId} berhasil dikirim ke antrean Laboran.`, 'ok', 'Laporan Terkirim')

    setReportModal(false)
    setForm({
      toolCode:s.assets?.[0]?.code||'ELK-ESP-015',
      idDetailKembali:'',
      issueType:'Kerusakan Komponen / Retak Fisik',
      severity:'Sedang',
      description:''
    })
    setActiveTab('reports')
  }

  // Filtered lists
  const filteredReturns=myReturns.filter(r=>
    (r.tool+r.code+r.id+(r.cond||'')+(r.due||'')+(r.back||'')).toLowerCase().includes(q.toLowerCase())
  )

  const filteredReports=myReports.filter(r=>
    (r.tool+r.code+r.id+(r.issue||'')+(r.progress||'')+(r.decision||'')).toLowerCase().includes(q.toLowerCase())
  )

  return(
    <div className="space-y-6">
      <PageHead
        title="RIWAYAT & LAPORAN KENDALA"
        sub="Lihat arsip pengembalian alat tuntas, transparansi denda keterlambatan/kerusakan, dan sampaikan kendala teknis saat kegiatan praktikum ke Laboran."
        action={
          <Btn onClick={()=>{
            const hasCode=(s.assets||[]).some(a=>a.code===form.toolCode)
            if(!hasCode && s.assets?.[0]?.code){
              setForm(prev=>({...prev,toolCode:s.assets[0].code}))
            }
            setReportModal(true)
          }}>
            <Wrench size={15}/> Laporkan Kendala Alat
          </Btn>
        }
      />

      {/* Summary Statistics Cards */}
      <div className="grid sm:grid-cols-3 gap-4">
        <Card className="p-4 bg-white border border-line/70 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-200 grid place-items-center shrink-0">
            <CheckCircle size={20}/>
          </div>
          <div>
            <p className="text-[11px] font-bold text-plum-500 uppercase tracking-wider">Pengembalian Tuntas</p>
            <p className="text-[1.375rem] sm:text-[1.4375rem] font-extrabold text-plum-900 mt-0.5">{completedReturns} Transaksi</p>
            <p className="text-xs text-plum-500">Lolos verifikasi kondisi fisik lab</p>
          </div>
        </Card>

        <Card className="p-4 bg-white border border-line/70 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-700 border border-rose-200 grid place-items-center shrink-0">
            <DollarSign size={20}/>
          </div>
          <div>
            <p className="text-[11px] font-bold text-plum-500 uppercase tracking-wider">Total Denda Tercatat</p>
            <p className="text-[1.375rem] sm:text-[1.4375rem] font-extrabold text-plum-900 mt-0.5">
              Rp {totalFine.toLocaleString('id-ID')}
            </p>
            <p className="text-xs text-plum-500">
              {totalFine>0?'Kompensasi perlu diselesaikan di loket':'Bebas dari segala denda'}
            </p>
          </div>
        </Card>

        <Card className="p-4 bg-white border border-line/70 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-800 border border-amber-200 grid place-items-center shrink-0">
            <AlertTriangle size={20}/>
          </div>
          <div>
            <p className="text-[11px] font-bold text-plum-500 uppercase tracking-wider">Laporan Kendala Saya</p>
            <p className="text-[1.375rem] sm:text-[1.4375rem] font-extrabold text-plum-900 mt-0.5">{myReports.length} Laporan</p>
            <p className="text-xs text-plum-500">{activeReports} Kasus dalam penanganan teknisi</p>
          </div>
        </Card>
      </div>

      {/* Tabs and Search */}
      <div className="flex flex-col lg:flex-row gap-4 items-stretch lg:items-center justify-between bg-white p-4 rounded-card border border-line/70">
        <SearchBox
          value={q}
          onChange={setQ}
          ariaLabel="Cari riwayat atau laporan kendala"
          ph={activeTab==='returns'?'Cari alat, ID retur, kondisi pemeriksaan...':'Cari laporan kendala, status penanganan...'}
        />
        <Tabs
          value={activeTab}
          onChange={setActiveTab}
          items={[
            ['returns',`Riwayat Pengembalian (${myReturns.length})`],
            ['reports',`Laporan Kendala (${myReports.length})`]
          ]}
        />
      </div>

      {/* SECTION 1: RIWAYAT PENGEMBALIAN */}
      {activeTab==='returns'&&(
        <div className="space-y-4">
          {/* Desktop Table View */}
          <div className="hidden md:block">
            <Table heads={['ID RETUR','PERALATAN & KODE','TENGGAT VS KEMBALI','PEMERIKSAAN FISIK & QC','DENDA','STATUS']}>
              {filteredReturns.map(ret=>(
                <tr key={ret.id} className="hover:bg-canvas/50 transition">
                  <Td className="font-mono text-xs font-bold text-plum-800">
                    {ret.id}
                  </Td>
                  <Td>
                    <p className="font-bold text-plum-900">{ret.tool}</p>
                    <p className="text-xs font-mono text-plum-500">{ret.code} • {ret.qty}</p>
                  </Td>
                  <Td className="text-xs text-plum-700">
                    <p className="text-plum-500">{ret.due}</p>
                    <p className="font-semibold text-plum-900">{ret.back}</p>
                  </Td>
                  <Td className="text-xs">
                    <span className="font-medium text-plum-800">{ret.cond}</span>
                  </Td>
                  <Td>
                    {Number(ret.fine)>0?(
                      <span className="font-mono text-xs font-bold text-rose-700 bg-rose-50 px-2.5 py-1 rounded-full border border-rose-200">
                        Rp {Number(ret.fine).toLocaleString('id-ID')}
                      </span>
                    ):(
                      <span className="text-xs font-semibold text-emerald-800">Rp 0 (Tepat Waktu)</span>
                    )}
                  </Td>
                  <Td>
                    <Badge t={toneMap[ret.st]||'mute'}>
                      {ret.st==='Terlambat' ? 'Terlambat (Belum Kembali)' : (ret.st==='Selesai' && Number(ret.fine)>0 ? 'Selesai (Ada Denda)' : (ret.st==='Selesai' ? 'Selesai (Tuntas)' : ret.st))}
                    </Badge>
                  </Td>
                </tr>
              ))}
            </Table>
          </div>

          {/* Mobile Card View (< 768px) */}
          <div className="md:hidden space-y-3.5">
            {filteredReturns.map(ret=>(
              <div key={ret.id} className="bg-white rounded-card p-4 border border-line/70 shadow-soft space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="font-mono text-xs font-bold text-plum-700 block">{ret.id}</span>
                    <h3 className="text-sm font-bold text-plum-900 mt-0.5">{ret.tool}</h3>
                    <p className="text-xs font-mono text-plum-500">{ret.code} • {ret.qty}</p>
                  </div>
                  <Badge t={toneMap[ret.st]||'mute'}>
                    {ret.st==='Terlambat' ? 'Terlambat (Belum Kembali)' : (ret.st==='Selesai' && Number(ret.fine)>0 ? 'Selesai (Ada Denda)' : (ret.st==='Selesai' ? 'Selesai (Tuntas)' : ret.st))}
                  </Badge>
                </div>

                <div className="bg-canvas/60 rounded-xl p-3 text-xs space-y-1.5 border border-line/40">
                  <div className="flex items-center justify-between">
                    <span className="text-plum-500">Tenggat Jadwal:</span>
                    <span className="text-plum-800">{ret.due}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-plum-500">Dikembalikan:</span>
                    <span className="font-semibold text-plum-900">{ret.back}</span>
                  </div>
                  <div className="flex items-center justify-between pt-1 border-t border-line/40">
                    <span className="text-plum-500">Kompensasi Denda:</span>
                    {Number(ret.fine)>0?(
                      <span className="font-mono text-xs font-bold text-rose-700 bg-rose-50 px-2 py-0.5 rounded-full border border-rose-200">
                        Rp {Number(ret.fine).toLocaleString('id-ID')}
                      </span>
                    ):(
                      <span className="text-xs font-semibold text-emerald-800">Rp 0 (Bebas Denda)</span>
                    )}
                  </div>
                </div>

                {ret.cond&&(
                  <div className="text-xs text-plum-700 bg-panel/40 px-3 py-2 rounded-lg border border-line/30">
                    <span className="font-semibold text-plum-900 block mb-0.5">QC & Kondisi Fisik:</span>
                    {ret.cond}
                  </div>
                )}
              </div>
            ))}
          </div>

          {filteredReturns.length===0&&(
            <EmptyState
              title="Belum ada riwayat pengembalian"
              desc="Tidak ditemukan arsip pengembalian dengan kata kunci yang Anda cari."
              onReset={()=>setQ('')}
              resetText="Bersihkan Pencarian"
            />
          )}

          <Pager text={`Menampilkan 1–${filteredReturns.length} dari ${myReturns.length} pengembalian`}/>
        </div>
      )}

      {/* SECTION 2: LAPORAN KENDALA SAYA */}
      {activeTab==='reports'&&(
        <div className="space-y-4">
          {/* Desktop Table View */}
          <div className="hidden md:block">
            <Table heads={['ID LAPORAN','PERALATAN','DESKRIPSI KENDALA','TINGKAT URGENSI','TANGGAL','PROGRES & KEPUTUSAN LAB']}>
              {filteredReports.map(rep=>(
                <tr key={rep.id} className="hover:bg-canvas/50 transition">
                  <Td className="font-mono text-xs font-bold text-plum-800">
                    {rep.id}
                  </Td>
                  <Td>
                    <p className="font-bold text-plum-900">{rep.tool}</p>
                    <p className="text-xs font-mono text-plum-500">{rep.code}</p>
                  </Td>
                  <Td className="max-w-xs">
                    <p className="text-xs font-medium text-plum-900 leading-snug">{rep.issue}</p>
                  </Td>
                  <Td>
                    <Badge t={severityTone[rep.severity]||'warn'}>
                      {rep.severity||'Sedang'}
                    </Badge>
                  </Td>
                  <Td className="text-xs text-plum-700 font-medium">
                    {rep.date}
                  </Td>
                  <Td>
                    <Badge t={toneMap[rep.st]||'warn'}>{rep.progress}</Badge>
                    <p className="text-xs text-plum-600 font-semibold mt-1">
                      {rep.decision}
                    </p>
                  </Td>
                </tr>
              ))}
            </Table>
          </div>

          {/* Mobile Card View (< 768px) */}
          <div className="md:hidden space-y-3.5">
            {filteredReports.map(rep=>(
              <div key={rep.id} className="bg-white rounded-card p-4 border border-line/70 shadow-soft space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="font-mono text-xs font-bold text-plum-700 block">{rep.id}</span>
                    <h3 className="text-sm font-bold text-plum-900 mt-0.5">{rep.tool}</h3>
                    <p className="text-xs font-mono text-plum-500">{rep.code}</p>
                  </div>
                  <Badge t={severityTone[rep.severity]||'warn'}>
                    {rep.severity||'Sedang'}
                  </Badge>
                </div>

                <div className="bg-canvas/60 rounded-xl p-3 text-xs space-y-1.5 border border-line/40">
                  <div>
                    <span className="text-plum-500 block mb-0.5 font-medium">Deskripsi Kendala:</span>
                    <p className="font-semibold text-plum-900">{rep.issue}</p>
                  </div>
                  <div className="flex items-center justify-between pt-1 border-t border-line/40">
                    <span className="text-plum-500">Tanggal Lapor:</span>
                    <span className="text-plum-800">{rep.date}</span>
                  </div>
                  <div className="pt-1 border-t border-line/40">
                    <span className="text-plum-500 block mb-1 font-medium">Progres & Keputusan Lab:</span>
                    <Badge t={toneMap[rep.st]||'warn'}>{rep.progress}</Badge>
                    {rep.decision&&(
                      <p className="text-xs text-plum-600 font-semibold mt-1">
                        {rep.decision}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>

          {filteredReports.length===0&&(
            <EmptyState
              title="Tidak ada laporan kendala yang ditemukan"
              desc="Jika terjadi kendala alat praktikum di lab, Anda dapat membuat laporan baru dengan mengklik tombol di atas."
              onReset={()=>setQ('')}
              resetText="Bersihkan Pencarian"
            />
          )}

          <Pager text={`Menampilkan 1–${filteredReports.length} dari ${myReports.length} laporan kendala`}/>
        </div>
      )}

      {/* FOCUSED MODAL: Form Laporkan Kendala */}
      {reportModal&&(
        <Modal
          title="Laporkan Kendala atau Kerusakan Alat"
          onClose={()=>setReportModal(false)}
          maxWidth="max-w-lg"
          footer={
            <div className="flex gap-3">
              <Btn v="ghost" className="flex-1 min-h-[44px]" onClick={()=>setReportModal(false)}>
                Batal
              </Btn>
              <Btn className="flex-1 min-h-[44px]" onClick={handleCreateReport}>
                Kirim Laporan
              </Btn>
            </div>
          }
        >
          <div className="space-y-4">
            <p className="text-xs text-plum-600 leading-relaxed font-medium">
              Laporkan jika ada alat yang retak, mati daya, atau aksesori rusak selama praktikum agar Asisten Laboran dapat segera memvalidasi dan memproses tindak lanjut.
            </p>

            {/* Tool Selection */}
            <label className="block text-xs font-bold text-plum-700">
              Peralatan Laboratorium <span className="text-rose-500">*</span>
              <select
                value={form.toolCode}
                onChange={e=>setForm({...form,toolCode:e.target.value})}
                className="mt-1 w-full rounded-xl border border-line bg-white px-3.5 py-2.5 min-h-[44px] text-sm font-medium outline-none text-plum-900 focus:border-plum-600 transition"
              >
                {(s.assets||[]).map(a=>(
                  <option key={a.code} value={a.code}>
                    {a.name} ({a.code})
                  </option>
                ))}
              </select>
            </label>

            {/* Optional Return Detail Reference (id_detail_kembali nullable) */}
            {(s.returnDetails||[]).length>0&&(
              <label className="block text-xs font-bold text-plum-700">
                Referensi Pengembalian Terkait (Opsional)
                <select
                  value={form.idDetailKembali}
                  onChange={e=>setForm({...form,idDetailKembali:e.target.value})}
                  className="mt-1 w-full rounded-xl border border-line bg-white px-3.5 py-2.5 min-h-[44px] text-sm font-medium outline-none text-plum-900 focus:border-plum-600 transition"
                >
                  <option value="">Tanpa Referensi Pengembalian (Kendala Langsung)</option>
                  {(s.returnDetails||[]).map(dk=>(
                    <option key={dk.id_detail_kembali} value={dk.id_detail_kembali}>
                      #DET-{dk.id_detail_kembali} • {dk.kode_aset} ({dk.nama_barang})
                    </option>
                  ))}
                </select>
              </label>
            )}

            {/* Issue Type & Severity */}
            <div className="grid sm:grid-cols-2 gap-3">
              <label className="block text-xs font-bold text-plum-700">
                Kategori Kendala
                <select
                  value={form.issueType}
                  onChange={e=>setForm({...form,issueType:e.target.value})}
                  className="mt-1 w-full rounded-xl border border-line bg-white px-3.5 py-2.5 min-h-[44px] text-sm font-medium outline-none text-plum-900 focus:border-plum-600 transition"
                >
                  <option>Kerusakan Komponen / Retak Fisik</option>
                  <option>Alat Tidak Berfungsi / Mati Daya</option>
                  <option>Aksesori Kurang / Hilang</option>
                  <option>Kalibrasi / Nilai Ukur Tidak Akurat</option>
                  <option>Kendala Firmware / Konektivitas</option>
                  <option>Lainnya</option>
                </select>
              </label>

              <label className="block text-xs font-bold text-plum-700">
                Tingkat Urgensi / Kerusakan
                <select
                  value={form.severity}
                  onChange={e=>setForm({...form,severity:e.target.value})}
                  className="mt-1 w-full rounded-xl border border-line bg-white px-3.5 py-2.5 min-h-[44px] text-sm font-medium outline-none text-plum-900 focus:border-plum-600 transition"
                >
                  <option value="Ringan">Ringan (Fungsi normal, cacat kosmetik)</option>
                  <option value="Sedang">Sedang (Sebagian fitur tidak berfungsi)</option>
                  <option value="Berat">Berat (Mati total / tidak dapat digunakan)</option>
                </select>
              </label>
            </div>

            {/* Description Textarea with inline error */}
            <label className="block text-xs font-bold text-plum-700">
              Kronologi Kejadian & Uraian Kerusakan <span className="text-rose-500">*</span>
              <textarea
                rows="3"
                value={form.description}
                onChange={e=>{
                  setForm({...form,description:e.target.value})
                  if(formErrors.description) setFormErrors({...formErrors,description:''})
                }}
                placeholder="Contoh: Saat pengujian praktikum, sensor DHT22 mengalami retak soket terminal dan tidak terbaca di serial monitor..."
                className={`mt-1 w-full rounded-xl border p-3 text-sm font-medium outline-none transition-all duration-150 placeholder:text-plum-400 ${formErrors.description?'border-rose-500 bg-rose-50/40 focus:border-rose-600 animate-shake':'border-line bg-white focus:border-plum-600 text-plum-900'}`}
              />
              {formErrors.description&&(
                <p className="text-xs font-semibold text-rose-600 mt-1 animate-shake">{formErrors.description}</p>
              )}
            </label>

            <div className="p-3 rounded-xl bg-canvas border border-line/60 text-xs text-plum-700">
              Laporan Anda akan otomatis tercatat ke antrean dashboard Laboran pada halaman <b>Laporan Kerusakan & Kehilangan</b>.
            </div>
          </div>
        </Modal>
      )}
    </div>
  )
}
