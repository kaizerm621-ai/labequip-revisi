# Tahap 4 — Bab V Pengujian LabEquip

Dokumen ini disusun dari kode sumber aktual di `E:\labequip1` (branch kerja saat ini), bukan dari asumsi dokumen kebutuhan. Rentang evaluasi: `src/services/labequipService.js`, `src/services/authService.js`, `src/store.js`, `src/lib/supabase.js`, serta halaman `src/pages/laboran/*` dan `src/pages/mahasiswa/*` yang relevan.

Status yang dipakai:

- **Lulus** — kebutuhan sudah terpenuhi dan dapat dibuktikan di kode.
- **Catatan** — sebagian terpenuhi, tetapi masih memiliki celah/risiko yang perlu diperbaiki.
- **Belum Ada** — kebutuhan belum diimplementasikan.

---

## 1. Code Review 9 Butir

### 1.1 Kredensial hardcoded — **Lulus**

**Bukti**

- `src/lib/supabase.js:3-4` membaca `import.meta.env.VITE_SUPABASE_URL` dan `import.meta.env.VITE_SUPABASE_ANON_KEY`; tidak ada URL/key literal.
- `.env.example:1-2` hanya berisi placeholder.
- `.gitignore:17-19` mengabaikan `.env`, `.env.local`, dan `.env.*.local`; `git ls-files` hanya melacak `.env.example`.
- `src/pages/auth/Login.jsx` menyimpan email/password di state form, lalu memanggil `loginWithSupabase`; tidak ada password akun yang ditulis di source.
- Pencarian pola `password = '...'`, `secret`, `apiKey` tidak menemukan kredensial literal.

**Kesimpulan:** tidak ada kredensial hardcoded. Kredensial operasional berada di environment variable dan tidak ikut ter-commit.

---

### 1.2 Denda hari kerja konsisten — **Catatan**

**Bukti**

- `src/services/labequipService.js:122-136` — `countWorkingDaysLate` menghitung Senin–Jumat, mengabaikan Sabtu/Minggu dan hari libur nasional.
- Fungsi yang sama dipakai UI `src/pages/laboran/Pengembalian.jsx:60` dan `:72` untuk menghitung `days` otomatis dari tanggal jatuh tempo.
- `completeReturnTx` (`labequipService.js:943-951`) memakai `countWorkingDaysLate`, lalu menghitung `totalFine = effectiveDays * fineLate + effectiveLost * fineLost`.
- UI menghitung preview denda di `Pengembalian.jsx:41-43` dengan rumus yang sama.

**Celah**

1. `labequipService.js:946` — `effectiveDays = Number.isFinite(Number(days)) ? Math.max(0, Number(days)) : computedDays`. Nilai `days` dari klien **mengalahkan** hasil hitung ulang hari kerja. Klien yang memanipulasi `days = 0` dapat menghapus denda keterlambatan.
2. `labequipService.js:948-950` — saat `kondisiMasuk` bernilai `rusak_berat`/`hilang` tetapi `lost = 0`, backend memaksa `effectiveLost = max(1, 0) = 1`, sedangkan preview UI (`Pengembalian.jsx:43`) menghitung `0`. Total denda backend bisa berbeda (lebih besar) dari yang terlihat petugas.
3. Hari libur nasional belum diperhitungkan; hanya akhir pekan.

**Rekomendasi:** hitung ulang `days` di server dari `dueDate` + `actualReturnDate` dan jangan percaya `days` dari klien; samakan aturan `effectiveLost` antara UI dan service; tambahkan tabel hari libur bila SOP menuntut.

---

### 1.3 Perubahan status memperbarui stok — **Catatan**

**Bukti transisi stok**

