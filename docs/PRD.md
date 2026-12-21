# Product Requirements Document (PRD) — Dompetin

> **Ringkasan Eksekutif:** Aplikasi web pengelolaan keuangan pribadi (*Client-Side SPA Dashboard*) *real-time* berbahasa Indonesia yang memangkas waktu pencatatan transaksi harian menjadi **di bawah 5 detik**, menyatukan saldo lintas rekening bank, e-wallet, dan uang tunai, mengendalikan batas anggaran bulanan, memantau target tabungan, serta menyediakan ekspor rekap **PDF** dan **Excel (`.xlsx`)** di Mobile, Tablet, dan Desktop.

| Metadata Dokumen | Detail |
| :--- | :--- |
| **Nama Produk** | Dompetin |
| **Kategori Aplikasi** | Web Application Dashboard (Pengelolaan Keuangan Pribadi) |
| **Versi** | `v1.0.0` (Production-Ready SPA) |
| **Target Platform** | Aplikasi Web Responsif Penuh (Mobile `<640px`, Tablet `640–1023px`, Desktop `1024px–1440px+`) |
| **Bahasa & Mata Uang** | Bahasa Indonesia / Rupiah (`IDR`) |
| **Infrastruktur** | React 19 + TypeScript + Vite 6 + Tailwind CSS 3 + Firebase 11 (Auth & Cloud Firestore) + `write-excel-file` |
| **Repositori & Hosting** | GitHub (`dompetin`) + Vercel (`vercel.json`) |

---

## 1. Latar Belakang & Masalah Pengguna
Banyak mahasiswa (usia 18+ yang belum bekerja) maupun pekerja muda di Indonesia berhenti mencatat keuangan di tengah bulan karena aplikasi yang ada terasa seperti *spreadsheet* akuntansi yang rumit. Uang saku atau gaji mereka masuk ke rekening bank (*Bank BCA*), sementara pengeluaran harian tersebar di e-wallet (*GoPay*, *OVO*) dan uang tunai, sehingga sulit mengetahui total saldo bersih, sisa batas belanja, maupun rekap transaksi bulanan secara cepat.

### Solusi Dompetin
1. **Catat Cepat (< 5 Detik):** Formulir fokus dengan *quick amount chips* (`+10rb` s.d. `+100rb`), pilihan sumber dana satu ketuk, dan pratinjau **Ringkasan Transaksi** sebelum simpan.
2. **Satu Pandangan Terpadu:** Total saldo bersih (dengan tombol privasi ikon mata khusus box saldo bersih), arus kas bulanan, daftar dompet, anggaran, dan target tabungan tampil ringkas di Beranda.
3. **Sinkronisasi Real-Time & Offline-First:** Perubahan langsung tersinkronisasi lintas perangkat via Firestore `onSnapshot` dan tetap bekerja saat jaringan terputus berkat `persistentLocalCache`.
4. **Rekap Siap Bagikan (PDF & Excel `.xlsx`):** Ekspor rekap transaksi bulanan langsung ke PDF A4 terstruktur dan workbook Excel `.xlsx` 3 sheet berformula aktif.

---

## 2. Target Pengguna & Metrik Keberhasilan

| Metrik Produk (KPI) | Target | Cara Pengukuran |
| :--- | :--- | :--- |
| **Waktu Catat Transaksi** | `≤ 5 detik` | Durasi sejak membuka *Catat Transaksi* hingga menekan *Simpan transaksi* |
| **Task Completion Rate** | `≥ 90%` | Persentase pengguna yang berhasil menyelesaikan skenario inti tanpa bantuan |
| **Latensi Sinkronisasi** | `< 1 detik` | Waktu pembaruan saldo antar perangkat yang sedang online |
| **Retensi Mingguan** | `≥ 3 transaksi/minggu` | Rata-rata frekuensi pencatatan pengguna aktif di bulan pertama |

---

## 3. Spesifikasi Fitur & Kriteria Penerimaan (*Acceptance Criteria*)

### F1. Masuk, Daftar & Lupa Kata Sandi (`src/pages/MasukDaftar/index.tsx`)
- **Deskripsi:** Halaman autentikasi terpadu dengan tiga *state* dalam satu kartu: **Masuk**, **Daftar**, dan **Lupa Kata Sandi** (beserta *state* konfirmasi *Tautan reset terkirim*).
- **Kemampuan:**
  - Login dengan **Email + Kata Sandi**, tombol tampil/sembunyikan kata sandi, dan checkbox **Ingat sesi saya di perangkat ini** (default tercentang, memilih `browserLocalPersistence` vs `browserSessionPersistence`).
  - Pendaftaran akun baru dengan **Nama Lengkap**, **Email**, **Kata Sandi**, serta checkbox wajib persetujuan **Terms of Service & Privacy Policy** yang membuka modal dokumen legal interaktif.
  - Alur **Lupa Kata Sandi** langsung di dalam kartu dengan pengiriman tautan reset via Firebase Auth, tombol *Kirim ulang tautan*, dan *Kembali ke Masuk*.
  - Login satu ketuk dengan **Google Sign-In** (*Lanjutkan dengan Google*).
