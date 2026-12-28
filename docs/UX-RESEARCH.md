# UX Research & Arsitektur Informasi - Dompetin

## 1. Latar Belakang & Tujuan Produk
Banyak pengguna di Indonesia enggan mencatat keuangan pribadi secara rutin karena aplikasi yang tersedia terasa seperti *spreadsheet* akuntansi yang padat, penuh istilah teknis, dan membutuhkan terlalu banyak langkah untuk mencatat pengeluaran harian kecil (seperti makan siang atau kopi).

**Tujuan Dompetin v1.3.0 (*Web Application Dashboard* Pengelolaan Keuangan Pribadi):**
- Memangkas waktu pencatatan transaksi harian menjadi **di bawah 5 detik** dengan pratinjau dampak saldo langsung.
- Menyatukan pantauan saldo dari banyak rekening bank, e-wallet (GoPay, OVO dengan ikon seragam `smartphone`), dan uang tunai dalam satu layar ringkas yang nyaman di Mobile, Tablet, dan Desktop.
- Memberikan sinyal visual yang tenang sebelum batas anggaran bulanan terlampaui dengan rekonsiliasi *real-time* langsung dari transaksi, menjaga motivasi menabung, serta menyediakan ekspor laporan **PDF** dan **Excel (`.xlsx`)** yang rapi dengan identitas logo resmi monogram `D`.

---

## 2. User Persona

### Persona 1: Pekerja Muda
**Nama:** Raka Pratama  
**Usia:** 25 tahun  
**Pekerjaan:** Staf Pemasaran Digital (Karyawan Swasta)  
**Perangkat Utama:** Smartphone (harian) & Laptop (evaluasi bulanan & ekspor rekap)

- **Kebiasaan & Konteks:** Gaji masuk ke rekening Bank BCA, namun pengeluaran harian lebih sering memakai GoPay, OVO, dan sesekali uang tunai. Sering lupa ke mana perginya uang di pertengahan bulan dan ingin sesekali mengunduh rekap bulanan dalam format PDF atau Excel.
- **Pain Points:**
  1. **Terlalu banyak langkah:** Aplikasi terasa ribet saat sedang terburu-buru di kasir.
  2. **Saldo tersebar:** Sulit mengetahui total uang bersih karena terpecah di beberapa rekening dan e-wallet.
  3. **Privasi di ruang publik:** Ingin menyembunyikan angka nominal keuangan saat membuka aplikasi di tempat umum dengan satu ketukan.
- **Goals:** Catat cepat lewat *quick amount chips* (`+10rb`–`+100rb`), pantau total saldo bersih dalam satu lirikan, langsung cek mutasi dompet tertentu dari Beranda, kontrol batas belanja, dan ekspor laporan bulanan rapi.

### Persona 2: Mahasiswa / Usia 18+ (Belum Bekerja)
**Nama:** Nadia Putri  
**Usia:** 18 tahun  
**Status:** Mahasiswa Baru (Tinggal di Kost, Belum Bekerja)  
**Perangkat Utama:** Smartphone (harian) & Tablet/Laptop (rekap mingguan)

- **Kebiasaan & Konteks:** Menerima uang saku bulanan dari orang tua (transfer ke rekening bank) dan sesekali beasiswa/hadiah, lalu dipakai harian lewat GoPay, OVO, dan uang tunai untuk makan, minum, transport, serta kebutuhan kuliah.
- **Pain Points:** Uang saku sering menipis sebelum akhir bulan tanpa tahu pos pengeluarannya; tampilan grafik yang kosong terasa membingungkan saat akun baru pertama kali dibuat.
- **Goals:** Mencatat jajan dalam hitungan detik, memisahkan kategori pemasukan **Uang Saku** & **Beasiswa**, mendapat arahan visual yang ramah saat akun masih kosong, dan menjaga sisa anggaran hingga akhir bulan.

---

## 3. Problem Statement & How Might We (HMW)