| Transisi | Fungsi | Stok/status unit |
|---|---|---|
| Pengajuan dibuat | `submitLoanTx` (`651`) | `dipesan` |
| Pengajuan ditolak | `rejectLoanTx` (`781-782`) | `tersedia` |
| Pengajuan dibatalkan | `cancelLoanTx` (`699-700`) | `tersedia` |
| Serah-terima QR | `confirmHandoverQrTx` (`830-831`) | `dipinjam` |
| Pengembalian selesai | `completeReturnTx` (`991-1001`) | `tersedia` / `perbaikan` / `tidak_tersedia` per unit |
| Peminjaman manual | `createManualLoanTx` (`922`) | `dipesan` |

**Celah**

1. Operasi header + detail + stok tidak atomik (bukan satu RPC/transaction). Bila insert detail gagal setelah header masuk, data dan stok dapat desinkron.
2. `cancelLoanTx` (`699-700`) mengembalikan **semua** `loan.barangIds` ke `tersedia` tanpa memeriksa status unit saat itu; unit yang sudah dialokasikan ke peminjaman lain bisa ikut dibebaskan.
3. `createManualLoanTx` menyimpan status peminjaman langsung `disetujui` (`907`) tetapi unit hanya `dipesan` (`922`). Tidak ada scan serah-terima untuk peminjaman manual, sehingga selama alat berada di tangan peminjam status unit tetap `dipesan`, bukan `dipinjam`.
4. `approveLoanTx` tidak mengubah stok — secara alur ini benar karena stok sudah `dipesan` sejak pengajuan, tetapi tidak ada verifikasi ulang bahwa unit masih `dipesan` saat disetujui.

**Rekomendasi:** bungkus transaksi di RPC PostgreSQL, validasi status unit sebelum update, dan tetapkan status `dipinjam` untuk peminjaman manual saat diserahkan.

---

### 1.4 Setujui wajib konfirmasi & Tolak wajib/mencatat alasan — **Belum Ada**

**Bukti**

- `src/pages/laboran/Peminjaman.jsx:49-57` — `handleApprove` langsung memanggil `approveLoan` tanpa dialog konfirmasi. Tombol Setujui ada di `:263` dan `:367`.
- `Peminjaman.jsx:59-71` — `handleReject` memakai modal alasan, tetapi `:61` memberi fallback:
  `const reason = rejectReason.trim() || 'Jadwal bertabrakan dengan modul praktikum reguler.'`
- `labequipService.js:768` juga memberi fallback alasan yang sama, sehingga alasan **tidak pernah benar-benar wajib** di lapisan service.
- Alasan tetap dicatat pada `alasan_penolakan` (`773`) dan `log_aktivitas` (`803`).

**Rekomendasi:** tambahkan `confirm()`/modal konfirmasi pada Setujui; tolak submit Tolak bila alasan kosong (validasi UI **dan** service), hapus fallback default.

---

### 1.5 Peminjaman manual cek stok & keunikan kode aset — **Belum Ada**

**Bukti**

- `createManualLoanTx` (`labequipService.js:866-933`):
  - `882-893` hanya melengkapi `chosenIds` dari `matchingAsset.availableUnits` bila jumlahnya kurang.
  - Bila klien mengirim `selectedBarangIds` dengan panjang tepat `qtyNum`, **tidak ada validasi** bahwa ID tersebut tersedia, milik alat yang dimaksud, atau unik. ID duplikat/unit `dipinjam` tetap diterima.
  - `895` hanya memeriksa jumlah, bukan status/keunikan.
- `createAssetGroupTx` (`569-607`) membentuk `kode_aset` dari `baseCode` + suffix, tetapi tidak memeriksa duplikasi kode di database sebelum insert; duplikat hanya tertangkap bila constraint DB menolak.
- UI `Peminjaman.jsx:589-615` hanya menampilkan `availableUnitsList` (unit tersedia), sehingga risiko lebih besar berasal dari pemanggilan service langsung/API, bukan UI normal.

**Rekomendasi:** validasi setiap `id_barang` terhadap `availableUnits` (status `tersedia`, bukan duplikat, milik aset yang sama); cek `kode_aset` unik sebelum insert atau andalkan unique constraint + pesan error yang ramah.

