# System Architecture - Dompetin

> **Arsitektur Inti:** **Aplikasi Web Pengelolaan Keuangan Pribadi (v1.4.0)** (*Client-Side Single Page Application* di root `/`) berbasis **React 19 + TypeScript + Vite + Tailwind CSS** yang terhubung langsung ke **Firebase Authentication** dan **Cloud Firestore** dengan sinkronisasi *real-time* (`onSnapshot`), rekonsiliasi anggaran *real-time* + *auto-heal*, operasi saldo atomik (`runTransaction`), dukungan *offline-first* (`persistentLocalCache`), dukungan Mode Gelap *Midnight Slate & Mint*, filter rentang tanggal lintas bulan, sistem lencana Developer & tema avatar musiman lokal (`WIB`/`WITA`/`WIT`) dengan foto profil Google HD, serta ekspor laporan **PDF** dan **Excel (`.xlsx`)** di sisi klien.

---

## 1. Tech Stack & Dependensi Utama

| Lapisan | Teknologi & Versi | Peran |
| :--- | :--- | :--- |
| **Bahasa Utama** | **TypeScript (`^5.7.3`)**, **HTML5**, **CSS3** | Logika aplikasi yang *type-safe*, struktur antarmuka semantik, dan tata letak responsif |
| **Framework & Build** | **React (`^19.0.0`)** + **Vite (`^6.2.0`)** | Komponen UI modular, *lazy loading* halaman, dan kompilasi target `es2022` dengan *manual chunking* (`vendor`, `firebase`) |
| **Styling & Ikon** | **Tailwind CSS (`^3.4.17`)** + **Material Symbols SVG** | Sistem token tema *Crisp Emerald*, *custom scrollbar*, font teks lokal (`woff2`), dan ikonografi SVG inline dari `@material-symbols/svg-400` (`smartphone` untuk E-Wallet) |
| **Autentikasi** | **Firebase Authentication (`firebase ^11.4.0`)** | Login Email/Sandi (dengan opsi *Remember Session*), *Lupa Kata Sandi*, dan *Google OAuth 2.0 Sign-In* |
| **Database & Sync** | **Cloud Firestore** + **IndexedDB Persistent Cache** | Penyimpanan dokumen *real-time* (`onSnapshot`), konsistensi atomik (`runTransaction`), rekonsiliasi *auto-heal* anggaran, dan cache multi-tab (`persistentMultipleTabManager`) |
| **Ekspor Laporan** | **`write-excel-file` (`^4.1.21`)** + **CSS `@media print`** | Ekspor workbook Excel `.xlsx` 3 sheet berformula & ikon monogram `D`, serta cetak PDF A4 terstruktur |
| **Pengujian** | **Vitest (`^3.0.7`)**, **Testing Library React (`^16.3.3`)**, **jsdom (`^31.0.1`)** | Pengujian unit logika finansial dan pengujian integrasi alur 7 halaman SPA |
| **Hosting & CI/CD** | **GitHub** + **Vercel** (`https://dompetinn.vercel.app/`) | Repositori publik aman (`.gitignore` memblokir `.env*` & file konfigurasi privat Firebase) dengan SPA rewrite dan header keamanan (`vercel.json`) |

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
│  • AuthContext       - Auth Guard (onAuthStateChanged) & session control │
│  • FinanceContext    - Real-time wallets, tx, reconciled budgets, goals  │
│  • NavigationContext - Single-URL SPA + activeBottomNavPage + pageParams │
│  • Budget Reconciler - Hitung ulang real-time dari transactions + heal   │
│  • Schema Validators - Normalisasi & sanitasi dokumen Firestore          │
│  • Local Cache       - persistentLocalCache + persistentMultipleTabMgr   │
└───────────────────┬────────────────────────────────────┬─────────────────┘
                    │                                    │
                    ▼                                    ▼
