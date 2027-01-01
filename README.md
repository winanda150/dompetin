<div align="center">

<img src="public/favicon.svg" alt="Logo Dompetin" width="76" height="76" />

# 💰 Dompetin - Pengelolaan Keuangan Pribadi

### _Aplikasi Web Pengelolaan Keuangan Pribadi Real-Time Berbahasa Indonesia_

<p align="center">
  <strong>Catat transaksi harian di bawah 5 detik, satukan saldo lintas rekening bank, e-wallet, dan uang tunai, kendalikan batas anggaran bulanan, pantau target tabungan, serta ekspor rekap PDF &amp; Excel (.xlsx).</strong>
</p>

<p align="center">
  <a href="https://react.dev/"><img src="https://img.shields.io/badge/React-19-20232A?style=for-the-badge&logo=react&logoColor=61DAFB" alt="React 19" /></a>
  <a href="https://www.typescriptlang.org/"><img src="https://img.shields.io/badge/TypeScript-5.7-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript 5.7" /></a>
  <a href="https://vite.dev/"><img src="https://img.shields.io/badge/Vite-6-646CFF?style=for-the-badge&logo=vite&logoColor=white" alt="Vite 6" /></a>
  <a href="https://tailwindcss.com/"><img src="https://img.shields.io/badge/Tailwind_CSS-3.4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white" alt="Tailwind CSS 3.4" /></a>
  <a href="https://firebase.google.com/"><img src="https://img.shields.io/badge/Firebase-11_Firestore-FFCA28?style=for-the-badge&logo=firebase&logoColor=black" alt="Firebase 11 Firestore" /></a>
  <a href="https://vitest.dev/"><img src="https://img.shields.io/badge/Vitest-3-6E9F18?style=for-the-badge&logo=vitest&logoColor=white" alt="Vitest 3" /></a>
  <img src="https://img.shields.io/badge/App-Personal_Showcase-005F49?style=for-the-badge" alt="Personal App Showcase" />
</p>

</div>

---

## 📖 Tentang Proyek

**Dompetin** adalah aplikasi web bertipe _Single Page Application (SPA)_ untuk pengelolaan keuangan pribadi yang mengusung tema **Crisp Emerald**. Platform ini dirancang agar pencatatan keuangan harian terasa cepat, tenang, dan mudah dibaca tanpa kerumitan _spreadsheet_ akuntansi.

Seluruh data pengguna tersinkronisasi secara _real-time_ lintas **Mobile, Tablet, dan Desktop** melalui **Google Cloud Firestore**, lengkap dengan _offline persistence_ multi-tab (`persistentLocalCache` & `persistentMultipleTabManager`) sehingga pencatatan tetap lancar meskipun koneksi internet sedang terputus.

---

## ✨ Fitur Utama