**Problem Statement:**  
Mahasiswa (usia 18+) maupun pekerja muda yang menggunakan banyak rekening bank, e-wallet, dan uang tunai membutuhkan cara mencatat transaksi harian di bawah 5 detik, memantau total saldo bersih secara *real-time*, dan mengekspor rekap bulanan yang rapi, karena aplikasi keuangan yang ada terlalu rumit sehingga mereka berhenti mencatat di tengah bulan.

**How Might We (HMW):**
1. *How Might We* membuat proses pencatatan pengeluaran harian selesai dalam beberapa ketukan dengan pratinjau dampak saldo yang jelas?
2. *How Might We* menampilkan total saldo bersih lintas rekening & e-wallet dengan kontrol privasi satu ketuk dan navigasi langsung ke mutasi dompet?
3. *How Might We* memberi sinyal dini saat batas belanja kategori mendekati batas tanpa membuat pengguna stres, sekaligus tetap ramah bagi pengguna baru yang datanya masih kosong?
4. *How Might We* menjaga sinkronisasi otomatis antar HP, Tablet, dan Desktop serta menyediakan ekspor PDF & Excel `.xlsx` yang siap dibaca maupun diolah lebih lanjut?

---

## 4. Analisis Kompetitor Singkat

| Aspek | Spreadsheet Manual | Aplikasi Keuangan Kompleks | **Dompetin** |
| :--- | :--- | :--- | :--- |
| **Kecepatan Catat** | Lambat (buka file, isi sel) | Sedang–lambat (banyak kolom wajib) | **Cepat (< 5 detik, chip nominal cepat + Ringkasan Transaksi)** |
| **Multi-Dompet** | Perlu rumus manual | Ada, tapi tersembunyi di sub-menu | **Langsung tampil di Beranda (klik langsung fokus dompet) & Sumber Dana** |
| **Kenyamanan Visual** | Padat angka, tidak ramah mobile | Banyak grafik padat & iklan | **Tema *Crisp Emerald* tenang, responsif penuh 3 perangkat** |
| **Sinkronisasi & Ekspor** | Manual per file | Sering terkunci fitur berbayar | **Real-time offline-first via Firebase + Ekspor PDF & Excel 3 sheet** |

---

## 5. User Flow Chart & Skenario Khusus (*Edge Cases*)

```text
[Buka Aplikasi Web Dompetin (/)]
          │
          ▼
  ┌───────────────────────────┐
  │ Masuk / Daftar / Lupa     │ (Email/Sandi + Ingat Sesi, Syarat/Privasi, Google)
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
                │         └─► Cari, Pilih Bulan, Filter, Edit/Hapus,          │
                │             & Ekspor PDF / Excel (.xlsx) ───────────────────┤
                │                                                             │
                ├──► [Menu: Anggaran]                                         │
                │         └─► Arus Kas 3 Bulan, Tren 3/6 Bulan,               │
                │             & Atur Batas 6 Kategori ────────────────────────┤
                │                                                             │
                ├──► [Menu: Dompet / Klik Kartu Dompet Beranda]               │
                │         └─► Saldo Gabungan, Mutasi, Pindah Saldo & Tambah ──┤
                │                                                             │
                └──► [Kartu / Menu: Target Tabungan]                          │
                          └─► Progres Gabungan, Tambah Setoran & Buat Target ─┘
```

### Skenario Khusus (*Edge Cases*) yang Sudah Ditangani di Implementasi (v1.3.0)
1. **Autentikasi, Sesi & Persetujuan Legal:**
   - Gagal login menampilkan pesan error Bahasa Indonesia tanpa menghapus input email.
   - Tab *Masuk* menyediakan opsi *Ingat sesi saya di perangkat ini* (default aktif); tab *Daftar* mewajibkan persetujuan *Syarat & Ketentuan dan Kebijakan Privasi* dengan modal baca dokumen.
   - Alur *Lupa Kata Sandi* berjalan langsung di dalam kartu autentikasi.
