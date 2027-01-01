# Product Requirements Document (PRD) - Dompetin

> **Ringkasan Eksekutif:** Aplikasi web pengelolaan keuangan pribadi (*Client-Side SPA Dashboard*) *real-time* berbahasa Indonesia yang memangkas waktu pencatatan transaksi harian menjadi **di bawah 5 detik**, menyatukan saldo lintas rekening bank, e-wallet, dan uang tunai, mengendalikan batas anggaran bulanan dengan rekonsiliasi *real-time*, memantau target tabungan, serta menyediakan ekspor rekap **PDF** dan **Excel (`.xlsx`)** di Mobile, Tablet, dan Desktop.

| Metadata Dokumen | Detail |
| :--- | :--- |
| **Nama Produk** | Dompetin |
| **Kategori Aplikasi** | Web Application Dashboard (Pengelolaan Keuangan Pribadi) |
| **Versi** | `v1.4.0` (Production-Ready SPA) |
| **Target Platform** | Aplikasi Web Responsif Penuh (Mobile `<640px`, Tablet `640–1023px`, Desktop `1024px–1440px+`) |
| **Bahasa & Mata Uang** | Bahasa Indonesia / Rupiah (`IDR`) |
| **Infrastruktur** | React 19 + TypeScript + Vite 6 + Tailwind CSS 3 + Firebase 11 (Auth & Cloud Firestore) + `write-excel-file` |
| **Repositori & Hosting** | GitHub (`dompetin`) + Vercel (`https://dompetinn.vercel.app/`) |

---

## 1. Latar Belakang & Masalah Pengguna
Banyak mahasiswa (usia 18+ yang belum bekerja) maupun pekerja muda di Indonesia berhenti mencatat keuangan di tengah bulan karena aplikasi yang ada terasa seperti *spreadsheet* akuntansi yang rumit. Uang saku atau gaji mereka masuk ke rekening bank (*Bank BCA*), sementara pengeluaran harian tersebar di e-wallet (*GoPay*, *OVO*) dan uang tunai, sehingga sulit mengetahui total saldo bersih, sisa batas belanja, maupun rekap transaksi bulanan secara cepat.

### Solusi Dompetin (v1.4.0)
1. **Catat Cepat (< 5 Detik):** Formulir fokus dengan *quick amount chips* (`+10rb` s.d. `+100rb`), pilihan sumber dana satu ketuk, dan pratinjau **Ringkasan Transaksi** sebelum simpan.
2. **Satu Pandangan Terpadu & Privasi:** Total saldo bersih dengan tombol privasi ikon mata (menyembunyikan seluruh nominal sensitif di Beranda), arus kas bulanan, kartu dompet yang langsung memilih & menyorot dompet tujuan di *Dompet & Rekening*, anggaran, dan target tabungan.
3. **Sinkronisasi Real-Time, Rekonsiliasi Anggaran & Offline-First:** Perubahan tersinkronisasi lintas perangkat via Firestore `onSnapshot`. Saat internet mati (*offline*), pencatatan transaksi maupun pengelolaan dompet tetap berjalan dan disimpan sementara di penyimpanan lokal secara senyap di latar belakang, lalu otomatis disinkronkan ke Firebase dan dibersihkan dari lokal begitu kembali *online*. Sistem juga menghitung ulang **Total Pengeluaran**, **Total Pemasukan**, serta **Anggaran Per Kategori** langsung dari koleksi `transactions` disertai perbaikan otomatis (*auto-heal*) dokumen `budgets`.
4. **Rekap Siap Bagikan (PDF & Excel `.xlsx`):** Ekspor rekap transaksi bulanan langsung ke PDF A4 terstruktur dan workbook Excel `.xlsx` 3 sheet berformula aktif dengan identitas logo resmi monogram `D`.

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
  - Logo SVG resmi monogram `D` (`favicon.svg`) dengan wadah putih bersih pada panel hijau tua (Tablet & Desktop).
  - Login dengan **Email + Kata Sandi**, tombol tampil/sembunyikan kata sandi, dan checkbox **Ingat sesi saya di perangkat ini** (default tercentang, memilih `browserLocalPersistence` vs `browserSessionPersistence`).
  - Pendaftaran akun baru dengan **Nama Lengkap**, **Tanggal Lahir (opsional)**, **Email**, **Kata Sandi**, serta checkbox wajib persetujuan **Syarat & Ketentuan dan Kebijakan Privasi** yang membuka modal dokumen legal berbahasa Indonesia.
  - Alur **Lupa Kata Sandi** langsung di dalam kartu dengan pengiriman tautan reset via Firebase Auth, tombol *Kirim ulang tautan*, dan *Kembali ke Masuk*.
  - Login satu ketuk dengan **Google Sign-In** (*Lanjutkan dengan Google*).
