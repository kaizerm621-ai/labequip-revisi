import {useState,useEffect} from 'react'
import {createPortal} from 'react-dom'
import {
  X,Search,ChevronLeft,ChevronRight,Package,CheckCircle2,AlertTriangle,
  AlertCircle,Info,Boxes,RotateCcw,Activity,Cpu,Network,Monitor
} from 'lucide-react'

export const cx=(...a)=>a.filter(Boolean).join(' ')

export const Card=({className,children,...p})=>(
  <div {...p} className={cx('bg-panel border border-line/70 rounded-card shadow-soft transition-all duration-180 ease-out',className)}>{children}</div>
)

const tone={
  ok:'bg-emerald-100 text-emerald-950 border-emerald-300 font-bold',
  warn:'bg-amber-100 text-amber-950 border-amber-300 font-bold',
  bad:'bg-rose-100 text-rose-950 border-rose-300 font-bold',
  mute:'bg-stone-100 text-stone-800 border-stone-300 font-bold',
  info:'bg-sky-100 text-sky-950 border-sky-300 font-bold'
}

export const Badge=({t='mute',className,children})=>(
  <span className={cx('inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[0.72rem] sm:text-xs font-semibold leading-[1.25] tracking-wide transition-colors duration-150',tone[t]||tone.mute,className)}>
    {children}
  </span>
)

export const Btn=({v='dark',className,...p})=>(
  <button
    {...p}
    className={cx(
      'inline-flex items-center justify-center gap-1.5 rounded-full px-3.5 py-1.5 min-h-[36px] sm:min-h-[34px] text-xs font-bold transition-all duration-150 ease-out cursor-pointer active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-plum-600 focus-visible:ring-offset-1 disabled:opacity-50 disabled:pointer-events-none disabled:cursor-not-allowed select-none',
      v==='dark'&&'bg-plum-800 text-white hover:bg-plum-900 hover:text-white shadow-xs',
      v==='ok'&&'bg-emerald-100 text-emerald-950 border border-emerald-300 hover:bg-emerald-200 hover:text-emerald-950',
      v==='ghost'&&'bg-white text-plum-800 border border-line/80 hover:bg-panel hover:text-plum-900 hover:border-plum-400/60',
      v==='bad'&&'bg-rose-100 text-rose-950 border border-rose-300 hover:bg-rose-200 hover:text-rose-950',
      v==='subtle'&&'bg-plum-300/20 text-plum-900 hover:bg-plum-300/35 hover:text-plum-900',
      className
    )}
  />
)

export const SearchBox=({value,onChange,ph='Cari...',ariaLabel})=> (
  <label className="flex items-center gap-2 rounded-full bg-input px-3.5 min-h-[40px] h-10 w-full max-w-sm border border-transparent focus-within:border-plum-400 focus-within:bg-white transition-all duration-150">
    <Search size={15} className="text-plum-400 shrink-0"/>
    <input
      value={value}
      onChange={e=>onChange(e.target.value)}
      placeholder={ph}
      aria-label={ariaLabel || ph}
      className="bg-transparent outline-none text-xs sm:text-[0.84rem] w-full placeholder:text-plum-400 text-plum-900 font-medium"
    />
    {value&&(
      <button
        type="button"
        onClick={()=>onChange('')}
        aria-label="Hapus pencarian"
        className="p-1.5 rounded-full hover:bg-panel text-plum-400 hover:text-plum-800 cursor-pointer transition-colors duration-120"
        title="Hapus pencarian"
      >
        <X size={14}/>
      </button>
    )}
  </label>
)

export const Tabs=({items,value,onChange})=>(
  <div className="flex gap-1.5 flex-wrap items-center">
    {items.map(([k,l])=>(
      <button
        key={k}
        type="button"
        onClick={()=>onChange(k)}
        className={cx(
          'rounded-full px-3 py-1.5 min-h-[34px] sm:min-h-[32px] text-xs font-bold transition-all duration-150 ease-out cursor-pointer active:scale-[0.98] select-none',
          value===k
            ?'bg-plum-800 text-white shadow-xs hover:bg-plum-900 hover:text-white border border-transparent'
            :'bg-white text-plum-800 border border-line/80 hover:bg-panel hover:text-plum-900 hover:border-plum-400/60'
        )}
      >
        {l}
      </button>
    ))}
  </div>
)