2. **Privasi Saldo di Ruang Publik:**
   - Tombol ikon mata di Beranda menyembunyikan/menampilkan seluruh nominal sensitif pada halaman Beranda (`Rp ••••••`, tersimpan di `localStorage`).
3. **Navigasi Cerdas & Fokus Dompet:**
   - Tab navigasi bawah sebelumnya (*Beranda*) tetap menyala aktif saat membuka *Target Tabungan*; ketuk ulang tab aktif menggulir mulus ke atas.
   - Mengklik kartu dompet di *Beranda* langsung memilih dan menyorot dompet tersebut di *Dompet & Rekening*.
4. **Kondisi Kosong (*Empty States*) untuk Pengguna Baru:**
   - **Dompet Kosong (`0 Dompet • Rp 0`):** Menampilkan panduan *Tambah dompet pertama* dan menonaktifkan *Pindah saldo*.
   - **Tren Arus Kas Kosong:** Menampilkan ilustrasi ikon & pesan tenang (*Belum ada data tren arus kas*) agar grafik tidak tampak kosong/rusak saat akun belum memiliki transaksi.
   - **Riwayat Transaksi Kosong:** Menampilkan CTA *Catat transaksi* di aplikasi, kotak pesan proporsional (`h-52`) di PDF, dan baris kosong bersih di Excel.
5. **Transaksi, Konsistensi Atomik & Rekonsiliasi Auto-Heal:**
   - Catat, edit, dan hapus transaksi selalu menyinkronkan saldo dompet dan anggaran kategori pada bulan terkait dalam satu `runTransaction`, ditambah rekonsiliasi *real-time* dari koleksi `transactions` dan perbaikan otomatis dokumen `budgets`.
   - Pindah saldo (`type: "transfer"`) tidak memengaruhi perhitungan pemasukan/pengeluaran di laporan arus kas.
6. **Koneksi Offline & Aksesibilitas:**
   - *Persistent Local Cache* multi-tab Firestore + antrean mutasi lokal di IndexedDB menjaga pencatatan (termasuk pembaruan nama & tanggal lahir) tetap berjalan saat offline, disertai banner status *offline* dan *custom scrollbar* Crisp Emerald dengan mode kontras tinggi (`prefers-contrast: more`).
7. **Personalisasi Momen Khusus, Sinkronisasi Otomatis & Zona Waktu Indonesia (`WIB`/`WITA`/`WIT`):**
   - Aktivasi otomatis 5 tema avatar musiman/ulang tahun dan lencana *Developer* selalu mengikuti waktu lokal perangkat (`00:00–23:59` WIB/WITA/WIT) disertai *timer* tengah malam lokal dan 4 lapis akurasi tanggal Idulfitri (*override* opsional `appConfig` → sinkronisasi otomatis `/api/seasonal-holidays` Google Calendar + SKB 3 Menteri → tabel bawaan SKB 3 Menteri → *1–3 Syawal* kalender Hijriah).
   - Akun dan dokumen lama di seluruh koleksi Firestore otomatis dilengkapi field schema terbarunya melalui `schemaBackfill.ts` tanpa menimpa data eksisting.

---

## 6. Pemetaan Kebutuhan Data

