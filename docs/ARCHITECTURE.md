# System Architecture — Dompetin

> **Arsitektur Inti:** **Aplikasi Web Pengelolaan Keuangan Pribadi** (*Client-Side Single Page Application* di root `/`) berbasis **React 19 + TypeScript + Vite + Tailwind CSS** yang terhubung langsung ke **Firebase Authentication** dan **Cloud Firestore** dengan sinkronisasi *real-time* (`onSnapshot`), operasi saldo atomik (`runTransaction`), dukungan *offline-first* (`persistentLocalCache`), serta ekspor laporan **PDF** dan **Excel (`.xlsx`)** di sisi klien.

---

## 1. Tech Stack & Dependensi Utama

| Lapisan | Teknologi & Versi | Peran |
| :--- | :--- | :--- |
| **Bahasa Utama** | **TypeScript (`^5.7.3`)**, **HTML5**, **CSS3** | Logika aplikasi yang *type-safe*, struktur antarmuka semantik, dan tata letak responsif |
| **Framework & Build** | **React (`^19.0.0`)** + **Vite (`^6.2.0`)** | Komponen UI modular, *lazy loading* halaman, dan kompilasi target `es2022` dengan *manual chunking* (`vendor`, `firebase`) |
| **Styling & Ikon** | **Tailwind CSS (`^3.4.17`)** + **Material Symbols Outlined** | Sistem token tema *Crisp Emerald* (`tailwind.config.js`), tipografi Google Fonts, dan ikonografi terstandar |
| **Autentikasi** | **Firebase Authentication (`firebase ^11.4.0`)** | Login Email/Sandi (dengan opsi *Remember Session*), *Lupa Kata Sandi*, dan *Google OAuth 2.0 Sign-In* |
| **Database & Sync** | **Cloud Firestore** + **IndexedDB Persistent Cache** | Penyimpanan dokumen *real-time* (`onSnapshot`), konsistensi atomik (`runTransaction`), dan cache multi-tab (`persistentMultipleTabManager`) |
| **Ekspor Laporan** | **`write-excel-file` (`^4.1.21`)** + **CSS `@media print`** | Ekspor workbook Excel `.xlsx` 3 sheet dengan formula & ikon PNG (`favicon.svg`), serta cetak PDF A4 terstruktur |
| **Pengujian** | **Vitest (`^3.0.7`)**, **Testing Library React (`^16.3.3`)**, **jsdom (`^31.0.1`)** | Pengujian unit logika finansial dan pengujian integrasi alur 7 halaman SPA |
| **Hosting & CI/CD** | **GitHub** + **Vercel** (`vercel.json`) | Repositori publik aman (`.gitignore` memblokir `.env*` & file konfigurasi privat Firebase) dengan SPA rewrite dan header keamanan |

---

## 2. Diagram Arsitektur Sistem

```text
┌──────────────────────────────────────────────────────────────────────────┐
│                 Presentation Layer (Responsive Web SPA)                  │
│   Mobile (< 640px)  │  Tablet (640–1023px)  │  Desktop (1024px–1440px+)  │
│   React 19 • TypeScript • Tailwind CSS (Crisp Emerald) • Material Icons  │
│   Export Engine: PrintableRecapReport (PDF) & write-excel-file (.xlsx)   │
└────────────────────────────────────┬─────────────────────────────────────┘
                                     │
                                     ▼
┌──────────────────────────────────────────────────────────────────────────┐
│              State, Navigation & Real-Time Sync Layer                    │
│  • AuthContext       — Auth Guard (onAuthStateChanged) & session control │
│  • FinanceContext    — Real-time wallets, recent tx, budgets, goals,     │
│                        offline banner, & toast queue                     │
│  • NavigationContext — Single-URL SPA state di root `/` + pageParams     │
│  • Schema Validators — Normalisasi & sanitasi dokumen Firestore          │
│  • Local Cache       — persistentLocalCache + persistentMultipleTabMgr   │
└───────────────────┬────────────────────────────────────┬─────────────────┘
                    │                                    │
                    ▼                                    ▼
┌────────────────────────────────────┐ ┌───────────────────────────────────┐
│      Firebase Authentication       │ │          Cloud Firestore          │
│  • Email & Password                │ │  • users/{uid}                    │
│  • Local vs Session Persistence    │ │  • users/{uid}/wallets            │
│  • Google OAuth 2.0 Sign-In        │ │  • users/{uid}/transactions       │
│  • Password Reset Email Flow       │ │  • users/{uid}/budgets/{YYYY-MM}  │
│                                    │ │  • users/{uid}/savingGoals        │
└────────────────────────────────────┘ └───────────────────────────────────┘
```

---