<table>
  <tr>
    <td width="50%">
      <h3>🔐 1. Autentikasi &amp; Sesi Aman</h3>
      <ul>
        <li><strong>Email/Kata Sandi &amp; Google Sign-In:</strong> Mendukung masuk cepat via Google maupun pendaftaran akun email dengan validasi input ketat serta kolom opsional <strong>Tanggal Lahir</strong>.</li>
        <li><strong>Ingat Sesi Saya (Default Aktif):</strong> Peralihan otomatis antara <code>browserLocalPersistence</code> dan <code>browserSessionPersistence</code>.</li>
        <li><strong>Lupa Kata Sandi Terpadu:</strong> Alur reset sandi dalam satu kartu bersama persetujuan <em>Syarat &amp; Ketentuan</em> serta <em>Kebijakan Privasi</em> lewat modal legal interaktif.</li>
      </ul>
    </td>
    <td width="50%">
      <h3>🏠 2. Beranda &amp; Ringkasan Saldo</h3>
      <ul>
        <li><strong>Total Saldo Bersih &amp; Mode Privasi:</strong> Ikon mata untuk menyembunyikan seluruh nominal saldo, pemasukan, pengeluaran, dompet, anggaran, target, serta transaksi terbaru di Beranda.</li>
        <li><strong>Sapaan Kontekstual:</strong> Sapaan waktu real-time dengan nama lengkap pengguna dan ringkasan Pemasukan &amp; Pengeluaran bulanan.</li>
        <li><strong>Widget Terintegrasi &amp; Fokus Dompet:</strong> Daftar 4 dompet teratas (klik kartu langsung menyorot dompet tersebut di <em>Dompet &amp; Rekening</em>), filter cepat Transaksi Terbaru, status Batas Belanja, dan Target Tabungan prioritas beserta setoran cepat.</li>
      </ul>
    </td>
  </tr>
  <tr>
    <td width="50%">
      <h3>⚡ 3. Catat Transaksi Cepat (&lt; 5 Detik)</h3>
      <ul>
        <li><strong>Layar Fokus Tanpa Distraksi:</strong> Pengalih <strong>Pengeluaran / Pemasukan</strong> dengan kategori dinamis dan pemilihan dompet satu ketuk.</li>
        <li><strong>Quick Amount Chips:</strong> Tombol nominal cepat (<code>+10rb</code> hingga <code>+100rb</code>) dan pilihan tanggal ringkas (<em>Hari ini</em> / <em>Kemarin</em>).</li>
        <li><strong>Kartu Ringkasan Transaksi:</strong> Pratinjau dampak saldo dompet secara langsung sebelum transaksi disimpan ke database.</li>
      </ul>
    </td>
    <td width="50%">
      <h3>🧾 4. Riwayat Transaksi &amp; Ekspor Rekap</h3>
      <ul>
        <li><strong>Pencarian &amp; Filter Instan:</strong> Filter jenis transaksi dan dompet dengan pengelompokan tanggal otomatis serta paginasi 10 item per muat.</li>
        <li><strong>Ekspor PDF A4 Siap Cetak:</strong> Menghasilkan berkas <code>Dompetin Rekap &lt;Bulan Tahun&gt;.pdf</code> lengkap dengan logo, tabel bersih, dan footer resmi.</li>
        <li><strong>Ekspor Excel (.xlsx) 3 Sheet:</strong> Dihasilkan via <code>write-excel-file</code> dengan AutoFilter, ikon Dompetin, serta formula aktif <code>SUMIF</code> dan <code>SUM</code>.</li>
      </ul>
    </td>
  </tr>
  <tr>
    <td width="50%">
      <h3>📊 5. Laporan &amp; Batas Anggaran</h3>
      <ul>
        <li><strong>Tren Arus Kas 3 &amp; 6 Bulan:</strong> Grafik perbandingan bulanan bebas kedipan (<em>zero-flicker</em>) dengan rekonsiliasi <em>real-time</em> dari transaksi, <em>auto-heal</em> dokumen <code>budgets</code>, dan <em>empty state</em> bagi pengguna baru.</li>
        <li><strong>Pemantauan 6 Kategori Anggaran:</strong> Indikator status otomatis (<code>Aman</code>, <code>Mendekati batas</code> &ge; 85%, <code>Melewati batas</code> &ge; 100%).</li>
        <li><strong>Modal Atur Batas Anggaran:</strong> Penyesuaian batas belanja bulanan per kategori secara fleksibel dan real-time.</li>
      </ul>
    </td>
    <td width="50%">
      <h3>💳 6. Dompet, Rekening &amp; Pindah Saldo</h3>
      <ul>
        <li><strong>Klasifikasi Rekening &amp; E-Wallet:</strong> Subtotal terpisah antara <strong>Rekening Bank</strong> dan <strong>E-Wallet &amp; Tunai</strong> lengkap dengan persentase porsi saldo.</li>
        <li><strong>Transfer Internal Atomik:</strong> Fitur <strong>Pindah saldo</strong> antardompet menggunakan <code>runTransaction</code> tanpa mencemari laporan arus kas bulanan.</li>
        <li><strong>Lihat Mutasi Cepat:</strong> Modal riwayat 15 mutasi terakhir per dompet serta tampilan khusus saat kondisi kosong (<code>0 Dompet • Rp 0</code>).</li>
      </ul>
    </td>
  </tr>
  <tr>
    <td width="50%">
      <h3>🎯 7. Target Tabungan &amp; Setoran</h3>
      <ul>
        <li><strong>Ringkasan Progres Tabungan:</strong> Memantau akumulasi dana terkumpul, persentase progres, serta target nominal tiap tujuan finansial.</li>
        <li><strong>Modal Tambah Tabungan Atomik:</strong> Setoran langsung memotong saldo dompet sumber dan menambah progres tabungan dalam satu transaksi atomik.</li>
        <li><strong>Manajemen Tujuan Baru:</strong> Modal <strong>Buat target baru</strong> untuk dana darurat, barang impian, atau tabungan berjangka.</li>
      </ul>
    </td>
    <td width="50%">
      <h3>📱 8. Akun, Pengaturan &amp; Sinkronisasi Offline</h3>
      <ul>
        <li><strong>Halaman Akun, Pengaturan &amp; Profil (v1.4.0):</strong> Mode Gelap <em>Midnight Slate &amp; Mint</em> (Ikuti Sistem · Terang · Gelap), foto profil Google HD + pratinjau interaktif, edit nama &amp; tanggal lahir, reset kata sandi 2 langkah, konfirmasi keluar akun, dan kartu info legal lengkap.</li>
        <li><strong>Lencana Developer &amp; 5 Tema Avatar Musiman 3D:</strong> Ornamen medali eksklusif otomatis (<em>Happy Birthday</em>, <em>Idulfitri</em>, <em>Hari Natal</em>, <em>Tahun Baru</em> dinamis, <em>17 Agustus</em>, serta mahkota <em>Developer</em>) yang tersinkron ke <em>sidebar</em> desktop mengikuti zona waktu lokal WIB/WITA/WIT serta sinkronisasi jadwal Sidang Isbat/SKB otomatis via <code>/api/seasonal-holidays</code>.</li>
        <li><strong>Navigasi Cerdas 4 Tab (<code>Beranda · Transaksi · Anggaran · Akun</code>), Auto-Backfill Schema &amp; Mode Offline:</strong> Tetap dapat diakses penuh saat offline (antrean IndexedDB otomatis sinkron saat online), serta otomatis melengkapi field skema terbaru pada seluruh dokumen lama (<code>users</code>, <code>wallets</code>, <code>transactions</code>, <code>budgets</code>, <code>savingGoals</code>) saat sesi dibuka.</li>
      </ul>
    </td>
  </tr>