- **Acceptance Criteria:**
  - [x] Pendaftaran baru/Google Sign-In otomatis menginisialisasi profil pengguna, dokumen anggaran bulan berjalan, dan dompet bawaan `Uang Tunai` di Firestore secara atomik.
  - [x] Pendaftaran tidak dapat dikirim sebelum checkbox *Syarat & Ketentuan dan Kebijakan Privasi* dicentang.
  - [x] Gagal login menampilkan pesan error Bahasa Indonesia yang jelas tanpa menghapus input email.

### F2. Beranda (`src/pages/Beranda/index.tsx`)
- **Deskripsi:** Pusat kendali keuangan harian yang merangkum kondisi finansial bulan berjalan.
- **Komponen Utama:**
  - Header responsif dengan sapaan waktu personal menggunakan **nama lengkap** (`Selamat pagi/siang/sore/malam, <displayName>`) di mobile/tablet, tombol **ikon mata privasi** (menyembunyikan seluruh nominal sensitif di Beranda dan menyimpan preferensi di `localStorage`), dan CTA **Catat transaksi**.
  - Kartu Hero **Total Saldo Bersih** + kartu **Pemasukan** dan **Pengeluaran** (proporsi adaptif `5 + 7(grid-cols-2)` di desktop `1024px–1279px` dan `6 + 3 + 3` di `1280px+`).
  - Daftar **Dompet Saya / Rekening & E-Wallet** (ikon E-Wallet seragam `smartphone`; mengklik kartu dompet langsung membuka dan menyorot dompet tersebut di *Dompet & Rekening*, atau kartu *Empty State* ajakan tambah dompet pertama).
  - Kartu **Transaksi Terbaru** (filter cepat *Semua*, *Pengeluaran*, *Pemasukan*) + tautan *Lihat semua*.
  - Kartu **Batas Belanja Bulanan** dengan *progress bar*, status (*Aman* / *Mendekati batas* / *Melewati batas*), sisa anggaran, dan tautan *Atur anggaran*.
  - Kartu **Target Tabungan** prioritas (*Dana Darurat* atau target terbaru) lengkap dengan ilustrasi tabungan, tombol **+ Tambah tabungan** (`GoalDepositModal` dengan chip `+100rb`..`+1jt` & `Lunasi sisa`), dan tautan *Lihat semua target*.

### F3. Catat Transaksi Cepat (`src/pages/CatatTransaksi/index.tsx`)
- **Deskripsi:** Layar fokus tanpa navigasi utama untuk mencatat pengeluaran atau pemasukan secepat mungkin.
- **Kemampuan:**
  - Pengalih jenis **Pengeluaran** (*Keluar*) dan **Pemasukan** (*Masuk*) yang otomatis menyesuaikan daftar kategori.
  - Input nominal besar (`tabular-nums`) + *Quick Amount Chips* (`+10rb`, `+25rb`, `+50rb`, `+100rb`).
  - Pemilihan **Sumber Dana / Tujuan Dompet** satu ketuk dengan saldo terkini tiap dompet (ikon E-Wallet seragam `smartphone`).
  - Pemilihan **Kategori** dinamis (Pengeluaran: *Makanan*, *Transport*, *Belanja*, *Minuman*, *Tagihan*, *Lainnya*; Pemasukan: *Uang Saku*, *Gaji*, *Bonus*, *Usaha*, *Beasiswa*, *Lainnya*).
  - Pilihan **Waktu** (*Hari ini* / *Kemarin*), **Catatan (opsional)**, serta kartu **Ringkasan Transaksi** (Desktop) yang menampilkan rincian dan estimasi dampak saldo dompet sebelum disimpan.