## 3. Tanggung Jawab Tiap Lapisan (*Layers*)

### A. Presentation Layer & Adaptive Shell (`AppShell.tsx`)
- **Single-URL SPA di Root `/`:** Seluruh perpindahan halaman dikelola di memori oleh `NavigationContext` tanpa mengubah path URL. `App.tsx` otomatis menormalisasi path non-`/` ke `/` dan memuat 5 halaman sekunder melalui `React.lazy` + `Suspense`.
- **Adaptive Navigation:**
  - **Mobile & Tablet (`< 1024px`):** *Fixed Bottom Navigation Bar* 4 tab (*Beranda*, *Transaksi*, *Anggaran*, *Dompet*) yang dilindungi dengan `touch-none overscroll-y-contain` serta *event listener* non-pasif (`wheel` & `touchmove`) agar menggulir di atas navigasi bawah tidak menggeser konten utama.
  - **Desktop (`≥ 1024px`):** *Fixed Left Sidebar* (`240px`, `w-60`) dengan 5 menu utama (termasuk *Target Tabungan*), *independent scroll* tanpa scrollbar terlihat (`.scrollbar-none`, `overscroll-y-contain`), dan blok logo **Dompetin** statis non-tautan.
  - **Layar Fokus:** Halaman *Catat Transaksi* dan *Masuk & Daftar* tampil tanpa navigasi utama agar bebas distraksi.
- **Responsive Fluid Width & Ultrawide Cap:** Konten utama (`<main id="konten-utama">`) melebar penuh mengikuti layar mobile, tablet, dan desktop hingga batas nyaman `max-w-[1440px]` (`mx-auto`) untuk monitor *ultrawide* (`1920px+`).
- **Active Tab Smooth Scroll:** Mengklik item navigasi yang sedang aktif di sidebar kiri maupun navigasi bawah menggulirkan kontainer konten kembali ke atas secara mulus (`behavior: 'smooth'`, otomatis `'auto'` saat `prefers-reduced-motion` aktif).

### B. State, Context & Real-Time Sync Layer
- **`AuthContext` (`src/context/AuthContext.tsx`):** Memantau `onAuthStateChanged`, menjalankan `ensureUserInitialized` untuk membuat profil/anggaran/dompet awal pengguna baru, serta mengelola persistensi sesi (`browserLocalPersistence` bila *Ingat sesi* aktif, atau `browserSessionPersistence` bila tidak).
- **`FinanceContext` (`src/context/FinanceContext.tsx`):** Mengelola langganan *real-time* (`onSnapshot`) untuk `wallets`, 12 transaksi terbaru (`recentTransactions`), anggaran bulan berjalan & bulan sebelumnya (`currentBudget`, `previousBudget`), dan `savingGoals`, serta memantau status `navigator.onLine` untuk menampilkan banner *offline* dan antrean *toast* dengan pembersihan timer otomatis.
- **Zero-Flicker Month Switching (`LaporanAnggaran`):** Berlangganan 6 bulan terakhir sekaligus ke dalam map `monthlyBudgets` sehingga perpindahan periode (`Des 2026`, `Nov 2026`, `Okt 2026`) berlangsung instan tanpa kedipan atau pembuatan ulang *listener*.
- **Offline Persistence (`src/config/firebase.ts`):** Menggunakan API modern Firestore v11 `initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) })`, disertai dukungan emulator lokal opsional melalui `VITE_USE_FIREBASE_EMULATOR=true`.

### C. Export Layer (PDF & Excel `.xlsx`)
- **Ekspor PDF (`src/components/PrintableRecapReport.tsx` + `src/index.css`):**
  - Dirender tersembunyi di layar (`hidden print:flex`) dan dicetak via `window.print()` dengan `document.title` diset ke `Dompetin Rekap <Bulan Tahun>`.
  - `@media print` mengatur `@page { size: A4 portrait; margin: 0; }` untuk menghilangkan header/footer bawaan browser (`localhost`, `1/1`), dengan kontainer `min-h-[296mm]` agar *footer* (`Dompetin - Pengelolaan Keuangan` | `Halaman 1 dari 1`) menempel di tepi bawah 1 halaman penuh A4.
  - Menyertakan zona waktu Indonesia dinamis (`WIB`/`WITA`/`WIT`), 3 kartu ringkasan arus kas, ringkasan arus per dompet, dan tabel 6 kolom bergaris pemisah vertikal.