</table>

---

## 🏗️ Arsitektur & Alur Sistem

Dompetin dibangun sebagai arsitektur SPA terpusat yang menghubungkan lapisan presentasi **React 19**, konteks state _real-time_, validator skema, layanan transaksi atomik **Cloud Firestore**, serta mesin ekspor dokumen di sisi klien:

```mermaid
flowchart TD
    User([👤 Pengguna / Browser]) --> AuthGate["AuthGate (App.tsx)"]
    AuthGate -->|"Belum Login"| AuthPage["MasukDaftar Page<br/>(Email, Google, Reset Sandi)"]
    AuthGate -->|"Terautentikasi"| AppShell["AppShell Layout<br/>(Sidebar Desktop / BottomNav Mobile)"]

    subgraph Pages["Halaman Utama SPA"]
        P1["Beranda"]
        P2["CatatTransaksi"]
        P3["RiwayatTransaksi"]
        P4["LaporanAnggaran"]
        P5["DompetRekening"]
        P6["TargetTabungan"]
        P7["Akun"]
    end

    AppShell --> P1
    AppShell --> P2
    AppShell --> P3
    AppShell --> P4
    AppShell --> P5
    AppShell --> P6
    AppShell --> P7

    subgraph DataLayer["State, Validasi & Services"]
        FinanceCtx["FinanceContext<br/>(Realtime Listeners + Cache)"] --> Validators["schemaValidators.ts"]
        Validators --> Services["wallet / transaction / budget / goal Services"]
        Services -->|"runTransaction & CRUD"| Firestore[("Cloud Firestore<br/>users/{uid}")]
    end

    AppShell <--> FinanceCtx
    P3 -->|"PDF A4 & .xlsx"| ExportEngine["PrintableRecapReport & exportRecap.ts"]
```

---

## 🎨 Desain Sistem & Identitas Visual

Antarmuka Dompetin dirancang mengikuti sistem desain **Crisp Emerald** yang menonjolkan ketenangan visual, keterbacaan angka finansial, dan kontras aksesibel di seluruh ukuran layar:

### 🌈 Palet Warna (Color Palette)