export const PageHead=({title,sub,action})=>(
  <div className="flex flex-wrap items-start justify-between gap-3 mb-5">
    <div>
      {/* 22–23px / 800 — skala kepadatan ringkas */}
      <h1 className="text-[1.375rem] sm:text-[1.4375rem] font-extrabold text-plum-900 tracking-tight leading-[1.25]">{title}</h1>
      {sub&&<p className="text-xs sm:text-[0.84rem] font-medium text-plum-500 mt-1 max-w-2xl leading-[1.45]">{sub}</p>}
    </div>
    {action&&<div className="flex items-center gap-2">{action}</div>}
  </div>
)

const pageWindow=(current,total)=>{
  if(total<=5) return Array.from({length:total},(_,i)=>i+1)
  const picked=[...new Set([1,current-1,current,current+1,total])]
    .filter(n=>n>=1&&n<=total)
    .sort((a,b)=>a-b)
  return picked.reduce((acc,n,i)=>{
    if(i>0&&n-picked[i-1]>1) acc.push(`gap-${n}`)
    acc.push(n)
    return acc
  },[])
}

export const Pager=({text,page=1,pageSize=0,total=0,onPageChange,className=''})=>{
  const totalItems=Math.max(0,Number(total)||0)
  const size=Math.max(0,Number(pageSize)||0)
  const pageCount=size>0?Math.max(1,Math.ceil(totalItems/size)):1
  const current=Math.min(Math.max(1,Number(page)||1),pageCount)
  const showNav=pageCount>1&&typeof onPageChange==='function'

  return(
    <div className={cx('flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 sm:gap-3 pt-4 min-w-0 text-xs text-plum-600 font-medium',className)}>
      {text&&<span className="min-w-0 break-words leading-relaxed tabular-nums">{text}</span>}
      {showNav&&(
        <nav aria-label="Navigasi halaman" className="flex flex-wrap items-center gap-1.5 sm:justify-end shrink-0">
          <button
            type="button"
            onClick={()=>onPageChange(current-1)}
            disabled={current<=1}
            aria-label="Halaman sebelumnya"
            className="grid place-items-center min-w-[44px] min-h-[44px] sm:min-w-[34px] sm:min-h-[34px] rounded-full bg-white border border-line text-plum-800 transition-all duration-150 cursor-pointer hover:border-plum-400 hover:bg-panel disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:border-line disabled:hover:bg-white"
          >
            <ChevronLeft size={15}/>
          </button>
          {pageWindow(current,pageCount).map(item=>
            typeof item==='number'?(
              <button
                key={item}
                type="button"
                onClick={()=>onPageChange(item)}
                aria-label={`Halaman ${item}`}
                aria-current={item===current?'page':undefined}
                className={cx(
                  'grid place-items-center min-w-[44px] min-h-[44px] sm:min-w-[34px] sm:min-h-[34px] rounded-full font-bold tabular-nums transition-all duration-150 cursor-pointer',
                  item===current
                    ?'bg-plum-800 text-white border border-plum-800 shadow-xs'
                    :'bg-white text-plum-800 border border-line hover:border-plum-400 hover:bg-panel'
                )}
              >
                {item}
              </button>
            ):(
              <span key={item} aria-hidden="true" className="px-0.5 text-plum-500 select-none">…</span>
            )
          )}
          <button
            type="button"
            onClick={()=>onPageChange(current+1)}
            disabled={current>=pageCount}
            aria-label="Halaman berikutnya"
            className="grid place-items-center min-w-[44px] min-h-[44px] sm:min-w-[34px] sm:min-h-[34px] rounded-full bg-white border border-line text-plum-800 transition-all duration-150 cursor-pointer hover:border-plum-400 hover:bg-panel disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:border-line disabled:hover:bg-white"
          >
            <ChevronRight size={15}/>
          </button>
        </nav>
      )}
    </div>
  )
}