- **Acceptance Criteria:**
  - [x] Pendaftaran baru/Google Sign-In otomatis menginisialisasi profil pengguna, dokumen anggaran bulan berjalan, dan dompet bawaan `Uang Tunai` di Firestore secara atomik.
  - [x] Pendaftaran tidak dapat dikirim sebelum checkbox *Terms of Service & Privacy Policy* dicentang.
  - [x] Gagal login menampilkan pesan error Bahasa Indonesia yang jelas tanpa menghapus input email.

### F2. Beranda (`src/pages/Beranda/index.tsx`)
- **Deskripsi:** Pusat kendali keuangan harian yang merangkum kondisi finansial bulan berjalan.
- **Komponen Utama:**
  - Header responsif dengan sapaan waktu personal menggunakan **nama lengkap** (`Selamat pagi/siang/sore/malam, <displayName>`) di mobile/tablet, tombol **ikon mata privasi** (menyembunyikan nominal **hanya pada box Total Saldo Bersih** dan menyimpan preferensi di `localStorage`), serta CTA **Catat transaksi**.
  - Kartu Hero **Total Saldo Bersih** + kartu **Pemasukan** dan **Pengeluaran** (proporsi adaptif `5 + 7(grid-cols-2)` di desktop `1024px–1279px` dan `6 + 3 + 3` di `1280px+`).
  - Daftar **Dompet Saya / Rekening & E-Wallet** (hingga 4 dompet teratas atau kartu *Empty State* ajakan tambah dompet pertama).
  - Kartu **Transaksi Terbaru** (filter cepat *Semua*, *Pengeluaran*, *Pemasukan*) + tautan *Lihat semua*.
  - Kartu **Batas Belanja Bulanan** dengan *progress bar*, status (*Aman* / *Mendekati batas* / *Melewati batas*), sisa anggaran, dan tautan *Atur anggaran*.
  - Kartu **Target Tabungan** prioritas (*Dana Darurat* atau target terbaru) lengkap dengan ilustrasi tabungan, tombol **+ Tambah tabungan** (`GoalDepositModal`), dan tautan *Lihat semua target*.

### F3. Catat Transaksi Cepat (`src/pages/CatatTransaksi/index.tsx`)
- **Deskripsi:** Layar fokus tanpa navigasi utama untuk mencatat pengeluaran atau pemasukan secepat mungkin.
- **Kemampuan:**
  - Pengalih jenis **Pengeluaran** (*Keluar*) dan **Pemasukan** (*Masuk*) yang otomatis menyesuaikan daftar kategori.
  - Input nominal besar (`tabular-nums`) + *Quick Amount Chips* (`+10rb`, `+25rb`, `+50rb`, `+100rb`).
  - Pemilihan **Sumber Dana / Tujuan Dompet** satu ketuk dengan saldo terkini tiap dompet.
  - Pemilihan **Kategori** dinamis (Pengeluaran: *Makanan*, *Transport*, *Belanja*, *Minuman*, *Tagihan*, *Lainnya*; Pemasukan: *Uang Saku*, *Gaji*, *Bonus*, *Usaha*, *Beasiswa*, *Lainnya*).
  - Pilihan **Waktu** (*Hari ini* / *Kemarin*), **Catatan (opsional)**, serta kartu **Ringkasan Transaksi** yang menampilkan rincian dan estimasi dampak saldo dompet sebelum disimpan.
- **Acceptance Criteria:**
  - [x] Penyimpanan memperbarui `transactions`, saldo `wallets`, dan agregasi `budgets` dalam satu `runTransaction`.
  - [x] Nominal `0` atau kosong dicegah dengan validasi inline dan fokus otomatis ke input nominal.

### F4. Riwayat Transaksi & Ekspor Rekap (`src/pages/RiwayatTransaksi/index.tsx`)
- **Deskripsi:** Arsip kronologis aktivitas keuangan bulan berjalan dengan pencarian instan, koreksi data, dan ekspor laporan.
- **Kemampuan:**
  - Pencarian real-time (catatan, kategori, atau nama dompet), filter jenis (**Semua**, **Pengeluaran**, **Pemasukan**), dan filter per **Dompet**.
  - Bar ringkasan periode: **Total Pemasukan**, **Total Pengeluaran**, dan **Selisih Bersih**.
  - Pengelompokan harian (*Hari ini*, *Kemarin*, *tanggal*) dengan pagination **10 transaksi per muat** (`Muat lebih banyak` via `startAfter`).
  - Modal detail transaksi untuk **Edit** dan **Hapus** transaksi secara atomik (termasuk pengembalian saldo & anggaran bulan terkait).
  - **Modal Ekspor Rekap Transaksi** dengan 2 format keluaran sesuai desain Stitch:
    - **Ekspor PDF (`Dompetin Rekap <Bulan Tahun>.pdf`):** Menggunakan `PrintableRecapReport.tsx` + `@media print` (`@page { size: A4 portrait; margin: 0; }`), lengkap dengan top accent bar `#005F49`, logo resmi `favicon.svg`, badge `REKAP RESMI`, zona waktu otomatis (`WIB`/`WITA`/`WIT`), 3 kartu ringkasan (termasuk `+Rp 0` saat seimbang), ringkasan arus per dompet, tabel 6 kolom bergaris pemisah vertikal dengan header rata tengah `font-bold`, subtotal, dan footer 1 halaman penuh A4 (`Dompetin - Pengelolaan Keuangan Pribadi` | `Halaman 1 dari 1`).
    - **Ekspor Excel (`.xlsx`) (`Dompetin Rekap <Bulan Tahun>.xlsx`):** Menggunakan `write-excel-file/browser` menghasilkan 3 sheet (*tanpa Freeze Panes*): `Transaksi` (berikon `favicon.svg`, AutoFilter, nominal bertanda, formula `=SUMIF(...)` & selisih bersih), `Ringkasan Kategori` (batas anggaran, realisasi, formula `=C-D` & `=D/C`), dan `Saldo Dompet` (saldo awal/akhir, status, formula `=SUM(...)`).