---

### 1.6 Batas durasi dari konfigurasi — **Belum Ada**

**Bukti**

- `DEFAULT_SETTINGS.maxDays = '7 Hari (Sesuai SOP Lab PTI)'` (`labequipService.js:11`).
- `Pengaturan.jsx:109-113` menyimpan `maxDays` ke `s.settings`, tetapi nilainya hanya ditampilkan; tidak ada pembacaan `maxDays` di service transaksi.
- Batas 7 hari masih hardcoded:
  - `MhsKatalog.jsx:159-160` — `if(diffDays > 7)`.
  - `createManualLoanTx` (`labequipService.js:871`) — `new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)`.
  - `Peminjaman.jsx:79`, `:467`, `:647` — fallback teks “7 Hari”.
- Format `maxDays` berupa string bebas, bukan angka, sehingga belum siap dipakai sebagai batas numerik.

**Rekomendasi:** ubah `maxDays` menjadi angka (`maxDays: 7`) atau parsing terkontrol; gunakan nilai settings di `submitLoanTx`, `createManualLoanTx`, dan validasi UI; hapus angka 7 yang tersebar.

---

### 1.7 Reset Data Demo dibatasi peran — **Catatan**

**Bukti**

- `README.md:3` menyebut tombol **“Reset Data Demo”** di sidebar.
- Implementasi aktual bernama **“Reset Preferensi Lokal”** (`App.jsx:250`) dan hanya dirender untuk staf: `{!isMhs && (...)}` (`App.jsx:239`).
- `store.reset` (`store.js:429-435`) hanya menghapus `labequip.prefs.v1` dan `labequip.v1`, lalu `logout()`. Tidak ada pemeriksaan peran di dalam fungsi.
- Tidak ada reset data demo (seed ulang) sama sekali; tombol hanya membersihkan preferensi localStorage.

**Celah:** pembatasan peran hanya di UI (`!isMhs`), bukan di fungsi; nama/dokumentasi tidak sesuai perilaku; mahasiswa tetap dapat memanggil `store.reset()` dari console (dampaknya kecil, tetapi tetap bukan kontrol peran yang sah).

**Rekomendasi:** tambahkan guard peran di `reset()` (mis. hanya `id_peran` 2/3/4), perbaiki nama tombol/README, dan pisahkan “reset preferensi” dari “reset data demo” bila fitur demo benar-benar dibutuhkan.

---

### 1.8 Berita acara Selesai dikunci — **Catatan**

**Bukti**

- UI `Pengembalian.jsx`:
  - `350` menghitung `isFinished`.
  - `359-361` hanya menampilkan tombol Tutup saat selesai.
  - `376-380` banner read-only.
  - `388`, `399`, `410`, `419`, `436-437` menonaktifkan input.
- Backend `completeReturnTx` (`labequipService.js:935-1027`) **tidak** memeriksa status peminjaman/pengembalian. Setiap pemanggilan selalu:
  - insert baris baru ke `pengembalian` (`965-975`),
  - insert ulang `detail_pengembalian` (`989`),
  - menimpa kondisi unit (`1000`),
  - menetapkan peminjaman `selesai` (`1004`).
- `Pengembalian.jsx:107-152` (`handleFinish`) tidak melakukan early-return bila `isFinished`; proteksi hanya dari tombol yang tidak dirender.

**Celah:** kunci berita acara hanya kosmetik di UI. Pemanggilan service langsung dapat membuat berita acara ganda/menimpa data yang sudah final.

**Rekomendasi:** di service, tolak bila `peminjaman.status_peminjaman === 'selesai'` atau sudah ada `pengembalian` untuk `id_peminjaman`; tambahkan unique constraint `id_peminjaman` pada tabel pengembalian.

---

### 1.9 Penamaan, struktur, duplikasi, komentar — **Catatan**

**Bukti**