export function resetScrollLock(){
  if(typeof document==='undefined') return
  document.body.dataset.modalLockCount='0'
  document.documentElement.style.overflow=''
  document.body.classList.remove('modal-open')
}

export function useScrollLock(locked){
  useEffect(()=>{
    if(!locked) return
    const count=Number(document.body.dataset.modalLockCount||0)+1
    document.body.dataset.modalLockCount=String(count)
    document.documentElement.style.overflow='hidden'
    document.body.classList.add('modal-open')
    return()=>{
      const next=Math.max(0,Number(document.body.dataset.modalLockCount||1)-1)
      document.body.dataset.modalLockCount=String(next)
      if(next===0){
        document.documentElement.style.overflow=''
        document.body.classList.remove('modal-open')
      }
    }
  },[locked])
}

export function Modal({title,onClose,footer,children,maxWidth='max-w-md'}){
  useScrollLock(true)

  useEffect(()=>{
    const handler=(e)=>{ if(e.key==='Escape') onClose() }
    document.addEventListener('keydown',handler)
    return ()=>document.removeEventListener('keydown',handler)
  },[onClose])

  const content=(
    <div
      className="modal-overlay !mt-0 m-0 bg-black/50 backdrop-blur-sm transition-opacity duration-180"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        onClick={e=>e.stopPropagation()}
        className={cx(
          'modal-card w-full bg-canvas rounded-card shadow-2xl border border-line/80 transition-all duration-180 ease-out transform',
          maxWidth
        )}
      >
        <div className="shrink-0 flex justify-between items-center gap-3 px-5 sm:px-6 pt-5 pb-3.5 border-b border-line/60 bg-canvas">
          {/* h3 judul modal: 15px/700 */}
          <h3 className="text-[0.9375rem] font-bold text-plum-900 leading-[1.4] min-w-0 break-words">{title}</h3>
          <button onClick={onClose} aria-label="Tutup" className="shrink-0 p-1.5 rounded-full text-plum-400 hover:text-plum-900 hover:bg-input transition-colors duration-150 cursor-pointer">
            <X size={18}/>
          </button>
        </div>
        <div className="modal-body px-5 sm:px-6 py-4 sm:py-5">
          {children}
        </div>
        {footer&&(
          <div className="shrink-0 px-5 sm:px-6 py-3.5 sm:py-4 border-t border-line/60 bg-canvas">
            {footer}
          </div>
        )}
      </div>
    </div>
  )

  return typeof document!=='undefined' ? createPortal(content, document.body) : content
}

export function ConfirmModal({
  isOpen,
  title='Konfirmasi Tindakan',
  message,
  detail=null,
  confirmText='Ya, Lanjutkan',
  cancelText='Batal',
  variant='bad',
  loading=false,
  loadingText='Memproses...',
  onConfirm,
  onClose
}){
  if(!isOpen) return null
  const Icon=variant==='bad'?AlertTriangle:Info
  const iconWrapClass=variant==='bad'
    ?'bg-rose-100 text-rose-700 border-rose-200'
    :'bg-panel text-plum-800 border-line'

  return(
    <Modal
      title={title}
      onClose={()=>{if(!loading&&onClose) onClose()}}
      maxWidth="max-w-md"
      footer={
        <div className="flex gap-3">
          <Btn
            v="ghost"
            className="flex-1 min-h-[44px]"
            disabled={loading}
            onClick={()=>{if(!loading&&onClose) onClose()}}
          >
            {cancelText}
          </Btn>
          <Btn
            v={variant}
            className="flex-1 min-h-[44px]"
            disabled={loading}
            onClick={onConfirm}
          >
            {loading?loadingText:confirmText}
          </Btn>
        </div>
      }
    >
      <div className="flex items-start gap-3.5">
        <div className={cx('w-10 h-10 rounded-2xl border grid place-items-center shrink-0 mt-0.5',iconWrapClass)}>
          <Icon size={20}/>
        </div>
        <div className="min-w-0 flex-1 space-y-2.5">
          <p className="text-[0.84rem] font-medium text-plum-800 leading-relaxed">
            {message}
          </p>
          {detail&&(
            <div className="p-3 rounded-xl bg-white border border-line/70 text-xs text-plum-700">
              {detail}
            </div>
          )}
        </div>
      </div>
    </Modal>
  )
}

