import {useCallback,useMemo,useState} from 'react'
import {Plus,Wrench,CheckCircle2,AlertTriangle,Clock} from 'lucide-react'
import {Btn,Badge,SearchBox,Tabs,PageHead,Pager,Modal,Field,EmptyState} from '../../components/ui.jsx'
import Table,{Td,Who} from '../../components/Table.jsx'

const tabs=[
  ['all','Semua'],
  ['Perbaikan','Dalam Perbaikan'],
  ['Proses','Investigasi / Verifikasi'],
  ['Selesai','Kasus Selesai']
]

const T={
  Proses:'warn',
  Perbaikan:'info',
  Selesai:'ok'
}

export default function Laporan({store:{s,up,toast,createReport,updateReportProgress,resolveReport}}){
  const [q,setQ]=useState('')
  const [tab,setTab]=useState('all')
  const [createModal,setCreateModal]=useState(false)
  const [activeReport,setActiveReport]=useState(null)
  const [form,setForm]=useState({tool:'',code:'',issue:'',severity:'Sedang',idDetailKembali:''})
  const [progressNote,setProgressNote]=useState('')
  const [decisionType,setDecisionType]=useState('perbaikan')
  const [submitting,setSubmitting]=useState(false)
  const [errors,setErrors]=useState({})

  const handleCreate=async()=>{
    if(submitting) return
    const newErrors={}
    if(!form.tool.trim()) newErrors.tool='Nama peralatan wajib diisi.'
    if(!form.issue.trim()) newErrors.issue='Uraian kendala wajib diisi.'

    if(Object.keys(newErrors).length>0){
      setErrors(newErrors)
      if(toast) toast('Periksa kembali data formulir laporan.', 'bad', 'Validasi Gagal')
      return
    }

    setErrors({})
    let createdId=''
    setSubmitting(true)
    try{
      if(createReport){
        const res=await createReport({
          toolCode:form.code.trim().toUpperCase()||'-',
          toolName:form.tool.trim(),
          issueType:'Kendala Internal Laboran',
          severity:form.severity,
          description:form.issue.trim(),
          idDetailKembali:form.idDetailKembali||null,
          reporter:{name:'Kelompok 2',meta:'Laboran • Staff Lab'}
        })
        if(!res?.ok) return
        createdId=res.id||''
      }else{
        const newId=`#LKP-2026-${String(15+(s.reports||[]).length).padStart(3,'0')}`
        createdId=newId
        const newReport={
          id:newId,
          who:'Kelompok 2',
          meta:'Laboran • Staff Lab',
          tool:form.tool.trim(),
          code:form.code.trim().toUpperCase()||'-',
          issue:form.issue.trim(),
          severity:form.severity,
          date:new Date().toLocaleDateString('id-ID'),
          decision:'Pemeriksaan & Tindak Lanjut Asisten Laboran',
          st:'Proses',
          progress:'Laporan tercatat • Dalam penanganan tim teknis'
        }
        up('reports',a=>[newReport,...(a||[])])
      }

      if(toast) toast(`Laporan kendala ${createdId} berhasil dibuat.`, 'ok', 'Laporan Dibuat')

      setCreateModal(false)
      setForm({tool:'',code:'',issue:'',severity:'Sedang',idDetailKembali:''})
    }finally{
      setSubmitting(false)
    }
  }

  const handleSaveProgress=async()=>{
    if(!activeReport||submitting) return
    const note=progressNote.trim()||activeReport.progress
    setSubmitting(true)
    try{
      if(updateReportProgress){
        const res=await updateReportProgress(activeReport,note)
        if(!res?.ok) return
      }else{
        up('reports',a=>(a||[]).map(r=>r.id===activeReport.id?{...r,progress:note}:r))
      }
      if(toast) toast(`Pembaruan progres ${activeReport.id} berhasil disimpan.`, 'ok', 'Progres Disimpan')
      setActiveReport(null)
    }finally{
      setSubmitting(false)
    }
  }

  const handleMarkResolved=async()=>{
    if(!activeReport||submitting) return
    setSubmitting(true)
    try{
      if(resolveReport){
        const res=await resolveReport(activeReport,decisionType,progressNote)
        if(!res?.ok) return
      }else{
        up('reports',a=>(a||[]).map(r=>r.id===activeReport.id?{
          ...r,
          st:'Selesai',
          progress:'Selesai & Kondisi Aset Dipulihkan',
          decision:'Kasus dinyatakan selesai oleh Kepala Lab'
        }:r))
      }
      if(toast) toast(`Laporan ${activeReport.id} dinyatakan selesai.`, 'ok', 'Kasus Selesai')
      setActiveReport(null)
    }finally{
      setSubmitting(false)
    }
  }

  const tabCounts=useMemo(()=>{
    const all=s.reports||[]
    const map={all:all.length,Perbaikan:0,Proses:0,Selesai:0}
    for(const r of all){
      if(map[r.st]!==undefined) map[r.st]++
    }
    return map
  },[s.reports])

  const countByTab=useCallback((k)=>tabCounts[k]??0,[tabCounts])

  const list=useMemo(()=>(s.reports||[]).filter(r=>{
    const matchTab=tab==='all'||r.st===tab
    const matchQ=(r.tool+r.code+r.who+r.id+(r.issue||'')+(r.progress||'')).toLowerCase().includes(q.toLowerCase())
    return matchTab&&matchQ
  }),[s.reports,tab,q])

  return(
    <>
      <PageHead
        title="LAPORAN KERUSAKAN & KEHILANGAN ASET"
        sub="Dokumentasikan kendala teknis alat, investigasi kehilangan komponen, dan catat progres servis bersama Kepala Laboratorium"
        action={
          <Btn onClick={()=>setCreateModal(true)}>
            <Plus size={15}/> Buat Laporan Kendala
          </Btn>
        }
      />

      {/* Search & Tabs */}
      <div className="flex flex-col lg:flex-row gap-4 items-stretch lg:items-center justify-between mb-5 bg-white p-4 rounded-card border border-line/70">
        <SearchBox
          value={q}
          onChange={setQ}
          ariaLabel="Cari laporan kendala"
          ph="Cari ID (#LKP), nama alat, kode aset, pelapor..."
        />
        <Tabs
          value={tab}
          onChange={setTab}
          items={tabs.map(([k,l])=>[k,`${l} (${countByTab(k)})`])}
        />
      </div>

      {/* Main Table - Desktop */}
      <div className="hidden md:block">
        <Table heads={['ID LAPORAN','PELAPOR & IDENTITAS','DETAIL ALAT','JENIS KENDALA & TANGGAL','KEPUTUSAN KEPALA LAB','STATUS & PROGRES','AKSI']}>
          {list.map(r=>{
            const isFinished=r.st==='Selesai'
            return(
              <tr key={r.id} className="hover:bg-canvas/50 transition">
                <Td className="font-mono text-xs font-bold text-plum-900">
                  {r.id}
                </Td>
                <Td>
                  <Who a={r.who} b={r.meta||'Laboran'}/>
                </Td>
                <Td>
                  <p className="font-bold text-plum-900">{r.tool}</p>
                  <p className="text-xs font-mono text-plum-500 mt-0.5">{r.code}</p>
                </Td>
                <Td className="max-w-xs">
                  <p className="font-medium text-xs text-plum-900 leading-snug">{r.issue}</p>
                  <p className="text-xs text-plum-500 mt-1 font-medium">Tgl Lapor: {r.date}</p>
                </Td>
                <Td className="text-xs font-medium text-plum-700">
                  {r.decision}
                </Td>
                <Td>
                  <Badge t={T[r.st]||'warn'}>
                    {r.progress}
                  </Badge>
                </Td>
                <Td>
                  <Btn
                    v={isFinished?'ghost':'dark'}
                    className="text-xs py-1.5 px-3"
                    onClick={()=>{
                      setActiveReport(r)
                      setProgressNote(r.progress)
                    }}
                  >
                    {isFinished?'Detail Kasus':'Update Progres'}
                  </Btn>
                </Td>
              </tr>
            )
          })}
        </Table>
      </div>

      {/* Mobile Card View (< 768px) */}
      <div className="md:hidden space-y-3.5">
        {list.map(r=>{
          const isFinished=r.st==='Selesai'
          return(
            <div key={r.id} className="bg-white rounded-card p-4 border border-line/70 shadow-soft space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="font-mono text-xs font-bold text-plum-700 block">{r.id}</span>
                  <h3 className="text-sm font-bold text-plum-900 mt-0.5">{r.tool}</h3>
                  <p className="text-xs text-plum-500 font-mono">Kode Aset: {r.code}</p>
                </div>
                <Badge t={T[r.st]||'warn'}>
                  {r.progress}
                </Badge>
              </div>

              <div className="bg-canvas/60 rounded-xl p-3 text-xs space-y-1.5 border border-line/40">
                <div>
                  <span className="text-plum-500 block mb-0.5 font-medium">Uraian Kendala:</span>
                  <p className="font-semibold text-plum-900">{r.issue}</p>
                </div>
                <div className="flex items-center justify-between pt-1 border-t border-line/40">
                  <span className="text-plum-500">Pelapor:</span>
                  <span className="font-medium text-plum-800">{r.who} ({r.meta||'Laboran'})</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-plum-500">Tanggal Lapor:</span>
                  <span className="text-plum-800">{r.date}</span>
                </div>
                {r.decision&&(
                  <div className="pt-1 border-t border-line/40">
                    <span className="text-plum-500 block mb-0.5 font-medium">Keputusan Kepala Lab:</span>
                    <span className="text-plum-800 font-medium">{r.decision}</span>
                  </div>
                )}
              </div>

              <div className="pt-2 border-t border-line/50">
                <Btn
                  v={isFinished?'ghost':'dark'}
                  className="w-full min-h-[44px] text-xs py-2 px-3"
                  onClick={()=>{
                    setActiveReport(r)
                    setProgressNote(r.progress)
                  }}
                >
                  {isFinished?'Detail Kasus':'Update Progres'}
                </Btn>
              </div>
            </div>
          )
        })}
      </div>

      {list.length===0&&(
        <EmptyState
          title="Tidak ada laporan kerusakan pada tab ini"
          desc="Tidak ditemukan data yang cocok dengan kriteria pencarian atau filter status ini."
          onReset={()=>{setQ('');setTab('all')}}
          resetText="Reset Semua Filter"
        />
      )}

      <Pager text={`Menampilkan 1–${list.length} dari ${(s.reports||[]).length} riwayat laporan kerusakan`}/>

      {/* MODAL BUAT LAPORAN BARU */}
      {createModal&&(
        <Modal
          title="Buat Laporan Kendala Alat Praktikum"
          onClose={()=>setCreateModal(false)}
          maxWidth="max-w-md"
          footer={
            <div className="flex gap-3">
              <Btn v="ghost" className="flex-1 min-h-[44px]" disabled={submitting} onClick={()=>setCreateModal(false)}>
                Batal
              </Btn>
              <Btn className="flex-1 min-h-[44px]" disabled={submitting} onClick={handleCreate}>
                {submitting?'Mengirim...':'Kirim Laporan'}
              </Btn>
            </div>
          }
        >
          <div className="space-y-4">
            <Field
              label="Nama Peralatan Lab"
              placeholder="Contoh: Function Generator GW Instek"
              value={form.tool}
              onChange={e=>{
                setForm({...form,tool:e.target.value})
                if(errors.tool) setErrors({...errors,tool:''})
              }}
              error={errors.tool}
            />

            <div className="grid grid-cols-2 gap-3">
              <Field
                label="Kode Aset (Opsional)"
                placeholder="ELK-FGN-003"
                value={form.code}
                onChange={e=>setForm({...form,code:e.target.value})}
              />

              <label className="block text-xs font-bold text-plum-700">
                Tingkat Urgensi
                <select
                  value={form.severity}
                  onChange={e=>setForm({...form,severity:e.target.value})}
                  className="mt-1 w-full rounded-xl border border-line bg-white px-3.5 py-2 text-sm font-medium outline-none text-plum-900 focus:border-plum-600 transition"
                >
                  <option value="Ringan">Ringan (Fisik / Cacat Kosmetik)</option>
                  <option value="Sedang">Sedang (Sebagian Fitur Eror)</option>
                  <option value="Berat">Berat (Mati Total / Servis Luar)</option>
                </select>
              </label>
            </div>

            {(s.returnDetails||[]).length>0&&(
              <label className="block text-xs font-bold text-plum-700">
                Referensi Detail Pengembalian (Opsional)
                <select
                  value={form.idDetailKembali}
                  onChange={e=>setForm({...form,idDetailKembali:e.target.value})}
                  className="mt-1 w-full rounded-xl border border-line bg-white px-3.5 py-2 text-sm font-medium outline-none text-plum-900 focus:border-plum-600 transition"
                >
                  <option value="">Tanpa Referensi Pengembalian (Langsung)</option>
                  {(s.returnDetails||[]).map(dk=>(
                    <option key={dk.id_detail_kembali} value={dk.id_detail_kembali}>
                      #DET-{dk.id_detail_kembali} • {dk.kode_aset} ({dk.nama_barang})
                    </option>
                  ))}
                </select>
              </label>
            )}

            <label className="block text-xs font-bold text-plum-700">
              Kronologi & Uraian Kerusakan <span className="text-rose-500">*</span>
              <textarea
                rows="3"
                value={form.issue}
                onChange={e=>{
                  setForm({...form,issue:e.target.value})
                  if(errors.issue) setErrors({...errors,issue:''})
                }}
                placeholder="Jelaskan kondisi saat pemeriksaan, komponen yang terbakar/pecah, atau kendala operasional..."
                className={`mt-1 w-full rounded-xl border p-3 text-sm font-medium outline-none transition-all duration-150 placeholder:text-plum-400 ${errors.issue?'border-rose-500 bg-rose-50/40 focus:border-rose-600 animate-shake':'border-line bg-white focus:border-plum-600 text-plum-900'}`}
              />
              {errors.issue&&(
                <p className="text-xs font-semibold text-rose-600 mt-1 animate-shake">{errors.issue}</p>
              )}
            </label>
          </div>
        </Modal>
      )}

      {/* MODAL UPDATE PROGRES / DETAIL KASUS */}
      {activeReport&&(
        <Modal
          title={`Pembaruan Kasus: ${activeReport.id}`}
          onClose={()=>setActiveReport(null)}
          maxWidth="max-w-md"
          footer={
            activeReport.st==='Selesai'?(
              <Btn className="w-full min-h-[44px]" onClick={()=>setActiveReport(null)}>
                Tutup Arsip
              </Btn>
            ):(
              <div className="flex gap-2.5">
                <Btn v="ghost" className="flex-1 min-h-[44px]" disabled={submitting} onClick={handleSaveProgress}>
                  {submitting?'Menyimpan...':'Simpan Progres'}
                </Btn>
                <Btn v="ok" className="flex-1 min-h-[44px]" disabled={submitting} onClick={handleMarkResolved}>
                  {submitting?'Memproses...':'Tandai Selesai'}
                </Btn>
              </div>
            )
          }
        >
          <div className="space-y-4">
            <div className="p-3.5 rounded-xl bg-panel border border-line/60 text-xs">
              <p className="font-extrabold text-plum-900">{activeReport.tool} ({activeReport.code})</p>
              <p className="text-plum-600 mt-1">{activeReport.issue}</p>
              <p className="text-xs text-plum-500 mt-1.5 font-medium">Pelapor: {activeReport.who} • {activeReport.date}</p>
            </div>

            {activeReport.st==='Selesai'?(
              <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-950 font-medium">
                <p className="font-bold">Status: Kasus Selesai Ditangani</p>
                <p className="mt-1">{activeReport.progress}</p>
                <p className="text-xs text-emerald-700 mt-1">{activeReport.decision}</p>
              </div>
            ):(
              <>
                <Field
                  label="Catatan Progres Servis / Penanganan Terbaru"
                  placeholder="Contoh: Suku cadang telah tiba, sedang proses pemasangan teknisi..."
                  value={progressNote}
                  onChange={e=>setProgressNote(e.target.value)}
                />

                <label className="block text-xs font-bold text-plum-700">
                  Keputusan Tindak Lanjut (Kepala Lab)
                  <select
                    value={decisionType}
                    onChange={e=>setDecisionType(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-line bg-white px-3.5 py-2.5 min-h-[44px] text-sm font-medium outline-none text-plum-900 focus:border-plum-600 transition"
                  >
                    <option value="perbaikan">Perbaikan Internal / Teknisi Ahli</option>
                    <option value="penggantian">Penggantian Komponen / Ganti Rugi</option>
                    <option value="penghapusan_aset">Penghapusan Aset</option>
                    <option value="tanpa_tindakan">Tanpa Tindak Lanjut (Bebas Sanksi)</option>
                  </select>
                </label>
              </>
            )}
          </div>
        </Modal>
      )}
    </>
  )
}