- `src/services/labequipService.js` berukuran **1.168 baris** dan menangani auth-check, mapping data, notifikasi, log, aset, peminjaman, pengembalian, dan laporan. `src/pages/laboran/Pengembalian.jsx` 502 baris.
- Penamaan campur Indonesia–Inggris: `submitLoanTx`, `createAssetGroupTx`, `tgl_pinjam`, `hari_terlambat`, `kondisi_keluar`, `fineLate`.
- Duplikasi konstanta/aturan:
  - fallback denda `5000`/`150000` diulang di `labequipService.js:939-940` dan `Pengembalian.jsx:41-42` (seharusnya cukup `DEFAULT_SETTINGS`).
  - angka 7 hari diulang di `MhsKatalog.jsx:159`, `createManualLoanTx:871`, `Peminjaman.jsx:79/467/647`.
  - regex catatan usang `sedang dipinjam|menunggu scan qr|menunggu pemeriksaan fisik` diduplikasi di `Pengembalian.jsx` dan logika serupa di service (`954`).
  - ternary di `labequipService.js:950` menguji ulang `isSevereCond` yang sudah dihitung di `949` — simpul keputusan redundan.
  - cabang `effectiveLost || 1` pada `957` dan `959` tidak pernah bernilai 0 ketika `resolvedCond` `hilang`/`rusak_berat`, sehingga `|| 1` adalah kode mati.
- Komentar bernomor tiket (`// T01 / B04: ...` di `Pengembalian.jsx:136`) bercampur dengan komentar penjelas; tidak konsisten.

**Rekomendasi:** pecah service per domain (`loanService`, `returnService`, `assetService`, `reportService`), satukan konstanta di satu modul, ganti angka ajaib dengan settings, dan hapus cabang mati.

---

## 2. Analisis White-Box

### 2.1 Metodologi

- Metrik: **McCabe Cyclomatic Complexity** `V(G) = P + 1`, dengan `P` = jumlah simpul keputusan: `if`, `else if`, `for`, `while`, operator short-circuit `&&`/`||`, dan operator ternary `? :`.
- Optional chaining (`?.`) **tidak** dihitung sebagai keputusan V(G) karena bukan percabangan alur, meskipun V8 coverage menghitungnya sebagai branch. Perbedaan inilah yang membuat angka V(G) dan angka branch coverage berbeda.
- `else if` dihitung satu keputusan (bukan dua).
- Jalur dasar disusun dengan `J1` sebagai jalur utama (happy path), lalu `J2…Jn` masing-masing membalik satu keputusan, dengan prasyarat agar simpul tersebut tercapai.

### 2.2 `submitLoanTx` — `labequipService.js:609-682`

**Daftar keputusan**

| Kode | Baris | Keputusan |
|---|---|---|
| D1 | 611 | `if (!check.ok)` |
| D2 | 615 | `activeAsset.availableUnits \|\| []` |
| D3 | 617 | ternary `selectedBarangIds.length === qtyNum` |
| D4 | 621 | `if (chosenIds.length < qtyNum)` |
| D5 | 631 | ternary `notes ? ... : fullPurpose` |
| D6 | 637 | `if (loanErr)` |
| D7 | 644 | ternary `unit?.kondisi_terakhir === 'rusak_ringan'` |
| D8 | 649 | `if (detErr)` |
| D9 | 662 | `if (laboranUser?.id_pengguna)` |

`P = 9` → **V(G) = 10**.

**Tabel jalur dasar**