- **Ekspor Excel (`src/utils/exportRecap.ts`):**
  - Memuat `write-excel-file/browser` secara dinamis (*code-split*) dan merender `/favicon.svg` ke PNG `128×128` via `<canvas>` untuk disematkan pada kop sheet utama.
  - Menghasilkan file **`Dompetin Rekap <Bulan Tahun>.xlsx`** berisi **3 sheet** tanpa baris terkunci (`stickyRowsCount` tidak dipakai agar gulir normal):
    1. **`Transaksi`**: Kop 2 baris berikon `favicon.svg`, tabel header hijau `#005F49` dengan **AutoFilter**, nominal bertanda (`#,##0;-#,##0;0`), serta ringkasan bawah berbasis formula `=SUMIF(...)` dan penjumlahan selisih bersih.
    2. **`Ringkasan Kategori`**: 6 kategori pengeluaran (beserta batas anggaran & realisasi) dan kategori pemasukan dengan formula `=C-D` (sisa anggaran) dan `=D/C` (persentase pemakaian).
    3. **`Saldo Dompet`**: Daftar dompet/rekening dengan kalkulasi saldo awal & akhir periode, status aktif, serta baris `Total Kekayaan Likuid` berbasis formula `=SUM(...)`.

### D. Security & Data Integrity Layer
- **Firestore Security Rules (`firestore.rules`):** Isolasi ketat berbasis `request.auth.uid == userId`, validasi skema field wajib & `hasOnly`, rentang integer Rupiah (`-10^12..10^12` atau `1..10^12`), imutabilitas `uid`/`createdAt`, larangan penghapusan dokumen profil, serta aturan *default deny* untuk seluruh path lain.
- **Atomic Consistency (`runTransaction`):** Seluruh mutasi keuangan (*catat/edit/hapus transaksi*, *pindah saldo*, *setor tabungan*, *simpan batas anggaran*, *inisialisasi pengguna*) dijalankan melalui `runTransaction` agar saldo dan anggaran tidak pernah selisih.
- **Client Schema Normalization (`src/services/schemaValidators.ts`):** Memvalidasi dan menormalkan seluruh dokumen mentah Firestore sebelum masuk ke state React.

---

## 4. Struktur Direktori Proyek

```text
dompetin/
├── public/
│   └── favicon.svg                 # Ikon resmi Dompetin (dipakai di tab, UI, PDF, & Excel)
├── docs/                           # Dokumentasi produk, UX, desain, database, & arsitektur
├── src/
│   ├── App.tsx                     # Root AuthGate, lazy-loading 5 halaman, & normalisasi path `/`
│   ├── main.tsx                    # Entry point React 19
│   ├── index.css                   # Token CSS variables, @layer components ikon, & @media print
│   ├── assets/
│   │   └── ilustrasi-dompetin.webp # Ilustrasi target tabungan
│   ├── config/
│   │   └── firebase.ts             # Inisialisasi Firebase Auth, Firestore Persistent Cache, & Emulator
│   ├── types/
│   │   └── finance.ts              # Tipe domain (UserProfile, Wallet, Transaction, Budget, SavingGoal)
│   ├── context/
│   │   ├── AuthContext.tsx         # State autentikasi, persistensi sesi, & aksi auth
│   │   ├── FinanceContext.tsx      # Real-time listeners, status offline, toast queue, & mutasi data
│   │   └── NavigationContext.tsx   # State navigasi SPA root `/` & parameter antar halaman
│   ├── services/
│   │   ├── authService.ts          # Email/Sandi, Remember Session, Google Sign-In, Reset Sandi, Init User
│   │   ├── walletService.ts        # Subscribe dompet, tambah/hapus dompet, & transfer atomik
│   │   ├── transactionService.ts   # Pagination 10/halaman, mutasi per dompet, & CRUD atomik
│   │   ├── budgetService.ts        # Subscribe & simpan batas anggaran bulanan atomik
│   │   ├── goalService.ts          # Subscribe target, buat target, & setoran tabungan atomik
│   │   └── schemaValidators.ts     # Normalisasi & validasi payload dokumen Firestore
│   ├── utils/
│   │   ├── formatCurrency.ts       # Format Rupiah, tanda +/-, status anggaran, & validasi nominal
│   │   ├── dateGrouping.ts         # monthKey/dateKey lokal, label bulan/tanggal, & grouping harian
│   │   ├── exportRecap.ts          # Generator Excel (.xlsx) 3 sheet dengan formula & ikon PNG
│   │   └── __tests__/
│   │       └── financeLogic.test.ts # 10 unit test logika finansial & tanggal
│   ├── components/
│   │   ├── AppShell.tsx            # Shell responsif (Sidebar, Bottom Nav, Scroll Lock, ToastViewport)
│   │   ├── DompetinLogo.tsx        # Komponen logo resmi berbasis /favicon.svg
│   │   ├── Icon.tsx                # Pembungkus Material Symbols Outlined
│   │   ├── ModalDialog.tsx         # Modal berbasis native <dialog> (Bottom Sheet mobile / Dialog desktop)
│   │   ├── TransactionRow.tsx      # Baris transaksi kronologis seragam
│   │   ├── GoalDepositModal.tsx    # Modal setoran cepat target tabungan
│   │   ├── PrintableRecapReport.tsx # Template cetak PDF A4 sesuai desain Stitch
│   │   └── DataStateViews.tsx      # Komponen EmptyStateCard & ErrorStateCard
│   ├── pages/
│   │   ├── MasukDaftar/index.tsx   # Login, Daftar (+ Terms/Privacy modal), & Lupa Kata Sandi
│   │   ├── Beranda/index.tsx       # Dashboard, toggle privasi saldo hero, dompet, anggaran, & target
│   │   ├── CatatTransaksi/index.tsx # Form fokus <5 detik + kartu Ringkasan Transaksi
│   │   ├── RiwayatTransaksi/index.tsx # Filter, pencarian, pagination, edit/hapus, & Ekspor PDF/Excel
│   │   ├── LaporanAnggaran/index.tsx # Arus kas 3 bulan, Tren Arus Kas 3/6 bulan, & Atur Anggaran
│   │   ├── DompetRekening/index.tsx # Ringkasan dompet, Empty State, Mutasi, Pindah Saldo, & Tambah
│   │   └── TargetTabungan/index.tsx # Ringkasan tabungan, kartu target, Setor, & Buat Target Baru
│   └── __tests__/
│       └── appFlows.integration.test.tsx # 3 integration test alur 7 halaman SPA
├── .env.example                    # Template variabel lingkungan VITE_FIREBASE_*
├── .gitignore                      # Memblokir .env*, file konfigurasi/rules Firebase privat, & artefak lokal
├── tailwind.config.js              # Definisi token tema Crisp Emerald
├── vercel.json                     # SPA rewrite ke /index.html & security headers
└── vite.config.ts                  # Konfigurasi build Vite & manualChunks
```