- **Acceptance Criteria:**
  - [x] Penyimpanan memperbarui `transactions`, saldo `wallets`, dan agregasi `budgets` dalam satu `runTransaction`.
  - [x] Nominal `0` atau kosong dicegah dengan validasi inline dan fokus otomatis ke input nominal.

### F4. Riwayat Transaksi & Ekspor Rekap (`src/pages/RiwayatTransaksi/index.tsx`)
- **Deskripsi:** Arsip kronologis aktivitas keuangan bulan berjalan dengan pencarian instan, koreksi data, dan ekspor laporan.
- **Kemampuan:**
  - Pencarian real-time (catatan, kategori, atau nama dompet), dropdown pemilih bulan (`<select>` 6 bulan terakhir), filter jenis (**Semua**, **Pengeluaran**, **Pemasukan**), serta filter per **Dompet**.
  - Bar ringkasan periode: **Total Pemasukan**, **Total Pengeluaran**, dan **Selisih Bersih** (dihitung *real-time* dari koleksi `transactions` + *auto-heal* dokumen `budgets`).
  - Pengelompokan harian (*Hari ini*, *Kemarin*, *tanggal*) dengan pagination **10 transaksi per muat** (`Muat lebih banyak` via `startAfter`).
  - Modal detail transaksi untuk **Edit** dan **Hapus** transaksi secara atomik (termasuk pengembalian saldo & anggaran bulan terkait).
  - **Modal Ekspor Rekap Transaksi** dengan 2 format keluaran sesuai desain Stitch:
    - **Ekspor PDF (`Dompetin Rekap <Bulan Tahun>.pdf`):** Menggunakan `PrintableRecapReport.tsx` + `@media print` (`@page { size: A4 portrait; margin: 0; }`), lengkap dengan top accent bar `#005F49`, logo resmi monogram `D`, badge `REKAP RESMI`, zona waktu otomatis (`WIB`/`WITA`/`WIT`), 3 kartu ringkasan (termasuk `+Rp 0` saat seimbang), ringkasan arus per dompet, tabel 6 kolom bergaris pemisah vertikal dengan header rata tengah `font-bold`, subtotal, dan footer 1 halaman penuh A4 (`Dompetin - Pengelolaan Keuangan Pribadi` | `Halaman 1 dari 1`).
    - **Ekspor Excel (`.xlsx`) (`Dompetin Rekap <Bulan Tahun>.xlsx`):** Menggunakan `write-excel-file/browser` menghasilkan 3 sheet (*tanpa Freeze Panes*): `Transaksi` (berikon logo resmi monogram `D`, AutoFilter, nominal bertanda, formula `=SUMIF(...)` & selisih bersih), `Ringkasan Kategori` (batas anggaran, realisasi aktual dari transaksi, formula `=C-D` & `=D/C`), dan `Saldo Dompet` (saldo awal/akhir, status, formula `=SUM(...)`).

### F5. Laporan & Anggaran (`src/pages/LaporanAnggaran/index.tsx`)
- **Deskripsi:** Evaluasi arus kas historis dan kendali batas belanja per kategori.
- **Kemampuan:**
  - Pemilih periode 3 bulan terakhir dengan perpindahan tab **tanpa kedipan** (6 bulan berlangganan paralel di `monthlyBudgets` + rekonsiliasi *real-time* langsung dari koleksi `transactions` serta *auto-heal*).
  - Kartu **Selisih Arus Kas** (*Surplus* / *Defisit* / *Seimbang*) dan **Total Anggaran** bulanan.
  - Kartu **Tren Arus Kas** interaktif dengan pilihan rentang **3 Bulan** dan **6 Bulan**, lengkap dengan *Empty State* ramah pengguna baru (`Belum ada data tren arus kas`) bila belum ada pemasukan maupun pengeluaran.
  - Daftar **Anggaran Per Kategori** berurutan konsisten (`Makanan`, `Belanja`, `Transport`, `Minuman`, `Tagihan`, `Lainnya` tanpa batas) dengan ambang status *Aman* (`< 85%`), *Mendekati batas* (`85%–99%`), dan *Melewati batas* (`≥ 100%`).
  - Modal **Atur Batas Anggaran** untuk mengubah batas nominal bulanan tiap kategori secara atomik.