| Token Warna                 |       Nilai HEX       | Peran Antarmuka                                                                                    |
| :-------------------------- | :-------------------: | :------------------------------------------------------------------------------------------------- |
| **Crisp Emerald (Primary)** |       `#005F49`       | Tombol aksi utama (CTA), kartu Total Saldo Bersih, badge aktif, dan aksen merek Dompetin.          |
| **Emerald Container**       |       `#0D7A5F`       | Gradien permukaan kartu utama, tombol sekunder aktif, dan sorotan elemen fokus.                    |
| **Success Emerald**         |       `#006C53`       | Indikator pemasukan (`+Rp`), progres aman anggaran, dan status berhasil.                           |
| **Warm Amber (Secondary)**  |       `#FE932C`       | Aksen peringatan ambang batas anggaran (`Mendekati batas` &ge; 85%) dan elemen penyeimbang.        |
| **Error Crimson**           |       `#BA1A1A`       | Indikator pengeluaran (`-Rp`), status melewati batas anggaran (&ge; 100%), dan aksi hapus.         |
| **Mint Surface**            |       `#F6FAF6`       | Latar kanvas utama aplikasi agar ringan di mata saat memantau data finansial.                      |
| **Pure White & Ink Slate**  | `#FFFFFF` / `#181D1A` | Permukaan kartu konten bersih (`surface-container-lowest`) dan teks kontras tinggi (`on-surface`). |

### 🔤 Tipografi

- **Display (`font-display`):** `Plus Jakarta Sans` - Judul halaman, sapaan, dan angka saldo utama (`tabular-nums`).
- **Body & UI (`font-sans`):** `Instrument Sans` - Teks paragraf, label formulir, dan deskripsi komponen.
- **Monospace (`font-mono`):** `Spline Sans Mono` - Nominal rupiah, kode tabel, dan metadata waktu agar sejajar presisi.

---

## 🛠️ Teknologi & Ekosistem