export function Drawer({isOpen,onClose,title,subtitle,badge,footer,children}){
  useScrollLock(Boolean(isOpen))

  useEffect(()=>{
    if(!isOpen) return
    const handler=(e)=>{ if(e.key==='Escape') onClose() }
    document.addEventListener('keydown',handler)
    return ()=>document.removeEventListener('keydown',handler)
  },[isOpen,onClose])

  if(!isOpen) return null

  const content=(
    <div
      className="fixed inset-0 !mt-0 m-0 z-[1000] flex justify-end bg-black/40 backdrop-blur-[2px] overflow-hidden overscroll-contain transition-opacity duration-200"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        onClick={e=>e.stopPropagation()}
        className="w-full max-w-lg h-full bg-canvas shadow-2xl flex flex-col border-l border-line overflow-hidden transition-transform duration-200 ease-out"
      >
        <div className="shrink-0 flex items-start justify-between gap-4 px-5 sm:px-6 py-4 sm:py-5 border-b border-line/70 bg-white">
          <div className="min-w-0 flex-1">
            <h2 className="text-[1.0625rem] font-bold text-plum-900 leading-[1.35] break-words">
              {title}
            </h2>
            {(subtitle||badge)&&(
              <div className="flex flex-wrap items-center gap-2 mt-1.5">
                {subtitle&&(
                  <p className="text-xs font-semibold text-plum-500 leading-[1.35] tabular-nums">
                    {subtitle}
                  </p>
                )}
                {badge}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup Drawer"
            className="shrink-0 w-9 h-9 grid place-items-center rounded-full text-plum-500 hover:text-plum-900 hover:bg-panel border border-transparent hover:border-line/70 transition-colors duration-150 cursor-pointer active:scale-[0.96]"
          >
            <X size={18}/>
          </button>
        </div>
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-5 sm:p-6 space-y-5">
          {children}
        </div>
        {footer&&(
          <div className="shrink-0 px-5 sm:px-6 py-3.5 sm:py-4 border-t border-line/70 bg-white">
            {footer}
          </div>
        )}
      </div>
    </div>
  )

  return typeof document!=='undefined' ? createPortal(content, document.body) : content
}

export function SafeImage({
  src,
  alt = '',
  className = '',
  code = '',
  cat = '',
  width,
  height,
  eager = false
}) {
  const [failed, setFailed] = useState(false)

  if (!src || failed) {
    return <ToolThumbnail code={code || alt || src} cat={cat} className={className} />
  }

  return (
    <img
      src={src}
      alt={alt || code || 'Gambar Peralatan LabEquip'}
      width={width}
      height={height}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      onError={() => setFailed(true)}
      className={cx('object-cover block bg-panel/40', className || 'w-14 h-14 rounded-2xl')}
    />
  )
}

export function PageSkeleton() {
  return (
    <div className="space-y-6 animate-pulse" aria-busy="true" aria-label="Memuat halaman">
      <div className="h-14 rounded-2xl bg-white/80 border border-line/60" />
      <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="h-28 rounded-card bg-white/80 border border-line/60" />
        ))}
      </div>
      <div className="h-64 rounded-card bg-white/80 border border-line/60" />
    </div>
  )
}