### F6. Dompet & Rekening (`src/pages/DompetRekening/index.tsx`)
- **Deskripsi:** Manajemen rekening bank, e-wallet, uang tunai, dan transfer internal.
- **Kemampuan:**
  - Banner **Total Gabungan Semua Akun** dengan pemisahan subtotal *Rekening Bank* vs *E-Wallet & Tunai*.
  - Kondisi kosong (**Empty State**) khusus akun tanpa dompet (`0 Dompet` • `Rp 0`), menonaktifkan **Pindah saldo**, dan menampilkan CTA **Tambah dompet pertama**.
  - Kartu per dompet dengan sorotan fokus otomatis saat dibuka dari kartu Beranda, ikon E-Wallet seragam `smartphone`, modal **Lihat mutasi** di Mobile/Tablet & panel mutasi langsung di Desktop (15 mutasi terakhir dompet + tautan *Lihat semua di Riwayat Transaksi*), modal **Pindah saldo** atomik (tanpa memengaruhi laporan anggaran), dan modal **Tambah dompet**.

### F7. Target Tabungan (`src/pages/TargetTabungan/index.tsx`)
- **Deskripsi:** Pelacakan tujuan finansial jangka menengah dan panjang.
- **Kemampuan:**
  - Banner ringkasan **Total Tabungan Terkumpul** lengkap dengan *progress bar* gabungan dan ilustrasi tabungan.
  - Grid responsif kartu target tabungan dengan persentase progres, nominal terkumpul, kekurangan, dan tenggat waktu.
  - Modal **Tambah tabungan** (setoran atomik dari saldo dompet ke target dengan chip `+100rb`..`+1jt` & `Lunasi sisa`) dan modal **Buat target baru** (*Nama Target*, *Target Nominal*, *Target Tercapai*, dan pemilih 6 **Ikon kategori target**).
  - Pada Mobile & Tablet, membuka *Dompet & Rekening* atau *Target Tabungan* (dari kartu Beranda maupun menu *Keuangan & Aset* di *Akun*) mempertahankan konteks navigasi sebelumnya.

