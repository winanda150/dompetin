# UX Research & Arsitektur Informasi — Dompetin

## 1. Latar Belakang & Tujuan Produk
Banyak pengguna di Indonesia enggan mencatat keuangan pribadi secara rutin karena aplikasi yang tersedia terasa seperti *spreadsheet* akuntansi yang padat, penuh istilah teknis, dan membutuhkan terlalu banyak langkah untuk mencatat pengeluaran harian kecil (seperti makan siang atau kopi).

**Tujuan Dompetin (*Web Application Dashboard* Pengelolaan Keuangan Pribadi):**
- Memangkas waktu pencatatan transaksi harian menjadi **di bawah 5 detik** dengan pratinjau dampak saldo langsung.
- Menyatukan pantauan saldo dari banyak rekening bank, e-wallet (GoPay, OVO), dan uang tunai dalam satu layar ringkas yang nyaman di Mobile, Tablet, dan Desktop.
- Memberikan sinyal visual yang tenang sebelum batas anggaran bulanan terlampaui, menjaga motivasi menabung, serta menyediakan ekspor laporan **PDF** dan **Excel (`.xlsx`)** yang rapi untuk arsip pribadi.

---

## 2. User Persona

### Persona 1 — Pekerja Muda
**Nama:** Raka Pratama  
**Usia:** 25 tahun  
**Pekerjaan:** Staf Pemasaran Digital (Karyawan Swasta)  
**Perangkat Utama:** Smartphone (harian) & Laptop (evaluasi bulanan & ekspor rekap)

- **Kebiasaan & Konteks:** Gaji masuk ke rekening Bank BCA, namun pengeluaran harian lebih sering memakai GoPay, OVO, QRIS, dan sesekali uang tunai. Sering lupa ke mana perginya uang di pertengahan bulan dan ingin sesekali mengunduh rekap bulanan dalam format PDF atau Excel.
- **Pain Points:**
  1. **Terlalu banyak langkah:** Aplikasi terasa ribet saat sedang terburu-buru di kasir.
  2. **Saldo tersebar:** Sulit mengetahui total uang bersih karena terpecah di beberapa rekening dan e-wallet.
  3. **Privasi di ruang publik:** Ingin menyembunyikan angka total saldo bersih saat membuka aplikasi di tempat umum tanpa mengaburkan informasi lain.
- **Goals:** Catat cepat lewat *quick amount chips* (`+10rb`–`+100rb`), pantau total saldo bersih dalam satu lirikan, kontrol batas belanja, dan ekspor laporan bulanan rapi.

### Persona 2 — Mahasiswa / Usia 18+ (Belum Bekerja)
**Nama:** Nadia Putri  
**Usia:** 18 tahun  
**Status:** Mahasiswa Baru (Tinggal di Kost, Belum Bekerja)  
**Perangkat Utama:** Smartphone (harian) & Tablet/Laptop (rekap mingguan)

- **Kebiasaan & Konteks:** Menerima uang saku bulanan dari orang tua (transfer ke rekening bank) dan sesekali beasiswa/hadiah, lalu dipakai harian lewat GoPay, OVO, QRIS, dan uang tunai untuk makan, minum, transport, serta kebutuhan kuliah.
- **Pain Points:** Uang saku sering menipis sebelum akhir bulan tanpa tahu pos pengeluarannya; tampilan grafik yang kosong terasa membingungkan saat akun baru pertama kali dibuat.
- **Goals:** Mencatat jajan dalam hitungan detik, memisahkan kategori pemasukan **Uang Saku** & **Beasiswa**, mendapat arahan visual yang ramah saat akun masih kosong, dan menjaga sisa anggaran hingga akhir bulan.

---

## 3. Problem Statement & How Might We (HMW)

**Problem Statement:**  
Mahasiswa (usia 18+) maupun pekerja muda yang menggunakan banyak rekening bank, e-wallet, dan uang tunai membutuhkan cara mencatat transaksi harian di bawah 5 detik, memantau total saldo bersih secara *real-time*, dan mengekspor rekap bulanan yang rapi, karena aplikasi keuangan yang ada terlalu rumit sehingga mereka berhenti mencatat di tengah bulan.

**How Might We (HMW):**
1. *How Might We* membuat proses pencatatan pengeluaran harian selesai dalam beberapa ketukan dengan pratinjau dampak saldo yang jelas?
2. *How Might We* menampilkan total saldo bersih lintas rekening & e-wallet dengan kontrol privasi satu ketuk yang tidak mengganggu keterbacaan komponen lain?
3. *How Might We* memberi sinyal dini saat batas belanja kategori mendekati batas tanpa membuat pengguna stres, sekaligus tetap ramah bagi pengguna baru yang datanya masih kosong?
4. *How Might We* menjaga sinkronisasi otomatis antar HP, Tablet, dan Desktop serta menyediakan ekspor PDF & Excel `.xlsx` yang siap dibaca maupun diolah lebih lanjut?