export function CatalogGridSkeleton({ count = 6 }) {
  return (
    <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-5" aria-busy="true" aria-label="Memuat katalog alat">
      {Array.from({ length: count }, (_, i) => (
        <div
          key={i}
          className="overflow-hidden bg-white rounded-card border border-line/70 shadow-soft flex flex-col animate-pulse"
        >
          <div className="aspect-[16/9] w-full bg-panel/60 border-b border-line/50" />
          <div className="p-5 space-y-3 flex-1">
            <div className="flex justify-between gap-4">
              <div className="h-3 w-28 rounded bg-panel/70" />
              <div className="h-3 w-20 rounded bg-panel/70" />
            </div>
            <div className="h-4 w-3/4 rounded bg-panel/80" />
            <div className="h-3 w-1/2 rounded bg-panel/60" />
            <div className="h-12 w-full rounded-xl bg-canvas border border-line/40" />
          </div>
          <div className="px-5 pb-5 pt-3 border-t border-line/40 flex justify-between">
            <div className="h-3 w-28 rounded bg-panel/70" />
            <div className="h-3 w-24 rounded bg-panel/70" />
          </div>
        </div>
      ))}
    </div>
  )
}

export function ListRowsSkeleton({ count = 4 }) {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Memuat daftar peminjaman">
      {Array.from({ length: count }, (_, i) => (
        <div
          key={i}
          className="bg-white rounded-2xl border border-line/70 shadow-soft p-5 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 animate-pulse"
        >
          <div className="flex items-center gap-4 min-w-0 flex-1">
            <div className="w-14 h-14 rounded-2xl bg-panel/70 shrink-0" />
            <div className="space-y-2 flex-1 max-w-md">
              <div className="flex gap-2">
                <div className="h-4 w-24 rounded bg-panel/70" />
                <div className="h-4 w-28 rounded-full bg-panel/70" />
              </div>
              <div className="h-4 w-2/3 rounded bg-panel/80" />
              <div className="h-3 w-4/5 rounded bg-panel/60" />
            </div>
          </div>
          <div className="flex gap-2 shrink-0">
            <div className="h-9 w-28 rounded-full bg-panel/70" />
            <div className="h-9 w-24 rounded-full bg-panel/60" />
          </div>
        </div>
      ))}
    </div>
  )
}

export const Field=({label,helper,error,className='',...p})=>(
  <label className={cx('block mb-3.5 text-xs font-bold text-plum-700',className)}>
    <div className="flex justify-between items-center mb-1">
      <span>{label}</span>
      {helper&&!error&&<span className="text-xs font-normal text-plum-400">{helper}</span>}
    </div>
    <input
      {...p}
      className={cx(
        'w-full rounded-xl border bg-white px-3.5 py-2.5 min-h-[44px] text-sm font-medium outline-none transition-all duration-150 text-plum-900 placeholder:text-plum-400',
        error ? 'border-rose-500 bg-rose-50/40 focus:border-rose-600 animate-shake' : 'border-line focus:border-plum-600 focus:ring-1 focus:ring-plum-600'
      )}
    />
    {error&&<span className="text-xs font-semibold text-rose-600 mt-1 block animate-shake">{error}</span>}
  </label>
)

export function EmptyState({
  icon:Icon=Boxes,
  title="Tidak ada data ditemukan",
  desc="Coba gunakan kata kunci pencarian lain atau kembalikan filter.",
  onReset,
  resetText="Reset Filter"
}){
  return(
    <div className="text-center py-16 px-4 bg-white rounded-card border border-line/70">
      <div className="w-14 h-14 mx-auto rounded-2xl bg-panel grid place-items-center text-plum-400 mb-3 border border-line/40 transition-transform duration-150 hover:scale-105">
        <Icon size={28}/>
      </div>
      <p className="font-extrabold text-plum-900 text-base">{title}</p>
      <p className="text-xs text-plum-500 mt-1 max-w-sm mx-auto">{desc}</p>
      {onReset&&(
        <Btn v="ghost" className="mt-4" onClick={onReset}>
          <RotateCcw size={13}/> {resetText}
        </Btn>
      )}
    </div>
  )
}