| Jalur | Keputusan | Input uji | Hasil diharapkan |
|---|---|---|---|
| J1 | Semua jalur normal | staf valid, `availableUnits` 3 unit, `selectedBarangIds` 2 ID, `qtyNum=2`, tanpa catatan | `ok:true`, header + 2 detail, unit `dipesan` |
| J2 | D1 true | `auth=null` / peran 9 | `ok:false`, tidak ada query DB |
| J3 | D2 false | `availableUnits` tidak ada, `selected=[]`, `qty=2` | `ok:false`, pesan unit tidak mencukupi |
| J4 | D3 false | `selected=[]`, `availableUnits` cukup | unit dipilih otomatis dari `availableUnits`, sukses |
| J5 | D4 true | `availableUnits` 1 unit, `qty=2`, `selected=[]` | `ok:false`, pesan unit tidak mencukupi |
| J6 | D5 true | `notes='Probe lengkap'` | `keperluan` memuat `Catatan: Probe lengkap` |
| J7 | D6 true | mock insert `peminjaman` error | `ok:false`, pesan error header |
| J8 | D7 true | unit pertama `kondisi_terakhir='rusak_ringan'` | `detail.kondisi_keluar='rusak_ringan'` |
| J9 | D8 true | mock insert `detail_peminjaman` error | `ok:false`, pesan error detail |
| J10 | D9 true | `users` berisi laboran (`id_peran=2`) | notifikasi kedua (untuk laboran) ikut dibuat |

### 2.3 `completeReturnTx` — `labequipService.js:935-1027`

**Daftar keputusan**

| Kode | Baris | Keputusan |
|---|---|---|
| D1 | 937 | `if (!check.ok)` |
| D2 | 939 | ternary validitas `settings.fineLate` |
| D3 | 940 | ternary validitas `settings.fineLost` |
| D4 | 942 | `actualReturnDate &&` |
| D5 | 942 | ternary format tanggal `YYYY-MM-DD` |
| D6 | 944 | ternary `activeModal.dueDate` |
| D7 | 945 | `Number(days) \|\| 0` |
| D8 | 946 | ternary `Number.isFinite(days)` |
| D9 | 948 | `kondisiMasuk \|\| fallback` |
| D10 | 948 | ternary `lost > 0` |
| D11 | 949 | `\|\|` `hilang` / `rusak_berat` |
| D12 | 950 | ternary `isSevereCond` |
| D13 | 950 | `Number(lost) \|\| 0` (cabang true) |
| D14 | 950 | `Number(lost) \|\| 0` (cabang false) |
| D15 | 953 | `condNotes \|\| ''` |
| D16 | 957 | ternary `resolvedCond === 'hilang'` |
| D17 | 957 | `effectiveLost \|\| 1` |
| D18 | 959 | ternary `resolvedCond === 'rusak_berat'` |
| D19 | 959 | `effectiveLost \|\| 1` |
| D20 | 961 | ternary `resolvedCond === 'rusak_ringan'` |
| D21 | 963 | `!rawNote \|\|` |
| D22 | 963 | ternary `isStaleNote` |
| D23 | 977 | `if (retErr)` |
| D24 | 979 | `activeModal.detailLoans \|\| []` |
| D25 | 980 | `if (detailLoans.length > 0)` |
| D26 | 981 | ternary `resolvedCond === 'hilang'` |
| D27 | 982 | ternary `isSevereCond` |
| D28 | 986 | ternary `idx < effectiveLost` |
| D29 | 991 | loop `for (i < detailLoans.length)` |
| D30 | 993 | ternary `i < effectiveLost` |
| D31 | 996 | ternary `condForUnit === 'hilang'` |
| D32 | 998 | ternary `condForUnit === 'rusak_berat'` |
| D33 | 1006 | `if (activeModal.id_peminjam)` |
| D34 | 1011 | ternary `totalFine > 0` |

`P = 34` → **V(G) = 35**.

**Tabel jalur dasar** (J1 = baseline; J2–J35 membalik satu keputusan, dengan prasyarat agar simpul tercapai)

Baseline J1: staf valid; `settings {fineLate:5000, fineLost:150000}`; `actualReturnDate='2026-01-08'`; `dueDate='2026-01-05'`; `days=3`; `lost=0`; `kondisiMasuk='baik'`; `condNotes=''`; 2 unit; `id_peminjam=7`. Hasil: `ok:true`, `totalFine=15000`, 2 unit `tersedia`, peminjaman `selesai`, notifikasi denda.