---

## 5. Pengujian, Performa & Deployment

### Strategi Pengujian (`npm test`)
- **`src/utils/__tests__/financeLogic.test.ts` (10 test):** Memverifikasi format Rupiah & tanda `+/-`, parsing input nominal, ambang batas status anggaran (`Aman`, `Mendekati batas` ≥ 85%, `Melewati batas` ≥ 100%, `Tanpa batas`), kalkulasi selisih arus kas, validasi transfer, `monthKey` lokal, dan pengelompokan tanggal.
- **`src/__tests__/appFlows.integration.test.tsx` (3 test):** Menguji tampilan awal *Masuk & Daftar* + alur *Lupa Kata Sandi*, kondisi *Dompet Kosong* (`0 Dompet`, tombol *Pindah saldo* nonaktif), serta alur penuh 7 halaman SPA di `/` tanpa mengubah URL path.

### Optimasi Performa
1. **Code Splitting:** 5 halaman sekunder dimuat secara *lazy* (`React.lazy`), library `write-excel-file/browser` hanya diunduh saat pengguna memilih **Ekspor Excel**, dan `vite.config.ts` memisahkan *chunk* `vendor` (`react`, `react-dom`) serta `firebase`.
2. **Query Terindeks & Pagination:** `RiwayatTransaksi` memuat **10 transaksi per halaman** (`limit(11)` untuk deteksi `hasMore`) dengan *cursor* `startAfter`, sementara `Beranda` hanya mengambil 12 transaksi terbaru.
3. **Validasi Client-Side:** Mencegah permintaan jaringan untuk nominal `≤ 0`, pindah saldo ke dompet yang sama, saldo sumber tidak mencukupi, atau form daftar sebelum menyetujui *Terms of Service & Privacy Policy*.

### Deployment & Privasi Repositori (GitHub + Vercel)
1. **Keamanan Repositori Publik:** `.gitignore` memblokir `.env`, `.env.*` (kecuali `.env.example`), serta file konfigurasi Firebase privat (`.firebase/`, `.firebaserc`, `firebase.json`, `firestore.rules`, `firestore.indexes.json`) agar kredensial dan aturan proyek pribadi tidak ikut terpublikasi ke GitHub.
2. **Publikasi via Vercel:** Konfigurasi `vercel.json` menyediakan *rewrite* semua rute ke `/index.html` serta header keamanan (`X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY`). Variabel `VITE_FIREBASE_*` diisi langsung di *Environment Variables* Vercel.
3. **Authorized Domains:** Daftarkan domain produksi di **Firebase Console → Authentication → Settings → Authorized domains** agar *Google Sign-In* dan email *Reset Kata Sandi* berjalan normal.