// DEADLINE & COUNTDOWN HELPER
export function parseDateString(str){
  if(!str) return null
  if(/^\d{4}-\d{2}-\d{2}/.test(str)) return new Date(str.slice(0,10))
  const months={jan:0,feb:1,mar:2,apr:3,mei:4,may:4,jun:5,jul:6,agu:7,aug:7,sep:8,okt:9,oct:9,nov:10,des:11,dec:11}
  const match = str.match(/(\d{1,2})\s+([A-Za-z]{3,4})\s+(\d{4})/)
  if(match){
    const d=parseInt(match[1],10)
    const m=months[match[2].toLowerCase().slice(0,3)]
    const y=parseInt(match[3],10)
    if(m!==undefined) return new Date(y, m, d)
  }
  return null
}

export function getDeadlineInfo(dueDateStr, finePerDay=5000){
  const target = parseDateString(dueDateStr)
  if(!target) return { text: dueDateStr || 'Sesuai SOP', shortText: 'SOP', tone: 'info', days: 0, isOverdue: false, fineEstimate: 0 }
  
  const hasSupabase = Boolean(import.meta.env.VITE_SUPABASE_URL?.trim() && import.meta.env.VITE_SUPABASE_ANON_KEY?.trim())
  const now = hasSupabase ? new Date() : new Date(2026, 10, 27)
  const targetMidnight = new Date(target.getFullYear(), target.getMonth(), target.getDate())
  const nowMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const diffTime = targetMidnight - nowMidnight
  const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24))

  if(diffDays < 0){
    const daysLate = Math.abs(diffDays)
    const fine = daysLate * finePerDay
    return {
      text: `Terlambat ${daysLate} Hari (Denda Rp ${fine.toLocaleString('id-ID')})`,
      shortText: `+${daysLate} Hari (Rp ${fine.toLocaleString('id-ID')})`,
      tone: 'bad',
      days: diffDays,
      isOverdue: true,
      fineEstimate: fine
    }
  } else if(diffDays === 0){
    return {
      text: 'Jatuh Tempo Hari Ini (16:00 WIB)',
      shortText: 'Hari Ini',
      tone: 'warn',
      days: 0,
      isOverdue: false,
      fineEstimate: 0
    }
  } else if(diffDays <= 2){
    return {
      text: `Sisa ${diffDays} Hari`,
      shortText: `${diffDays} Hari Lagi`,
      tone: 'warn',
      days: diffDays,
      isOverdue: false,
      fineEstimate: 0
    }
  } else {
    return {
      text: `Sisa ${diffDays} Hari`,
      shortText: `${diffDays} Hari Lagi`,
      tone: 'ok',
      days: diffDays,
      isOverdue: false,
      fineEstimate: 0
    }
  }
}

export function DeadlineBadge({dueDate,finePerDay=5000,className=''}){
  const info=getDeadlineInfo(dueDate,finePerDay)
  return(
    <Badge t={info.tone} className={className}>
      {info.text}
    </Badge>
  )
}