| Jalur | Keputusan | Input kunci | Hasil diharapkan |
|---|---|---|---|
| J1 | Baseline | lihat di atas | `totalFine=15000`, status selesai |
| J2 | D1 true | `auth` mahasiswa / null | `ok:false`, tanpa tulis DB |
| J3 | D2 false | `fineLate='abc'`, `days=1` | fallback 5000, `totalFine=5000` |
| J4 | D3 false | `fineLost=null`, `kondisiMasuk='rusak_berat'`, `lost=1` | fallback 150000 |
| J5 | D4 false | `actualReturnDate=''` | `tgl_kembali_aktual` = tanggal hari ini (ISO) |
| J6 | D5 false | `actualReturnDate='08-01-2026'` | fallback tanggal hari ini |
| J7 | D6 false | `dueDate=null`, `days=4` | `computedDays=4` (D7 true) |
| J8 | D7 false | `dueDate=null`, `days=undefined` | `computedDays=0` |
| J9 | D8 false | `days='abc'`, `dueDate='2026-01-05'`, kembali `2026-01-08` | `effectiveDays=3` dari hitung ulang |
| J10 | D9 false | `kondisiMasuk=''`, `lost=0` | `resolvedCond='baik'` |
| J11 | D10 true | `kondisiMasuk=''`, `lost=1` | `resolvedCond='rusak_berat'` |
| J12 | D11 false | `kondisiMasuk='rusak_ringan'` | `isSevereCond=false` |
| J13 | D12 true | `kondisiMasuk='rusak_berat'`, `lost=1` | `effectiveLost=1`, denda 150000 |
| J14 | D13 true | `kondisiMasuk='rusak_berat'`, `lost=2` | `effectiveLost=2` |
| J15 | D14 true | `kondisiMasuk='baik'`, `lost=1` | `effectiveLost=1` (denda lost tetap dikenakan) |
| J16 | D15 true | `condNotes='Unit lengkap'` | catatan dipakai apa adanya (bila tidak stale) |
| J17 | D16 true | `kondisiMasuk='hilang'`, `lost=1` | catatan default “hilang” |
| J18 | D17 false | `kondisiMasuk='hilang'` | **tidak tercapai** — `effectiveLost` minimal 1 |
| J19 | D18 true | `kondisiMasuk='rusak_berat'`, `lost=1` | catatan default “kerusakan berat” |
| J20 | D19 false | `kondisiMasuk='rusak_berat'` | **tidak tercapai** — `effectiveLost` minimal 1 |
| J21 | D20 true | `kondisiMasuk='rusak_ringan'`, `lost=0` | catatan default “kerusakan ringan” |
| J22 | D21 false | `condNotes='Catatan QC'` | `finalNotes` = catatan asli |
| J23 | D22 true | `condNotes='Sedang Dipinjam (Menunggu Loket)'` | regex stale → catatan default |
| J24 | D23 true | mock insert `pengembalian` error | `ok:false`, `totalFine` dipertahankan |
| J25 | D24 false | `activeModal.detailLoans=undefined` | tanpa insert detail & update unit |
| J26 | D25 false | `activeModal.detailLoans=[]` | tanpa loop/update unit |
| J27 | D26 true | `kondisiMasuk='hilang'` | `severeUnitCond='hilang'` |
| J28 | D27 true | `kondisiMasuk='rusak_berat'` | `healthyUnitCond='baik'` |
| J29 | D28 true | `effectiveLost=1`, `idx=0` | unit pertama `kondisi_masuk` severe |
| J30 | D29 (loop) | 2 unit, `effectiveLost=1` | loop 2 iterasi; unit kedua sehat |
| J31 | D30 true | `i=0 < effectiveLost=1` | `condForUnit=severeUnitCond` |
| J32 | D31 true | `severeUnitCond='hilang'` | unit `tidak_tersedia` |
| J33 | D32 true | `severeUnitCond='rusak_berat'` | unit `perbaikan` |
| J34 | D33 false | `id_peminjam=null` | tanpa notifikasi |
| J35 | D34 false | `days=0`, `lost=0` | pesan notifikasi tanpa teks denda |

