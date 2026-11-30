export default {content:['./index.html','./src/**/*.{js,jsx}'],theme:{extend:{
fontFamily:{
  sans:['Inter','sans-serif'],
  mono:['"JetBrains Mono"','monospace']
},
fontSize:{
  /* Judul halaman / sapaan utama ringkas */
  'h1':    ['1.375rem', {lineHeight:'1.25',fontWeight:'800'}], /* 22px */
  'h2':    ['1.0625rem',{lineHeight:'1.3', fontWeight:'700'}], /* 17px */
  'h3':    ['0.9375rem',{lineHeight:'1.35',fontWeight:'600'}], /* 15px */
  /* Isi & label */
  'body-lg':['0.875rem', {lineHeight:'1.45'}],                /* 14px */
  'body':   ['0.8125rem',{lineHeight:'1.45'}],                /* 13px */
  'body-sm':['0.75rem',  {lineHeight:'1.4'}],                 /* 12px */
  'label':  ['0.75rem',  {lineHeight:'1.3', fontWeight:'600'}],/* 12px */
  'label-xs':['0.6875rem',{lineHeight:'1.25',fontWeight:'600'}],/* 11px */
  /* Angka metrik statistik proporsional */
  'metric-lg':['1.5rem',  {lineHeight:'1.2',fontWeight:'800'}], /* 24px */
  'metric-md':['1.375rem',{lineHeight:'1.2',fontWeight:'700'}], /* 22px */
},
colors:{
  canvas:'#f8f4ee',side:'#f4f0f3',panel:'#ede6ee',line:'#e2d7e3',
  plum:{DEFAULT:'#4a3e4e',900:'#221824',800:'#382d3c',700:'#46384a',600:'#584b59',500:'#6b5d6c',400:'#7d737f',300:'#7d6f80'},
  input:'#efe7ee',
  ok:{50:'#ecfdf5',100:'#d1fae5',200:'#a7f3d0',600:'#059669',700:'#047857'},
  warn:'#f59e0b',bad:'#f43f5e'
},
borderRadius:{card:'16px'}
}},plugins:[]}