### F5. Laporan & Anggaran (`src/pages/LaporanAnggaran/index.tsx`)
- **Deskripsi:** Evaluasi arus kas historis dan kendali batas belanja per kategori.
- **Kemampuan:**
  - Pemilih periode 3 bulan terakhir dengan perpindahan tab **tanpa kedipan** (6 bulan berlangganan paralel di `monthlyBudgets`).
  - Kartu **Selisih Arus Kas** (*Surplus* / *Defisit* / *Seimbang*) dan **Total Anggaran** bulanan.
  - Kartu **Tren Arus Kas** interaktif dengan pilihan rentang **3 Bulan** dan **6 Bulan**, lengkap dengan *Empty State* ramah pengguna baru (`Belum ada data tren arus kas`) bila belum ada pemasukan maupun pengeluaran.
  - Daftar **Anggaran Per Kategori** berurutan konsisten (`Makanan`, `Belanja`, `Transport`, `Minuman`, `Tagihan`, `Lainnya` tanpa batas) dengan ambang status *Aman* (`< 85%`), *Mendekati batas* (`85%–99%`), dan *Melewati batas* (`≥ 100%`).
  - Modal **Atur Batas Anggaran** untuk mengubah batas nominal bulanan tiap kategori secara atomik.

### F6. Dompet & Rekening (`src/pages/DompetRekening/index.tsx`)
- **Deskripsi:** Manajemen rekening bank, e-wallet, uang tunai, dan transfer internal.
- **Kemampuan:**
  - Banner **Total Gabungan Semua Akun** dengan pemisahan subtotal *Rekening Bank* vs *E-Wallet & Tunai*.
  - Kondisi kosong (**Empty State**) khusus akun tanpa dompet (`0 Dompet` • `Rp 0`), menonaktifkan **Pindah saldo**, dan menampilkan CTA **Tambah dompet pertama**.
  - Kartu per dompet dengan porsi persentase, modal **Lihat mutasi** (15 mutasi terakhir dompet + tautan *Lihat semua di Riwayat Transaksi*), aksi hapus dompet, modal **Pindah saldo** atomik (tanpa memengaruhi laporan anggaran), dan modal **Tambah dompet**.

### F7. Target Tabungan (`src/pages/TargetTabungan/index.tsx`)
- **Deskripsi:** Pelacakan tujuan finansial jangka menengah dan panjang.
- **Kemampuan:**
  - Banner ringkasan **Total Tabungan Terkumpul** lengkap dengan *progress bar* gabungan dan ilustrasi tabungan.
  - Grid responsif kartu target tabungan dengan persentase progres, nominal terkumpul, kekurangan, dan tenggat waktu.
  - Modal **Tambah tabungan** (setoran atomik dari saldo dompet ke target) dan modal **Buat target baru** (*Nama Target*, *Target Nominal*, *Target Tercapai*, dan pilihan ikon).

---

## 4. Kebutuhan Non-Fungsional
- **Responsivitas Penuh & Ergonomi:** Melebar penuh di mobile, tablet, dan desktop, dengan batas atas nyaman `max-w-[1440px]` untuk monitor *ultrawide*; padding vertikal ringkas; dan penyesuaian khusus `1024px–1279px`.
- **Interaksi Navigasi & Scroll:** Klik tab navigasi yang sedang aktif menggulir mulus ke atas (*smooth scroll*); sidebar kiri menggulir independen tanpa scrollbar terlihat; navigasi bawah terkunci dari *scroll chaining* ke konten utama.
- **Keamanan & Privasi:** Validasi skema ketat di `firestore.rules`, normalisasi payload di `schemaValidators.ts`, header keamanan di `vercel.json`, dan pemblokiran file kredensial/konfigurasi Firebase di `.gitignore`.
- **Dukungan Offline & Kualitas Kode:** *Firestore IndexedDB persistent cache* multi-tab, banner status *offline*, serta verifikasi otomatis `tsc -b && vite build` dan 13 test Vitest (`financeLogic.test.ts` & `appFlows.integration.test.tsx`).