| Kategori               | Teknologi                                                                         | Deskripsi & Peran                                                                            |
| :--------------------- | :-------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------- |
| **Frontend Library**   | [React 19](https://react.dev/)                                                    | Arsitektur komponen modern dengan _lazy loading_ per halaman SPA.                            |
| **Bahasa Pemrograman** | [TypeScript 5.7](https://www.typescriptlang.org/)                                 | _Type-safety_ ketat untuk entitas dompet, transaksi, anggaran, dan target tabungan.          |
| **Build Tool**         | [Vite 6](https://vite.dev/)                                                       | Bundler cepat dengan _manual chunking_ optimal untuk produksi.                               |
| **Styling Engine**     | [Tailwind CSS 3.4](https://tailwindcss.com/)                                      | Sistem token desain _Crisp Emerald_, utilitas responsif, dan aturan `@media print`.          |
| **Backend & Database** | [Firebase 11](https://firebase.google.com/)                                       | Firebase Authentication (_Email/Password_ & _Google_) serta Cloud Firestore _offline-first_. |
| **Ekspor Dokumen**     | [write-excel-file 4.1](https://www.npmjs.com/package/write-excel-file)            | Pembuatan file `.xlsx` 3 sheet di sisi klien lengkap dengan AutoFilter dan formula.          |
| **Automated Testing**  | [Vitest 3](https://vitest.dev/) & [Testing Library](https://testing-library.com/) | Pengujian unit logika finansial dan integrasi alur utama aplikasi dengan `jsdom`.            |
| **Hosting & Keamanan** | [Vercel](https://vercel.com/)                                                     | Penanganan _SPA rewrite_ ke `/index.html` serta HTTP security headers (`vercel.json`).       |

---

## 📂 Struktur Direktori Proyek

```text
dompetin/
│
├── 📁 .github/                            # Template Issues, Dependabot, & workflow CI GitHub Actions
├── 📁 api/                                # Endpoint serverless Vercel (/api/seasonal-holidays sinkronisasi SKB & Sidang Isbat)
├── 📁 public/
│   ├── 🎨 favicon.svg                     # Logo resmi Dompetin monogram D (UI, PDF, & Excel)
│   ├── 🖼️ favicon.ico / icon-*.png        # Ikon multi-size, apple-touch-icon, PWA, & og-image.png
│   └── 🔤 fonts/                          # Font teks lokal (Plus Jakarta Sans, Instrument Sans, Spline Sans Mono)
│
├── 📁 docs/                               # Dokumentasi lengkap produk, UX, desain, database, & arsitektur
│   ├── 📘 PRD.md                          # Product Requirements Document (Fitur F1–F8)
│   ├── 🔍 UX-RESEARCH.md                  # Persona, problem statement, & edge cases
│   ├── 🗺️ USER-FLOW.md                    # Peta navigasi SPA, alur transaksi, & alur ekspor
│   ├── 🎨 DESIGN.md                       # Ringkasan sistem desain & katalog komponen
│   ├── 🎛️ DESIGN-SYSTEM.md                # Token warna, tipografi, spasi, & aturan cetak
│   ├── 🗄️ DATABASE.md                     # Skema Firestore, runTransaction, indeks, & rules
│   └── 🏗️ ARCHITECTURE.md                 # Arsitektur sistem, export engine, & deployment
│
├── 📁 releases/                           # Catatan rilis resmi (v1.0.0.md – v1.4.0.md)
│
├── 📁 src/
│   ├── 📄 App.tsx                         # AuthGate, lazy-loading halaman, & router SPA `/`
│   ├── 🎨 index.css                       # Token CSS Crisp Emerald, custom scrollbar, modal @container, & @media print
│   ├── 🚀 main.tsx                        # Entry point React, mount root, & registrasi Service Worker
│   ├── ⚙️ config/firebase.ts              # Inisialisasi Firebase Auth, Firestore Cache, & Emulator
│   ├── 🧠 context/                        # AuthContext, FinanceContext, NavigationContext, ThemeContext
│   ├── 🧩 components/                     # AppShell, DompetinLogo, Icon, materialSymbolIcons, UserAvatar, PeriodPickerModal,
│   │                                      # LegalDocumentModal, ModalDialog, GoalDepositModal, TransactionRow, PrintableRecapReport
│   ├── 📄 pages/                          # Akun, Beranda, CatatTransaksi, DompetRekening,
│   │                                      # LaporanAnggaran, MasukDaftar, RiwayatTransaksi, TargetTabungan
│   ├── 🪝 hooks/                          # useActiveAvatarTheme (resolusi tema lokal, tengah malam, & jadwal libur)
│   ├── 🔌 services/                       # authService, userProfileInit, schemaBackfill, walletService, transactionService,
│   │                                      # budgetService, goalService, seasonalHolidayService, offlineQueue, schemaValidators
│   ├── 📐 types/                          # finance.ts (domain & konstanta kategori/dompet/role)
│   ├── 🛠️ utils/                          # formatCurrency, dateGrouping, exportRecap, seasonalTheme, & tests
│   └── 🧪 __tests__/                      # Integration tests alur 8 halaman SPA
│
├── 🤝 CODE_OF_CONDUCT.md                  # Standar etika interaksi komunitas di repositori
├── 🔒 .env* / .vscode/                    # (Lokal - diabaikan .gitignore) Variabel lingkungan & pengaturan editor
├── 🔥 firebase.json / firestore.rules     # (Lokal - diabaikan .gitignore) Konfigurasi & aturan Firestore
├── 📜 LICENSE.md                          # Pemberitahuan hak cipta resmi (All Rights Reserved)
├── 📦 package.json                        # Manifest dependensi & metadata ("private": true)
├── 🔐 SECURITY.md                         # Kebijakan pelaporan celah keamanan secara privat
├── 🎨 tailwind.config.js                  # Konfigurasi token tema Crisp Emerald
├── 🛡️ vercel.json                         # Konfigurasi SPA rewrite & HTTP security headers
├── ⚙️ vite.config.ts                      # Konfigurasi build Vite & pemisahan chunk
└── 📘 README.md                           # Dokumentasi utama proyek
```

---

## 🛡️ Keamanan, Privasi & Integritas Data

Repositori ini dirancang agar aman ditampilkan sebagai kode sumber publik sekaligus melindungi penuh instance pribadi pemilik aplikasi:

- **Isolasi Data Per Pengguna (`users/{uid}`):** Seluruh koleksi (`wallets`, `transactions`, `budgets`, `goals`) tersimpan terisolasi di bawah UID masing-masing akun dengan validasi kepemilikan, tipe integer Rupiah, batas panjang string, serta imutabilitas `uid` dan `createdAt`.
- **Konsistensi Transaksi Atomik:** Setiap pencatatan, pembaruan, penghapusan transaksi, transfer internal antardompet, dan setoran tabungan dieksekusi melalui **`runTransaction`** agar saldo dompet dan mutasi tetap sinkron.
- **Indeks Komposit Firestore:** Subkoleksi `transactions` memanfaatkan indeks komposit `(monthKey ASC, occurredAt DESC)` dan `(walletId ASC, occurredAt DESC)` untuk kueri riwayat dan rekap bulanan yang cepat.
- **Perlindungan `.gitignore`:** Seluruh berkas sensitif, konfigurasi editor, dan konfigurasi proyek Firebase pribadi (`.env`, `.env.*`, `.vscode/`, `.firebase/`, `.firebaserc`, `firebase.json`, `firestore.rules`, `firestore.indexes.json`, serta berkas sertifikat/kunci) diblokir sepenuhnya dari riwayat Git publik.
- **HTTP Security Headers:** Konfigurasi `vercel.json` menerapkan _SPA rewrite_ ke `/index.html` bersama header `X-Content-Type-Options`, `Referrer-Policy`, dan `X-Frame-Options`.

---

## 📚 Dokumentasi Proyek

| Dokumen                                                          | Deskripsi                                                                              |
| :--------------------------------------------------------------- | :------------------------------------------------------------------------------------- |
| [PRD (`docs/PRD.md`)](docs/PRD.md)                               | Spesifikasi produk, target metrik, dan _acceptance criteria_ fitur F1–F8               |
| [Riset UX (`docs/UX-RESEARCH.md`)](docs/UX-RESEARCH.md)          | Persona pengguna, _problem statement_, analisis kompetitor, dan _edge cases_           |
| [Alur Pengguna (`docs/USER-FLOW.md`)](docs/USER-FLOW.md)         | Peta navigasi SPA, alur interaksi inti, dan alur ekspor PDF/Excel                      |
| [Ringkasan Desain (`docs/DESIGN.md`)](docs/DESIGN.md)            | Sistem desain _Crisp Emerald_, breakpoint responsif, dan katalog komponen              |
| [Sistem Desain (`docs/DESIGN-SYSTEM.md`)](docs/DESIGN-SYSTEM.md) | Spesifikasi token warna, tipografi, spasi, animasi, dan aturan cetak                   |
| [Basis Data (`docs/DATABASE.md`)](docs/DATABASE.md)              | Skema Cloud Firestore, operasi atomik `runTransaction`, indeks, & aturan keamanan      |
| [Arsitektur (`docs/ARCHITECTURE.md`)](docs/ARCHITECTURE.md)      | Arsitektur sistem, struktur direktori, lapisan _export engine_, & konfigurasi produksi |

---

## 📜 Status Repositori Publik & Hak Cipta

- **Layanan Web Resmi:** Aplikasi **Dompetin** dipublikasikan secara resmi untuk pengguna umum di **[https://dompetinn.vercel.app/](https://dompetinn.vercel.app/)**.
- **Transparansi Kode & Hak Cipta (`All Rights Reserved`):** Repositori ini dibuka ke publik sebagai bentuk transparansi teknis dan etalase karya resmi pengembang (**I Wayan Winanda / WinandaDev**). Kode sumber disediakan untuk dilihat dan dipelajari, **bukan** untuk didistribusikan ulang, di-rebrand, atau di-hosting ulang sebagai layanan publik tiruan tanpa izin tertulis dari pemilik hak cipta. Lihat rincian di [LICENSE.md](LICENSE.md).
- **Tata Kelola, Rilis & Keamanan:** Pengguna dapat melaporkan kendala non-keamanan melalui tab **Issues** dengan mengikuti [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md), memantau pembaruan di tab **Releases**, serta melaporkan temuan celah keamanan secara privat sesuai panduan di [SECURITY.md](SECURITY.md).

---

<div align="center">
  <p>© Dompetin by WinandaDev. All Rights Reserved.</p>
</div>