| Entitas Data | Atribut Utama | Kebutuhan Sinkronisasi & Validasi |
| :--- | :--- | :--- |
| **User (`users/{uid}`)** | `uid`, `displayName`, `email`, `currency` (`IDR`), `authProvider`, `role`, `birthDate`, `createdAt` | Firebase Auth + profil tervalidasi di Firestore (`role` dikunci Console-only; `birthDate` opsional untuk tema ulang tahun) |
| **Wallet (`wallets/{id}`)** | `name`, `type` (`bank`/`ewallet`/`cash`), `accountMask`, `balance`, `isActive`, `updatedAt` | *Real-time listener* di Beranda, Dompet, Catat Transaksi, & Ekspor Excel/PDF |
| **Transaction (`transactions/{id}`)** | `type` (`income`/`expense`/`transfer`), `amount`, `walletId`, `targetWalletId`, `category`, `note`, `occurredAt`, `monthKey` | Ditulis atomik bersama saldo & anggaran; terindeks per `monthKey` & `walletId` |
| **Budget (`budgets/{YYYY-MM}`)** | `monthKey`, `totalLimit`, `totalSpent`, `totalIncome`, `categories` (6 kategori) | Direkonsiliasi *real-time* dari `transactions` + *auto-heal* atomik |
| **SavingGoal (`savingGoals/{id}`)** | `title`, `targetAmount`, `currentAmount`, `deadlineLabel`, `icon`, `updatedAt` | Diperbarui atomik bersama saldo dompet sumber saat setoran tabungan |

---

## 7. Metrik Keberhasilan & Skenario Usability Testing

### Metrik Keberhasilan Produk
- **Waktu Catat Transaksi:** Rata-rata `≤ 5 detik` sejak membuka *Catat Transaksi* hingga menekan *Simpan transaksi*.
- **Task Completion Rate:** `≥ 90%` responden menyelesaikan seluruh skenario inti tanpa bantuan.
- **Retensi Pencatatan:** Pengguna aktif mencatat minimal 3 transaksi per minggu di bulan pertama.

### Skenario Uji Pengguna (*Usability Testing*)
1. **Skenario 1 (Masuk, Privasi & Eksplorasi Beranda):** Masuk dengan akun, cek total saldo bersih dan sisa anggaran, lalu coba sembunyikan saldo dengan ikon mata.
2. **Skenario 2 (Catat Pengeluaran Cepat):** Catat pengeluaran makan siang Rp 45.000 menggunakan GoPay lewat chip nominal cepat dan cek *Ringkasan Transaksi* sebelum menyimpan.
3. **Skenario 3 (Filter Riwayat & Ekspor Rekap):** Cari transaksi tertentu, pilih bulan atau filter *Pengeluaran*, lalu unduh rekap **PDF** dan **Excel (`.xlsx`)**.
4. **Skenario 4 (Evaluasi Anggaran, Fokus Dompet & Setor Tabungan):** Bandingkan arus kas antarbulan di *Laporan & Anggaran*, klik dompet di *Beranda* untuk membuka mutasinya, lalu tambahkan setoran ke *Dana Darurat*.

---

## 8. Ringkasan Cakupan Desain & Implementasi (Lokal ↔ Stitch 100% Sinkron)
- **21 Layar Aplikasi Responsif Utama + Halaman Akun** (8 halaman × Mobile `390px`, Tablet `768px`, Desktop `1280px` + adaptasi `1024px` & *ultrawide* `max-w-[1440px]`), lengkap dengan seluruh state, 6 kartu referensi ornamen avatar 3D (`OpsiMahkotaDeveloper`, `OpsiTemaUlangTahun`, `OpsiTemaIdulfitri`, `OpsiTemaNatal`, `OpsiTemaTahunBaru`, `OpsiTemaKemerdekaan`), & seluruh modal (*Syarat & Ketentuan / Kebijakan Privasi*, *Lupa Kata Sandi*, *Edit/Hapus Transaksi*, *Ekspor Rekap PDF/Excel*, *Atur Batas Anggaran*, *Lihat Mutasi*, *Pindah Saldo*, *Tambah Dompet Baru*, *Tambah Tabungan*, *Buat Target Baru*).
- **2 Template Dokumen Ekspor:** `PreviewEksporPDF.html` (diimplementasikan di `PrintableRecapReport.tsx`) dan `PreviewEksporExcel.html` (diimplementasikan 3 sheet di `exportRecap.ts`).
- **Design System & Logo Resmi:** Palet *Crisp Emerald*, logo resmi monogram `D` (`public/favicon.svg` / `images/logo_dompetin_mark.svg`), tipografi lokal `woff2`, dan komponen terstandar di `src/components/`.