---

## 4. Analisis Kompetitor Singkat

| Aspek | Spreadsheet Manual | Aplikasi Keuangan Kompleks | **Dompetin** |
| :--- | :--- | :--- | :--- |
| **Kecepatan Catat** | Lambat (buka file, isi sel) | Sedang–lambat (banyak kolom wajib) | **Cepat (< 5 detik, chip nominal cepat + Ringkasan Transaksi)** |
| **Multi-Dompet** | Perlu rumus manual | Ada, tapi tersembunyi di sub-menu | **Langsung tampil di Beranda & Sumber Dana** |
| **Kenyamanan Visual** | Padat angka, tidak ramah mobile | Banyak grafik padat & iklan | **Tema *Crisp Emerald* tenang, responsif penuh 3 perangkat** |
| **Sinkronisasi & Ekspor** | Manual per file | Sering terkunci fitur berbayar | **Real-time offline-first via Firebase + Ekspor PDF & Excel 3 sheet** |

---

## 5. User Flow Chart & Skenario Khusus (*Edge Cases*)

```text
[Buka Aplikasi Web Dompetin (/)]
          │
          ▼
  ┌───────────────────────────┐
  │ Masuk / Daftar / Lupa     │ (Email/Sandi + Ingat Sesi, Terms/Privacy, Google)
  └─────────────┬─────────────┘
                │
                ▼
  ┌───────────────────────────┐
  │          Beranda          │ ◄─────────────────────────────────────────────┐
  └─────────────┬─────────────┘                                               │
                │                                                             │
                ├──► [Klik "Catat transaksi"]                                 │
                │         ▼                                                   │
                │    (Catat Transaksi Cepat + Ringkasan Transaksi)            │
                │    Pengeluaran/Pemasukan → Nominal/Chip → Dompet → Simpan ──┤
                │                                                             │
                ├──► [Menu: Transaksi]                                        │
                │         └─► Cari, Filter Jenis/Dompet, Edit/Hapus,          │
                │             & Ekspor PDF / Excel (.xlsx) ───────────────────┤
                │                                                             │
                ├──► [Menu: Anggaran]                                         │
                │         └─► Arus Kas 3 Bulan, Tren 3/6 Bulan,               │
                │             & Atur Batas 6 Kategori ────────────────────────┤
                │                                                             │
                ├──► [Menu: Dompet]                                           │
                │         └─► Saldo Gabungan, Mutasi, Pindah Saldo & Tambah ──┤
                │                                                             │
                └──► [Kartu / Menu: Target Tabungan]                          │
                          └─► Progres Gabungan, Tambah Setoran & Buat Target ─┘
```

### Skenario Khusus (*Edge Cases*) yang Sudah Ditangani di Implementasi
1. **Autentikasi, Sesi & Persetujuan Legal:**
   - Gagal login menampilkan pesan error Bahasa Indonesia tanpa menghapus input email.
   - Tab *Masuk* menyediakan opsi *Ingat sesi saya di perangkat ini* (default aktif); tab *Daftar* mewajibkan persetujuan *Terms of Service & Privacy Policy* dengan modal baca dokumen.
   - Alur *Lupa Kata Sandi* berjalan langsung di dalam kartu autentikasi.
2. **Privasi Saldo di Ruang Publik:**
   - Tombol ikon mata di Beranda hanya menyembunyikan nominal di dalam **box Total Saldo Bersih**, sehingga kartu pemasukan, pengeluaran, dompet, anggaran, dan target tetap terbaca.
3. **Kondisi Kosong (*Empty States*) untuk Pengguna Baru:**
   - **Dompet Kosong (`0 Dompet • Rp 0`):** Menampilkan panduan *Tambah dompet pertama* dan menonaktifkan *Pindah saldo*.
   - **Tren Arus Kas Kosong:** Menampilkan ilustrasi ikon & pesan tenang (*Belum ada data tren arus kas*) agar grafik tidak tampak kosong/rusak saat akun belum memiliki transaksi.
   - **Riwayat Transaksi Kosong:** Menampilkan CTA *Catat transaksi* di aplikasi, kotak pesan proporsional (`h-52`) di PDF, dan baris kosong bersih di Excel.
4. **Transaksi & Konsistensi Atomik:**
   - Catat, edit, dan hapus transaksi selalu menyinkronkan saldo dompet dan anggaran kategori pada bulan terkait dalam satu `runTransaction`.
   - Pindah saldo (`type: "transfer"`) tidak memengaruhi perhitungan pemasukan/pengeluaran di laporan arus kas.