// TOAST NOTIFICATION CONTAINER
export function ToastContainer({toasts=[],onDismiss}){
  if(!toasts || toasts.length===0) return null
  return(
    <div className="fixed top-5 right-5 z-[9999] flex flex-col gap-2.5 max-w-sm w-full pointer-events-none px-3 sm:px-0">
      {toasts.map(t=>(
        <div
          key={t.id}
          className={cx(
            'pointer-events-auto p-4 rounded-2xl shadow-xl border flex items-start gap-3 transition-all duration-180 ease-out bg-white/95 backdrop-blur-md',
            t.type==='ok'&&'border-emerald-300 text-emerald-950',
            t.type==='bad'&&'border-rose-300 text-rose-950',
            t.type==='warn'&&'border-amber-300 text-amber-950',
            t.type==='info'&&'border-sky-300 text-sky-950'
          )}
        >
          <div className="shrink-0 mt-0.5">
            {t.type==='ok'&&<CheckCircle2 size={18} className="text-emerald-700"/>}
            {t.type==='bad'&&<AlertCircle size={18} className="text-rose-700"/>}
            {t.type==='warn'&&<AlertTriangle size={18} className="text-amber-700"/>}
            {t.type==='info'&&<Info size={18} className="text-sky-700"/>}
          </div>
          <div className="flex-1 min-w-0">
            {t.title&&<p className="font-extrabold text-xs mb-0.5">{t.title}</p>}
            <p className="text-xs font-medium leading-relaxed opacity-95">{t.message}</p>
          </div>
          <button
            onClick={()=>onDismiss(t.id)}
            className="p-1 rounded-full hover:bg-black/5 opacity-60 hover:opacity-100 transition-opacity duration-120 cursor-pointer"
            aria-label="Tutup"
          >
            <X size={14}/>
          </button>
        </div>
      ))}
    </div>
  )
}

// VISUAL HEADER BANNER FOR TOOLS (NON-PHOTO ALTERNATIVE)
const CATEGORY_STYLES = {
  'Alat Ukur': {
    icon: Activity,
    accent: 'text-plum-900 bg-white/95 border-plum-200/80',
    bannerBg: 'bg-gradient-to-br from-[#f2ebf2] via-[#faf6fa] to-[#ede3ec]',
    badgeBg: 'bg-white/95 text-plum-900 border-line/70',
    iconColor: 'text-plum-700'
  },
  'Mikrokontroler': {
    icon: Cpu,
    accent: 'text-emerald-950 bg-white/95 border-emerald-200/80',
    bannerBg: 'bg-gradient-to-br from-[#edf6f1] via-[#f7fbf9] to-[#e4efe8]',
    badgeBg: 'bg-white/95 text-emerald-950 border-emerald-200/70',
    iconColor: 'text-emerald-700'
  },
  'Jaringan': {
    icon: Network,
    accent: 'text-sky-950 bg-white/95 border-sky-200/80',
    bannerBg: 'bg-gradient-to-br from-[#edf4f9] via-[#f7fafc] to-[#e4eef6]',
    badgeBg: 'bg-white/95 text-sky-950 border-sky-200/70',
    iconColor: 'text-sky-700'
  },
  'Komputer & Proyektor': {
    icon: Monitor,
    accent: 'text-indigo-950 bg-white/95 border-indigo-200/80',
    bannerBg: 'bg-gradient-to-br from-[#efeffa] via-[#f8f8fd] to-[#e6e7f7]',
    badgeBg: 'bg-white/95 text-indigo-950 border-indigo-200/70',
    iconColor: 'text-indigo-700'
  }
}