**Temuan white-box**

- `J18` dan `J20` mengonfirmasi dua cabang mati (`effectiveLost || 1` saat kondisi sudah pasti severe).
- `D12`/`D27` menguji ulang `isSevereCond` yang sudah dihitung `D11`; V(G) membengkak tanpa menambah perilaku.
- Jalur J15/J16 memperlihatkan potensi denda `fineLost` dikenakan meski `kondisiMasuk='baik'` (cukup set `lost>0`). Ini perlu aturan eksplisit.

---

## 3. Unit Testing (Vitest)

### 3.1 Konfigurasi

- Dependency: `vitest@2.1.9`, `@vitest/coverage-v8@2.1.9` (devDependencies).
- Script: `npm test` → `vitest run`; `npm run test:coverage` → `vitest run --coverage`.
- Config: `vitest.config.js` (environment `node`, include `tests/**/*.test.js`, coverage provider `v8`, reporter `text`, `json-summary`, `html`).
- Mock Supabase: `tests/helpers/supabaseMock.js` (query builder thenable: `insert/update/select/eq/in/single`), sehingga transaksi diuji tanpa jaringan.
- Mock `verifyRoleAccess`: role nyata divalidasi dengan aturan yang sama (`ALL_ROLE_IDS`, `STAFF_ROLE_IDS`).

### 3.2 Pemetaan dan hasil

| Kode | Skenario | Fungsi | Hasil |
|---|---|---|---|
| UT-01 | Jatuh tempo = tanggal referensi → 0 hari | `countWorkingDaysLate` | Lulus |
| UT-02 | Jumat → Senin = 1 hari kerja | `countWorkingDaysLate` | Lulus |
| UT-03 | Rentang hanya akhir pekan = 0 | `countWorkingDaysLate` | Lulus |
| UT-04 | Format `dd Mon yyyy`, satu minggu = 5 hari | `countWorkingDaysLate` | Lulus |
| UT-05 | Tanggal kosong/invalid = 0 | `countWorkingDaysLate` | Lulus |
| UT-06 | Denda 5 hari × `fineLate` = 25.000 | `countWorkingDaysLate` + settings | Lulus |
| UT-07 | Tolak sesi/peran tidak sah | `submitLoanTx` | Lulus |
| UT-08 | Unit tersedia < qty | `submitLoanTx` | Lulus |
| UT-09 | Pengajuan valid → header, detail, unit `dipesan` | `submitLoanTx` | Lulus |
| UT-10 | Insert header gagal | `submitLoanTx` | Lulus |
| UT-11 | Insert detail gagal | `submitLoanTx` | Lulus |
| UT-12 | Mahasiswa tidak boleh proses kembali | `completeReturnTx` | Lulus |
| UT-13 | Telat 3 hari → denda 15.000, status selesai | `completeReturnTx` | Lulus |
| UT-14 | 1 unit hilang → denda 150.000, unit `tidak_tersedia` | `completeReturnTx` | Lulus |
| UT-15 | Insert pengembalian gagal → `totalFine` tetap dikembalikan | `completeReturnTx` | Lulus |
| UT-16 | Pengelompokan unit sejenis → satu aset, stok 2 | `groupBarangToAssets` | Lulus |
| UT-17 | Unit nonaktif diabaikan; stok 0 + perbaikan | `groupBarangToAssets` | Lulus |
| UT-18 | Stok > 3 → `Tersedia`; SOP ESP32 | `groupBarangToAssets` | Lulus |
| UT-19 | Agregasi denda per `id_pengguna` | `calculateStudentFine` | Lulus |
| UT-20 | Agregasi denda per nama/NIM | `calculateStudentFine` | Lulus |
| UT-21 | State kosong / nama default `Mahasiswa` → 0 | `calculateStudentFine` | Lulus |