### F8. Akun, Pengaturan & Tema Avatar Otomatis (`src/pages/Akun/index.tsx`)
- **Deskripsi:** Pusat pengelolaan profil pengguna, keamanan akun, akses keuangan sekunder (Mobile/Tablet), informasi legal, lencana Developer, tema avatar musiman/ulang tahun otomatis, dan keluar akun.
- **Kemampuan:**
  - Kartu profil menampilkan avatar berbingkai medali dinamis (`UserAvatar`) + lencana tema aktif (`AvatarThemeBadge`), **Nama lengkap**, **Email terdaftar**, tanggal lahir (pada Mobile), serta lencana metode autentikasi kondisional dengan ikon `mail` (**Email & Kata Sandi** / **Email & Sandi**) atau logo **Google** (**Google**).
  - Fitur **Ubah nama & Tanggal Lahir** (`birthDate` format `YYYY-MM-DD`) untuk memperbarui nama tampilan dan tanggal lahir di seluruh Dompetin (termasuk antrean simpan *offline*).
  - **Sinkronisasi Avatar Sidebar Desktop:** Avatar mini di footer *sidebar* kiri desktop pada seluruh halaman utama otomatis mengikuti bingkai medali dan ornamen tema yang sedang aktif.
  - **Sistem Lencana Developer & 5 Tema Avatar Musiman:** Aktivasi otomatis mengikuti zona waktu lokal perangkat (`00:00–23:59` **WIB**, **WITA**, atau **WIT**) dan berganti tepat tengah malam lokal dengan urutan prioritas: (1) **Happy Birthday** (`1 hari`, tepat `MM-DD` `birthDate` pengguna), (2) **Idulfitri** (`3 hari`: *override* opsional `appConfig/seasonalHolidays` → sinkronisasi otomatis `/api/seasonal-holidays` dari Google Calendar resmi ID + API SKB 3 Menteri → tabel **SKB 3 Menteri** **20–22 Maret 2026** & **9–11 Maret 2027** → *fallback* **1–3 Syawal** kalender Hijriah `islamic-umalqura`), (3) **Hari Natal** (`2 hari`: **24–25 Desember**), (4) **Tahun Baru** (`2 hari`: **31 Desember – 1 Januari** dengan angka tahun dinamis `2027`, `2028`, `2029`, dst.), (5) **17 Agustus** (`3 hari`: **16–18 Agustus**), dan **Default** (`Developer` untuk `role === "developer"` atau avatar lingkaran standar).
  - **Auto-Backfill Schema Lintas Koleksi (`schemaBackfill.ts`):** Saat akun lama membuka aplikasi atau menerima snapshot server, field schema terbaru pada `users/{uid}` (`role`, `birthDate`, `currency`) beserta seluruh subkoleksi (`wallets`, `transactions`, `budgets`, `savingGoals`) otomatis dilengkapi di Firestore tanpa menimpa data lama.
  - Bagian **Keuangan & Aset** (Mobile & Tablet) sebagai pintasan menuju **Dompet & Rekening** dan **Target Tabungan**.
  - Bagian **Keamanan & Akun**: tombol **Atur Ulang Kata Sandi** untuk mengirim tautan pemulihan ke email terdaftar (hanya tampil/aktif untuk akun **Email & Sandi**; disembunyikan atau diganti keterangan non-klik bagi akun **Google** karena kata sandi dikelola oleh Google).
  - Indikator status **Sinkronisasi Cloud** (*Real-time Firebase*) dan **Simpan Offline** (*Siap*).
  - **Informasi Legal & Versi**: tautan **Syarat & Ketentuan**, **Kebijakan Privasi**, serta **Versi Aplikasi Web** (`v1.4.0`), diikuti tombol **Keluar dari akun**.
  - *(Pengaturan sembunyikan saldo tetap terpusat di ikon mata pada halaman Beranda agar tidak duplikatif.)*

---

## 4. Kebutuhan Non-Fungsional
- **Responsivitas Penuh & Ergonomi:** Melebar penuh di mobile, tablet, dan desktop, dengan batas atas nyaman `max-w-[1440px]` untuk monitor *ultrawide*; padding vertikal ringkas; dan penyesuaian khusus `1024px–1279px`.
- **Navigasi Cerdas, Scrollbar & Judul Halaman:** Mengetuk ulang tab navigasi yang sedang aktif menggulir mulus ke atas (*smooth scroll*); sidebar kiri menggulir independen tanpa scrollbar terlihat; navigasi bawah terkunci dari *scroll chaining*; *custom scrollbar* ramping Crisp Emerald (`#0D7A5F` / `#F0F5F0`) dengan dukungan `prefers-contrast: more`; dan pemisah judul tab browser standar `-`.
- **Keamanan & Privasi:** Validasi skema ketat di `firestore.rules`, normalisasi payload di `schemaValidators.ts`, sanitasi formula spreadsheet, header keamanan di `vercel.json`, dan pemblokiran file kredensial/konfigurasi Firebase di `.gitignore`.
- **Dukungan Offline & Kualitas Kode:** *Firestore IndexedDB persistent cache* multi-tab + antrean simpan lokal latar belakang yang otomatis menyinkronkan catatan transaksi, pembaruan profil, dan dompet ke Firebase lalu membersihkan antrean lokal saat kembali *online*, cache jadwal hari raya di `localStorage`, serta verifikasi otomatis `tsc -b && vite build` dan 8 suite test Vitest (48 pengujian).