┌────────────────────────────────────┐ ┌───────────────────────────────────┐
│      Firebase Authentication       │ │          Cloud Firestore          │
│  • Email & Password                │ │  • users/{uid} (+ role, birthDate)│
│  • Local vs Session Persistence    │ │  • users/{uid}/wallets            │
│  • Google OAuth 2.0 Sign-In        │ │  • users/{uid}/transactions       │
│  • Password Reset Email Flow       │ │  • users/{uid}/budgets/{YYYY-MM}  │
└────────────────────────────────────┘ │  • users/{uid}/savingGoals        │
                                       │  • appConfig/seasonalHolidays     │
                                       └───────────────────────────────────┘
```

---

## 3. Tanggung Jawab Tiap Lapisan (*Layers*)

### A. Presentation Layer & Adaptive Shell (`AppShell.tsx`)
- **Single-URL SPA di Root `/`:** Seluruh perpindahan halaman dikelola di memori oleh `NavigationContext` tanpa mengubah path URL, termasuk `activeBottomNavPage` (mempertahankan status aktif tab navigasi bawah sebelumnya saat membuka *Target Tabungan*) dan `pageParams.walletId` (fokus otomatis dompet saat diklik dari Beranda). `App.tsx` otomatis menormalisasi path non-`/` ke `/` dan memuat 5 halaman sekunder melalui `React.lazy` + `Suspense`.
- **Adaptive Navigation:**
  - **Mobile & Tablet (`< 1024px`):** *Fixed Bottom Navigation Bar* 4 tab (**Beranda · Transaksi · Anggaran · Akun**) yang dilindungi dengan `touch-none overscroll-y-contain` serta *event listener* non-pasif (`wheel` & `touchmove`) agar menggulir di atas navigasi bawah tidak menggeser konten utama. *Dompet & Rekening* dan *Target Tabungan* diakses lewat kartu Beranda atau menu *Keuangan & Aset* di *Akun*.
  - **Desktop (`≥ 1024px`):** *Fixed Left Sidebar* (`240px`, `w-60`) dengan 5 menu utama (*Beranda*, *Transaksi*, *Anggaran*, *Dompet*, *Target Tabungan*), blok profil pengguna dengan avatar mini yang tersinkronisasi otomatis (`UserAvatar` ukuran `sm`) untuk membuka halaman **Akun & Pengaturan**, *independent scroll* tanpa scrollbar terlihat (`.scrollbar-none`, `overscroll-y-contain`), dan blok logo **Dompetin** statis non-tautan.
  - **Layar Fokus:** Halaman *Catat Transaksi* dan *Masuk & Daftar* tampil tanpa navigasi utama agar bebas distraksi.
- **Responsive Fluid Width & Ultrawide Cap:** Konten utama (`<main id="konten-utama">`) melebar penuh mengikuti layar mobile, tablet, dan desktop hingga batas nyaman `max-w-[1440px]` (`mx-auto`) untuk monitor *ultrawide*.
- **Active Tab Smooth Scroll, Title & Scrollbar:** Mengklik item navigasi yang sedang aktif di sidebar kiri maupun navigasi bawah menggulirkan kontainer konten kembali ke atas secara mulus (`behavior: 'smooth'`, otomatis `'auto'` saat `prefers-reduced-motion` aktif). Judul tab browser memakai pemisah `-`, dan *custom scrollbar* Crisp Emerald (`thin`, dengan `prefers-contrast: more`) aktif di seluruh area gulir.

### B. State, Context, Budget Reconciliation & Real-Time Sync Layer
- **`AuthContext` (`src/context/AuthContext.tsx`):** Memantau `onAuthStateChanged` dan langganan profil *real-time* (`subscribeUserProfileDoc`), menjalankan `ensureUserInitialized` untuk membuat profil/anggaran/dompet awal pengguna baru, mengelola pembaruan nama & `birthDate` (online & antrean offline), mengelola persistensi sesi (`browserLocalPersistence` vs `browserSessionPersistence`), serta membaca `providerData` untuk membedakan akun **Email & Sandi** vs **Google Sign-In**.
- **`FinanceContext` (`src/context/FinanceContext.tsx`):** Mengelola langganan *real-time* (`onSnapshot`) untuk `wallets`, transaksi bulan aktif (`currentMonthTransactions`), `recentTransactions`, `currentBudget`, `previousBudget`, dan `savingGoals`, serta memantau status `navigator.onLine` untuk orkestrasi sinkronisasi latar belakang dan *toast*.
- **Real-Time Budget Reconciliation & Auto-Heal (`src/services/budgetService.ts`):** `reconcileBudgetWithTransactions` menghitung ulang `totalSpent`, `totalIncome`, dan `categories[cat].spent` secara *real-time* dari koleksi `transactions` pada **Beranda**, **Laporan & Anggaran** (6 bulan), dan **Riwayat Transaksi** (termasuk ekspor Excel). Apabila terjadi selisih data (mis. pasca perubahan langsung dari Firebase Console), `syncDriftedMonthlyBudgetIfNeeded` otomatis menyelaraskan dokumen `budgets/{YYYY-MM}` di Firestore.
- **Zero-Flicker Month Switching (`LaporanAnggaran`):** Berlangganan 6 bulan terakhir sekaligus ke dalam map `monthlyBudgets` sehingga perpindahan periode (`Des 2026`, `Nov 2026`, `Okt 2026`) berlangsung instan tanpa kedipan.
- **Offline Persistence & Background Sync Queue (`src/config/firebase.ts`):** Menggunakan Firestore v11 `initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) })` bersama antrean mutasi lokal di IndexedDB. Saat perangkat *offline*, pencatatan transaksi, penambahan dompet, dan pembaruan lainnya disimpan ke penyimpanan lokal secara senyap di latar belakang (tanpa indikator antrean menunggu di UI), lalu otomatis dikirim ke Firebase dan dihapus dari antrean lokal setelah kembali *online*. Mendukung emulator lokal opsional melalui `VITE_USE_FIREBASE_EMULATOR=true`.

### C. Export Layer (PDF & Excel `.xlsx`)
- **Ekspor PDF (`src/components/PrintableRecapReport.tsx` + `src/index.css`):**
  - Dirender tersembunyi di layar (`hidden print:flex`) dan dicetak via `window.print()` dengan `document.title` diset ke `Dompetin Rekap <Bulan Tahun>`.
  - `@media print` mengatur `@page { size: A4 portrait; margin: 0; }` dengan `min-h-[296mm]` agar *footer* (`Dompetin - Pengelolaan Keuangan Pribadi` | `Halaman 1 dari 1`) menempel di tepi bawah 1 halaman penuh A4, lengkap dengan zona waktu Indonesia dinamis (`WIB`/`WITA`/`WIT`), 3 kartu ringkasan, arus per dompet, dan tabel 6 kolom bergaris pemisah vertikal.
- **Ekspor Excel (`src/utils/exportRecap.ts`):**
  - Memuat `write-excel-file/browser` secara dinamis (*code-split*) dan merender `/favicon.svg` ke PNG `128×128` via `<canvas>` untuk disematkan pada kop sheet utama.
  - Menghasilkan **`Dompetin Rekap <Bulan Tahun>.xlsx`** berisi **3 sheet** tanpa baris terkunci: `Transaksi` (kop 2 baris berikon, AutoFilter, nominal bertanda, formula `=SUMIF(...)`), `Ringkasan Kategori` (`=C-D`, `=D/C`), dan `Saldo Dompet` (`=SUM(...)`), disertai sanitasi OWASP *Spreadsheet Formula Injection* (`sanitizeSpreadsheetText`).

### D. Security & Data Integrity Layer
- **Firestore Security Rules (`firestore.rules`):** Isolasi ketat berbasis `request.auth.uid == userId`, validasi skema field wajib & `hasOnly`, rentang integer Rupiah (`-10^12..10^12` atau `1..10^12`), imutabilitas `uid`/`createdAt`, larangan penghapusan dokumen profil, serta aturan *default deny* untuk seluruh path lain.
- **Atomic Consistency (`runTransaction`):** Seluruh mutasi keuangan (*catat/edit/hapus transaksi*, *pindah saldo*, *setor tabungan*, *simpan batas anggaran*, *auto-heal budget*, *inisialisasi pengguna*) dijalankan melalui `runTransaction` agar saldo dan anggaran tidak pernah selisih.
- **Client Schema Normalization & Auto-Backfill (`src/services/schemaValidators.ts` & `src/services/schemaBackfill.ts`):** Memvalidasi dan menormalkan seluruh dokumen mentah Firestore sebelum masuk ke state React, sekaligus melakukan *auto-backfill schema* (per snapshot maupun sapuan satu kali per sesi `runUserCollectionsSchemaSweep`) pada `users/{uid}`, `wallets`, `transactions`, `budgets`, dan `savingGoals` agar dokumen akun lama otomatis memiliki field baru tanpa menimpa data eksisting.

---

## 4. Struktur Direktori Proyek

```text
dompetin/
├── public/
│   ├── favicon.ico                 # Multi-size icon (16x16, 32x32, 48x48)
│   ├── favicon.svg                 # Logo resmi Dompetin monogram D (UI, PDF, & Excel)
│   ├── apple-touch-icon.png        # Ikon layar utama iOS (180x180)
│   ├── icon-192.png / icon-512.png # Ikon PWA manifest.webmanifest
│   ├── og-image.png                # Preview tautan media sosial (1200x630)
│   └── fonts/                      # Font teks lokal (Plus Jakarta Sans, Instrument Sans, Spline Sans Mono)
├── docs/                           # Dokumentasi produk, UX, desain, database, & arsitektur
├── api/                            # Vercel Serverless endpoint (/api/seasonal-holidays sinkronisasi SKB & Sidang Isbat)
├── releases/                       # Catatan rilis versi (v1.0.0.md – v1.4.0.md)
├── src/
│   ├── App.tsx                     # Root AuthGate, lazy-loading 5 halaman, & normalisasi path `/`
│   ├── main.tsx                    # Entry point React 19
│   ├── index.css                   # Token CSS variables, custom scrollbar, modal @container, & @media print
│   ├── assets/ilustrasi-dompetin.webp
│   ├── config/firebase.ts          # Inisialisasi Firebase Auth, Firestore Persistent Cache, & Emulator
│   ├── types/finance.ts            # Tipe domain & konstanta (WALLET_TYPE_ICONS.ewallet = 'smartphone')
│   ├── context/                    # AuthContext, FinanceContext, NavigationContext
│   ├── hooks/                      # useActiveAvatarTheme (sinkronisasi tema lokal & timer tengah malam)
│   ├── services/                   # authService, userProfileInit, schemaBackfill, walletService, transactionService, budgetService, goalService, seasonalHolidayService, offlineQueue, schemaValidators
│   ├── utils/                      # formatCurrency, dateGrouping, exportRecap, seasonalTheme, & tests
│   ├── components/                 # AppShell, DompetinLogo, Icon, materialSymbolIcons, UserAvatar, ModalDialog, TransactionRow, GoalDepositModal, PrintableRecapReport, DataStateViews
│   ├── pages/                      # MasukDaftar, Beranda, CatatTransaksi, RiwayatTransaksi, LaporanAnggaran, DompetRekening, TargetTabungan, Akun
│   └── __tests__/appFlows.integration.test.tsx
├── .gitignore                      # Memblokir .env*, .vscode/, file konfigurasi/rules Firebase privat, & artefak lokal
├── tailwind.config.js              # Definisi token tema Crisp Emerald
├── vercel.json                     # SPA rewrite ke /index.html & security headers
└── vite.config.ts                  # Konfigurasi build Vite & manualChunks
```

---

## 5. Pengujian, Performa & Deployment

### Strategi Pengujian (`npm test` — 8 File, 48 Test)
- **`src/utils/__tests__/financeLogic.test.ts`:** Memverifikasi format Rupiah & tanda `+/-`, parsing input nominal, ambang batas status anggaran (`Aman`, `Mendekati batas` ≥ 85%, `Melewati batas` ≥ 100%, `Tanpa batas`), kalkulasi selisih arus kas, validasi transfer, `monthKey` lokal, dan pengelompokan tanggal.
- **`src/utils/__tests__/seasonalTheme.test.ts`:** Memverifikasi prioritas resolusi 6 lencana/tema avatar, tahun dinamis Tahun Baru (`2027`, `2028`, ...), tanggal Idulfitri SKB 3 Menteri + fallback Hijriah `islamic-umalqura`, serta timer pergantian tengah malam lokal.
- **`src/services/__tests__/seasonalHolidayService.test.ts`:** Memverifikasi ekstraksi tanggal Idulfitri dari Google Calendar ICS (resmi vs `(belum pasti)`) & JSON SKB 3 Menteri, jendela 3 hari lintas bulan kabisat, serta cache `localStorage` 6 jam.
- **`src/services/__tests__/schemaBackfill.test.ts` & `userProfileInit.test.ts`:** Memverifikasi *auto-backfill schema* lintas koleksi (`users/{uid}`, `wallets`, `transactions`, `budgets`, `savingGoals`), proteksi nilai eksisting (`role: 'developer'`, `birthDate`, `targetWalletId` pada `transfer`), fallback batch, serta sapuan sekali per sesi (`runUserCollectionsSchemaSweep`).
- **`src/services/__tests__/offlineQueue.test.ts` & `src/components/__tests__/Icon.test.tsx`:** Memverifikasi antrean mutasi IndexedDB (termasuk pembaruan profil & `birthDate` saat offline) dan aksesibilitas ikon SVG.
- **`src/__tests__/appFlows.integration.test.tsx`:** Menguji tampilan awal *Masuk & Daftar* + alur *Lupa Kata Sandi*, kondisi *Dompet Kosong* (`0 Dompet`, tombol *Pindah saldo* nonaktif), serta alur penuh 8 halaman SPA (termasuk *Akun*) di `/` tanpa mengubah URL path.

### Optimasi Performa & Deployment
1. **Code Splitting:** 5 halaman sekunder dimuat secara *lazy* (`React.lazy`), library `write-excel-file/browser` hanya diunduh saat memilih **Ekspor Excel**, dan `vite.config.ts` memisahkan *chunk* `vendor` (`react`, `react-dom`) serta `firebase`.
2. **Query Terindeks & Pagination:** `RiwayatTransaksi` memuat **10 transaksi per halaman** (`limit(11)` untuk deteksi `hasMore`) dengan *cursor* `startAfter`.
3. **Publikasi & Serverless API via Vercel:** Konfigurasi `vercel.json` mengecualikan `/api/*` agar endpoint `api/seasonal-holidays.js` berjalan normal di Vercel Functions (dengan cache CDN `s-maxage=21600`), sementara rute aplikasi di-*rewrite* ke `/index.html` dengan header keamanan ketat (`X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY`). Variabel `VITE_FIREBASE_*` diisi langsung di *Environment Variables* Vercel.

---

## 6. Sistem Tema Avatar & Lencana (v1.3.0 — Halaman Akun & Sidebar Desktop)

Untuk menjaga tampilan tetap bersih di luar momen khusus sekaligus memberi penghargaan visual pada acara tertentu, resolusi hiasan avatar di halaman **Akun** (`UserAvatar` & `AvatarThemeBadge`) dan avatar mini di *sidebar* desktop (`AppShell`) dijalankan melalui `resolveAvatarTheme` (`src/utils/seasonalTheme.ts`) dan `useActiveAvatarTheme` (`src/hooks/useActiveAvatarTheme.ts`) dengan **urutan prioritas** berikut:

| Prioritas | Tema / Lencana | Cakupan & Rentang Aktif (Berbasis Data SKB 3 Menteri) | Ornamen & Label |
| :---: | :--- | :--- | :--- |
| **1** | **Happy Birthday** | Per pengguna, **1 hari (24 jam)** saat tanggal lokal cocok dengan `birthDate` (`MM-DD`) | Topi pesta satin 3D + bingkai medali emas & permata *rose-gold* + label `Happy Birthday` |
| **2** | **Idulfitri** | Global, **3 hari** (**20–22 Maret 2026**, **9–11 Maret 2027** sesuai SKB 3 Menteri; **2028+** via `appConfig` / **1–3 Syawal**) | Ketupat anyam emerald-emas 3D + bulan sabit hilal halus + label `Idulfitri` |
| **3** | **Hari Natal** | Global, **2 hari** (**24–25 Desember**: Cuti Bersama Natal & Hari Raya Natal SKB 3 Menteri) | Topi Santa beludru 3D + bingkai medali tipis dengan permata rubi + label `Edisi Natal` |
| **4** | **Tahun Baru** | Global, **2 hari** (**31 Desember – 1 Januari**: Malam Tahun Baru & Tahun Baru Masehi SKB 3 Menteri) | Plakat lengkung biru malam berbingkai emas dengan **tahun dinamis** (`2027`, `2028`, `2029`, dst.) + label `Tahun Baru` |
| **5** | **17 Agustus** | Global, **3 hari** (**16–18 Agustus**: Malam Tirakatan, Proklamasi 17 Agu SKB 3 Menteri, & H+1) | Pita satin Merah-Putih 3D dengan pin bintang emas & permata rubi + label `17 Agustus` |
| **Default** | **Developer / Standar** | Aktif di luar rentang tanggal di atas (`role === "developer"` vs pengguna biasa) | Akun `Developer` menampilkan mahkota **Klasik 3D + bingkai medali** & label `Developer`; pengguna biasa tampil dengan avatar lingkaran standar yang bersih |

- **Akurasi Kalender & Tahun Dinamis:** Tema **Tahun Baru** menampilkan `currentYear + 1` pada **31 Desember** dan `currentYear` pada **1 Januari** (`2027`, `2028`, `2029`, dan seterusnya tanpa pembaruan aset). Untuk **Idulfitri**, `src/utils/seasonalTheme.ts` bersama `/api/seasonal-holidays` memakai urutan 4 lapis agar otomatis mengikuti hasil Sidang Isbat & SKB 3 Menteri tanpa edit kode maupun setting tahunan: (1) *override* manual opsional di `appConfig/seasonalHolidays` bila dibuat, (2) sinkronisasi otomatis same-origin `/api/seasonal-holidays` (Google Calendar resmi Hari Libur Indonesia ICS + API SKB 3 Menteri `tanggalmerah.upset.dev` dengan cache `localStorage` & CDN 6 jam), (3) tabel bawaan SKB 3 Menteri (**20–22 Maret 2026**, **9–11 Maret 2027**) bila offline sebelum sinkronisasi, dan (4) *fallback* otomatis **1–3 Syawal** via `Intl.DateTimeFormat(..., { calendar: 'islamic-umalqura' })`.
- **Dukungan Zona Waktu Lokal (WIB / WITA / WIT) & Kebersihan Harian:** Seluruh pencocokan tanggal memakai waktu lokal perangkat (`WIB` UTC+7, `WITA` UTC+8, `WIT` UTC+9) disertai *timer* pergantian hari menuju `00:00` lokal (`getMsUntilNextLocalMidnight`) sehingga tema otomatis aktif dan nonaktif tepat di tengah malam wilayah masing-masing pengguna tanpa perlu *refresh*.