5. **Perpindahan Periode & Scroll Navigasi:**
   - Perpindahan bulan di *Laporan & Anggaran* tidak berkedip karena 6 bulan data disimpan paralel di memori.
   - Klik tab aktif di *sidebar* kiri maupun *navigasi bawah* menggulir mulus ke atas; menggulir di atas *sidebar* kiri maupun *navigasi bawah* tidak ikut menggeser konten utama.
6. **Koneksi Offline:**
   - *Persistent Local Cache* multi-tab Firestore menjaga pencatatan tetap berjalan saat offline, disertai banner status *offline* yang informatif.

---

## 6. Pemetaan Kebutuhan Data

| Entitas Data | Atribut Utama | Kebutuhan Sinkronisasi & Validasi |
| :--- | :--- | :--- |
| **User (`users/{uid}`)** | `uid`, `displayName`, `email`, `currency` (`IDR`), `authProvider`, `createdAt` | Firebase Auth + profil tervalidasi di Firestore (tidak dapat dihapus dari klien) |
| **Wallet (`wallets/{id}`)** | `name`, `type` (`bank`/`ewallet`/`cash`), `accountMask`, `balance`, `isActive`, `updatedAt` | *Real-time listener* di Beranda, Dompet, Catat Transaksi, & Ekspor Excel/PDF |
| **Transaction (`transactions/{id}`)** | `type` (`income`/`expense`/`transfer`), `amount`, `walletId`, `targetWalletId`, `category`, `note`, `occurredAt`, `monthKey` | Ditulis atomik bersama saldo & anggaran; terindeks per `monthKey` & `walletId` |
| **Budget (`budgets/{YYYY-MM}`)** | `monthKey`, `totalLimit`, `totalSpent`, `totalIncome`, `categories` (6 kategori) | Diperbarui atomik saat transaksi pengeluaran atau batas anggaran berubah |
| **SavingGoal (`savingGoals/{id}`)** | `title`, `targetAmount`, `currentAmount`, `deadlineLabel`, `icon`, `updatedAt` | Diperbarui atomik bersama saldo dompet sumber saat setoran tabungan |

---

## 7. Metrik Keberhasilan & Skenario Usability Testing

### Metrik Keberhasilan Produk
- **Waktu Catat Transaksi:** Rata-rata `≤ 5 detik` sejak membuka *Catat Transaksi* hingga menekan *Simpan transaksi*.
- **Task Completion Rate:** `≥ 90%` responden menyelesaikan seluruh skenario inti tanpa bantuan.
- **Retensi Pencatatan:** Pengguna aktif mencatat minimal 3 transaksi per minggu di bulan pertama.

### Skenario Uji Pengguna (*Usability Testing*)
1. **Skenario 1 — Masuk, Privasi & Eksplorasi Beranda:** Masuk dengan akun, cek total saldo bersih dan sisa anggaran, lalu coba sembunyikan saldo dengan ikon mata.
2. **Skenario 2 — Catat Pengeluaran Cepat:** Catat pengeluaran makan siang Rp 45.000 menggunakan GoPay lewat chip nominal cepat dan cek *Ringkasan Transaksi* sebelum menyimpan.
3. **Skenario 3 — Filter Riwayat & Ekspor Rekap:** Cari transaksi tertentu, filter *Pengeluaran*, lalu unduh rekap **PDF** dan **Excel (`.xlsx`)**.
4. **Skenario 4 — Evaluasi Anggaran & Setor Tabungan:** Bandingkan arus kas antarbulan di *Laporan & Anggaran*, cek kategori yang mendekati batas, lalu tambahkan setoran ke *Dana Darurat*.

---

## 8. Ringkasan Cakupan Desain & Implementasi
- **Wireframe (Low-Fidelity):** 7 layar utama (Masuk & Daftar, Beranda, Catat Transaksi, Laporan & Anggaran, Dompet & Rekening, Riwayat Transaksi, Target Tabungan).
- **High-Fidelity & Responsive (Stitch AI → Kode React/Tailwind):**
  - **24 Layar Aplikasi** lintas Mobile (`390px`), Tablet (`768px`), dan Desktop (`1280px` + adaptasi `1024px` & *ultrawide* `max-w-[1440px]`), mencakup *state* Lupa Kata Sandi dan Kondisi Kosong Dompet.
  - **2 Template Dokumen Ekspor:** `PreviewEksporPDF.html` (diimplementasikan di `PrintableRecapReport.tsx`) dan `PreviewEksporExcel.html` (diimplementasikan 3 sheet di `exportRecap.ts`).
- **Design System:** Palet *Crisp Emerald*, ikon resmi `public/favicon.svg`, tipografi *Plus Jakarta Sans + Instrument Sans + Spline Sans Mono*, dan komponen terstandar di `src/components/`.