**Ringkasan eksekusi**

```text
Test Files  2 passed (2)
Tests       21 passed (21)
Duration    ~1,2 s
```

### 3.3 Coverage

Perintah: `npx vitest run --coverage` (V8).

**Ringkasan modul**

| File | % Statements | % Branch | % Funcs | % Lines |
|---|---:|---:|---:|---:|
| `src/services/labequipService.js` | 32,61 | 72,26 | 34,78 | 32,61 |
| `src/store.js` | 4,26 | 75,00 | 25,00 | 4,26 |
| **Total** | **25,03** (351/1402) | **72,61** (114/157) | **33,33** (9/27) | **25,03** (351/1402) |

**Cakupan fungsi yang menjadi target pengujian** (dihitung dari `coverage/coverage-final.json`)

| Fungsi | Baris | Statements | Branches |
|---|---|---:|---:|
| `countWorkingDaysLate` | 122–136 | 100% (15/15) | 100% (9/9) |
| `groupBarangToAssets` | 138–188 | 100% (46/46) | 72,2% (26/36) |
| `submitLoanTx` | 609–682 | 100% (64/64) | 90,0% (18/20) |
| `completeReturnTx` | 935–1027 | 100% (82/82) | 68,8% (33/48) |

**Catatan interpretasi**

- Seluruh baris kode pada empat fungsi target sudah dieksekusi minimal sekali (statement 100%).
- Angka total rendah (25,03%) karena modul `labequipService.js` juga memuat fungsi di luar lingkup pengujian (fetch data, notifikasi, aset, laporan, progres laporan) yang tidak dipanggil oleh 21 test ini.
- Branch `completeReturnTx` 68,8% konsisten dengan temuan white-box: beberapa cabang (`effectiveLost || 1` pada kondisi severe) memang tidak dapat dicapai.
- Branch `groupBarangToAssets` 72,2% terutama karena kombinasi kondisi `kondisi_terakhir` dan fallback kategori/lokasi belum seluruhnya diuji.

---

## 4. Kesimpulan

| No | Butir | Status |
|---|---|---|
| 1 | Kredensial hardcoded | **Lulus** |
| 2 | Denda hari kerja konsisten | **Catatan** |
| 3 | Perubahan status memperbarui stok | **Catatan** |
| 4 | Konfirmasi Setujui & alasan Tolak wajib | **Belum Ada** |
| 5 | Peminjaman manual cek stok & keunikan kode aset | **Belum Ada** |
| 6 | Batas durasi dari konfigurasi | **Belum Ada** |
| 7 | Reset Data Demo dibatasi peran | **Catatan** |
| 8 | Berita acara Selesai dikunci | **Catatan** |
| 9 | Penamaan/struktur/duplikasi/komentar | **Catatan** |

**Prioritas perbaikan**

1. **Tinggi:** validasi alasan Tolak dan konfirmasi Setujui (butir 4); validasi stok/keunikan peminjaman manual (butir 5); guard backend berita acara selesai (butir 8); hitung ulang denda di server (butir 2).
2. **Sedang:** gunakan `maxDays` dari settings (butir 6); bungkus transaksi stok secara atomik (butir 3); guard peran pada `reset()` dan perbaiki nama/dokumentasi (butir 7).
3. **Rendah:** refactor service monolitik dan hapus duplikasi/cabang mati (butir 9).

**Kesimpulan pengujian:** 21 unit test lulus. Fungsi inti transaksi dan perhitungan denda mencapai 100% statement coverage, dengan sisa branch yang tidak tercakup sebagian besar merupakan cabang mati atau kombinasi yang perlu dirapikan. Perbaikan pada butir 2, 4, 5, 6, dan 8 direkomendasikan sebelum sistem dinyatakan siap produksi.