export function ToolVisualHeader({ asset, isDetail = false, className = '' }) {
  if (!asset) return null
  const style = CATEGORY_STYLES[asset.cat] || {
    icon: Boxes,
    accent: 'text-plum-900 bg-white/95 border-line/80',
    bannerBg: 'bg-gradient-to-br from-[#f3eef3] via-[#fcfafc] to-[#ece5ec]',
    badgeBg: 'bg-white/95 text-plum-900 border-line/70',
    iconColor: 'text-plum-700'
  }
  const Icon = style.icon

  const isRepair = asset.st === 'Perbaikan'
  const isBorrowed = asset.st === 'Dipinjam' || asset.stock === 0
  const toneStatus = isRepair ? 'mute' : asset.st === 'Terbatas' ? 'warn' : isBorrowed ? 'bad' : 'ok'
  const statusLabel = isRepair
    ? 'Dalam Servis'
    : isBorrowed
    ? 'Stok Habis'
    : `${asset.stock} Tersedia`

  return (
    <div
      className={cx(
        'relative w-full overflow-hidden select-none border-b border-line/60 flex flex-col justify-between transition-colors duration-150',
        style.bannerBg,
        isDetail
          ? 'aspect-[16/8] sm:aspect-[16/7] p-5 sm:p-6 rounded-2xl border'
          : 'aspect-[16/9] p-4',
        className
      )}
    >
      {/* Subtle Background Radial Dots Pattern & Large Watermark Icon */}
      <div className="absolute inset-0 opacity-[0.035] bg-[radial-gradient(#221824_1.5px,transparent_1.5px)] [background-size:14px_14px] pointer-events-none" />
      <Icon
        size={isDetail ? 130 : 96}
        className="absolute -right-4 -bottom-4 opacity-[0.05] pointer-events-none text-plum-900 transform -rotate-12 transition-transform duration-300 group-hover:scale-110"
      />

      {/* Top Header Row: Category Badge + Stock Availability Badge */}
      <div className="relative z-10 flex items-center justify-between gap-2">
        <Badge className={cx('shadow-xs font-bold text-xs', style.badgeBg)}>
          {asset.cat || 'Alat Praktikum'}
        </Badge>
        <Badge t={toneStatus} className="shadow-xs font-bold text-xs">
          {statusLabel}
        </Badge>
      </div>

      {/* Bottom Header Row: Vector Category Icon Box + Asset Code Pill */}
      <div className="relative z-10 flex items-end justify-between gap-3 mt-auto pt-2">
        <div className="flex items-center gap-3">
          <div
            className={cx(
              'rounded-2xl flex items-center justify-center border shadow-xs transition-transform duration-200 group-hover:scale-105',
              style.accent,
              isDetail ? 'w-14 h-14' : 'w-11 h-11'
            )}
          >
            <Icon size={isDetail ? 26 : 20} className={cx('stroke-[2.2]', style.iconColor)} />
          </div>
          {isDetail && (
            <div className="hidden sm:block">
              <span className="text-xs font-bold uppercase tracking-wider text-plum-500 block">Kategori Inventaris</span>
              <span className="text-xs font-extrabold text-plum-900">{asset.cat}</span>
            </div>
          )}
        </div>

        <div className="text-right">
          <span className="inline-block font-mono font-bold text-xs text-plum-800 bg-white/95 px-2.5 py-1 rounded-lg border border-line/70 shadow-xs tabular-nums">
            {asset.code}
          </span>
        </div>
      </div>
    </div>
  )
}

export function ToolThumbnail({ asset, code = '', cat = '', className = '', iconSize = 24 }) {
  let resolvedCat = cat || asset?.cat
  const resolvedCode = (code || asset?.code || '').toUpperCase()

  if (!resolvedCat && resolvedCode) {
    if (resolvedCode.startsWith('ELK-ESP')) resolvedCat = 'Mikrokontroler'
    else if (resolvedCode.startsWith('JAR-RTR')) resolvedCat = 'Jaringan'
    else if (resolvedCode.startsWith('MUL-PRJ')) resolvedCat = 'Komputer & Proyektor'
    else resolvedCat = 'Alat Ukur'
  }

  const style = CATEGORY_STYLES[resolvedCat] || {
    icon: Boxes,
    accent: 'text-plum-900 bg-white/95 border-line/80',
    bannerBg: 'bg-gradient-to-br from-[#f3eef3] via-[#fcfafc] to-[#ece5ec]',
    badgeBg: 'bg-white/95 text-plum-900 border-line/70',
    iconColor: 'text-plum-700'
  }
  const Icon = style.icon

  return (
    <div
      className={cx(
        'relative shrink-0 flex items-center justify-center rounded-2xl border shadow-xs overflow-hidden select-none transition-transform duration-200',
        style.bannerBg,
        style.accent,
        className || 'w-14 h-14'
      )}
    >
      <div className="absolute inset-0 opacity-[0.04] bg-[radial-gradient(#221824_1.5px,transparent_1.5px)] [background-size:10px_10px] pointer-events-none" />
      <Icon size={iconSize} className={cx('stroke-[2.2] relative z-10', style.iconColor)} />
    </div>
  )
}
