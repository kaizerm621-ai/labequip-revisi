// scratch-update.mjs — bulk identity replacement for LabEquip
import { readFileSync, writeFileSync, readdirSync, statSync } from 'fs'
import { join, extname } from 'path'

const SRC = 'src'
const BULLET = '\u2022'   // •
const DASH   = '\u2014'   // —

// ══════════════════════════════════════════════════
//  Collect every .js/.jsx/.ts/.tsx file under src/
// ══════════════════════════════════════════════════
function walk(dir) {
  let out = []
  for (const f of readdirSync(dir)) {
    const p = join(dir, f)
    if (statSync(p).isDirectory()) out.push(...walk(p))
    else if (/\.(jsx?|tsx?)$/.test(extname(p))) out.push(p)
  }
  return out
}

const files = walk(SRC)
const changed = []

for (const fp of files) {
  let orig = readFileSync(fp, 'utf8')
  let c = orig

  // ─── Student identity ───────────────────────────
  c = c.replaceAll("name:'Ahmad Fauzi'",  "name:'Agussalim'")
  c = c.replaceAll("nim:'220102045'",      "nim:'H0724517'")
  c = c.replaceAll("avatar:'AF'",          "avatar:'AG'")

  // Prodi strings
  c = c.replaceAll("prodi:'S1 Teknik Elektro / PTI'", "prodi:'Pendidikan Teknologi Informasi'")
  c = c.replaceAll("||'S1 Teknik Elektro / PTI'",     "||'Pendidikan Teknologi Informasi'")
  c = c.replaceAll("S1 Teknik Elektro / PTI",         "Pendidikan Teknologi Informasi")

  // Email
  c = c.replaceAll("ahmad.fauzi@student.univ.ac.id", "agussalim@student.unsulbar.ac.id")

  // NIM fallbacks
  c = c.replaceAll("||'220102045'", "||'H0724517'")

  // Loan/return/report meta with bullet
  c = c.replaceAll(`NIM: 220102045 ${BULLET} Mahasiswa`, `NIM: H0724517 ${BULLET} Mahasiswa`)

  // Loan id:4 — Dani Kurniawan → Muh Azhar
  c = c.replaceAll("who:'Dani Kurniawan'", "who:'Muh Azhar'")
  c = c.replaceAll(`NIM: 2202501 ${BULLET} Mahasiswa`,  `NIM: H0724513 ${BULLET} Mahasiswa`)

  // Return — Siska Amelia → Nuraliza Zulkarnain
  c = c.replaceAll("who:'Siska Amelia'", "who:'Nuraliza Zulkarnain'")
  c = c.replaceAll(`NIM: 2202540 ${BULLET} Mahasiswa PTI`, `NIM: H0724525 ${BULLET} Mahasiswa PTI`)

  // Notification messages containing old names
  c = c.replaceAll('Ahmad Fauzi mengajukan',  'Agussalim mengajukan')
  c = c.replaceAll('oleh Ahmad Fauzi',         'oleh Agussalim')
  c = c.replaceAll('Ahmad Fauzi melaporkan',   'Agussalim melaporkan')

  // who fields in notifications (target:'mahasiswa')
  c = c.replaceAll("who:'Ahmad Fauzi'", "who:'Agussalim'")

  // Login credentials comment
  c = c.replaceAll("nim '220102045'",  "nim 'H0724517'")
  c = c.replaceAll("email 'ahmad.fauzi@student.univ.ac.id'", "email 'agussalim@student.unsulbar.ac.id'")

  // Login CREDS identifiers
  c = c.replaceAll("identifiers:['220102045','ahmad.fauzi@student.univ.ac.id']",
                    "identifiers:['H0724517','agussalim@student.unsulbar.ac.id']")

  // Login fallback student object
  c = c.replaceAll("{name:'Ahmad Fauzi',nim:'220102045',avatar:'AF'}",
                    "{name:'Agussalim',nim:'H0724517',avatar:'AG'}")
  // Fallback in mahasiswa pages  (with prodi)
  c = c.replaceAll("{name:'Ahmad Fauzi',nim:'220102045',prodi:'Pendidikan Teknologi Informasi'}",
                    "{name:'Agussalim',nim:'H0724517',prodi:'Pendidikan Teknologi Informasi'}")

  // ─── Lab / unit / faculty labels ────────────────
  c = c.replaceAll("Laboratorium Teknik Elektro & PTI",
                    `Laboratorium Pendidikan Teknologi Informasi ${DASH} FKIP Unsulbar`)
  c = c.replaceAll("Laboratorium Terpadu Teknik Elektro & PTI",
                    `Laboratorium Terpadu PTI ${DASH} FKIP Unsulbar`)
  c = c.replaceAll("Pusat Manajemen Laboratorium Teknik Elektro & PTI",
                    `Pusat Manajemen Laboratorium PTI ${DASH} FKIP Universitas Sulawesi Barat`)
  c = c.replaceAll("SOP Lab Elektro", "SOP Lab PTI")

  // Catch any leftover "Teknik Elektro" (should not remain)
  // But be careful — only replace in string literals, not code comments
  // The only remaining "Teknik Elektro" should be gone by now.

  if (c !== orig) {
    writeFileSync(fp, c)
    changed.push(fp)
  }
}

console.log('=== Files changed ===')
changed.forEach(f => console.log('  ' + f))
console.log()

// ═══ Verification: grep for old strings across all source files ═══
const OLD_TERMS = [
  'Ahmad Fauzi', '220102045', 'Siska Amelia', '2202540',
  'Dani Kurniawan', '2202501', 'S1 Teknik Elektro',
  'Teknik Elektro', 'ahmad.fauzi'
]
let clean = true
for (const fp of files) {
  const c = readFileSync(fp, 'utf8')
  for (const term of OLD_TERMS) {
    if (c.includes(term)) {
      console.log(`WARNING: "${term}" still found in ${fp}`)
      clean = false
    }
  }
}
if (clean) console.log('ALL CLEAN — no old identity strings remain.')
