# User Flow Documentation - Dompetin

> **Tujuan Dokumen:** Memetakan perjalanan pengguna (*user journey*), arsitektur navigasi SPA cerdas di root `/` (v1.4.0), alur tugas inti termasuk filter lintas bulan & ekspor **PDF & Excel (`.xlsx`)**, transfer antardompet, Mode Gelap & Tema Tampilan, foto profil Google HD + pratinjau avatar, tema avatar musiman & lencana Developer, serta penanganan kondisi khusus (*edge cases*) pada **Dompetin**.

---

## 1. Peta Navigasi & Interaksi Shell (`NavigationContext` & `AppShell`)

Seluruh halaman berjalan pada satu URL root `/` (*Single Page Application*) tanpa memuat ulang dokumen:

| Halaman (`AppPageId`) | Akses Mobile & Tablet (`< 1024px`) | Akses Desktop (`≥ 1024px`) | Peran Utama |
| :--- | :--- | :--- | :--- |
| **Masuk & Daftar** *(unauthenticated)* | Gerbang awal | Gerbang awal (split 50/50) | Login (+ *Ingat sesi*), Daftar (+ *Syarat & Ketentuan / Kebijakan Privasi*), Google, & Reset Sandi |
| **Beranda** (`beranda`) | Tab 1 (Bottom Nav) | Menu 1 (Sidebar) | Ringkasan saldo (+ ikon mata privasi seluruh nominal), dompet klik-fokus, anggaran, target, & transaksi terbaru |
| **Catat Transaksi** (`catat`) | Tombol utama Header / Beranda | Tombol utama Header / Beranda | Layar fokus pencatatan < 5 detik + *Ringkasan Transaksi* |
| **Riwayat Transaksi** (`transaksi`) | Tab 2 (Bottom Nav) | Menu 2 (Sidebar) | Cari, pilih bulan (`<select>`), filter jenis & dompet, edit/hapus, pagination 10/halaman, & Ekspor PDF/Excel |
| **Laporan & Anggaran** (`anggaran`) | Tab 3 (Bottom Nav) | Menu 3 (Sidebar) | Arus kas 3 bulan, *Tren Arus Kas* 3/6 bulan, batas 6 kategori (rekonsiliasi *real-time*), & modal Atur Anggaran |
| **Dompet & Rekening** (`dompet`) | Kartu di Beranda / Menu *Keuangan & Aset* di Akun | Menu 4 (Sidebar) | Total gabungan, sorotan dompet terpilih, Empty State, Lihat Mutasi, Pindah Saldo, & Tambah Dompet |
| **Target Tabungan** (`tabungan`) | Kartu di Beranda / Menu *Keuangan & Aset* di Akun | Menu 5 (Sidebar) & Kartu Beranda | Progres gabungan, Buat Target Baru (+ pilih ikon), & Setor Tabungan (+ chip nominal cepat) |
| **Akun & Pengaturan** (`akun`) | Tab 4 (Bottom Nav) | Footer Profil Sidebar | Profil (+ foto Google HD, pratinjau avatar, medali/lencana dinamis), Tema Tampilan (Sistem/Terang/Gelap), Edit Profil (nama & tanggal lahir), akses Dompet & Target (Mobile/Tablet), reset sandi 2 langkah (kondisional Email vs Google), status sinkronisasi, info legal & kontak, versi `v1.4.0`, & konfirmasi Keluar akun |

**Aturan Interaksi Shell (v1.2.0):**
- **Smart Bottom Navigation (4 Tab):** Navigasi bawah Mobile & Tablet menampilkan **Beranda · Transaksi · Anggaran · Akun**. Membuka sub-halaman seperti *Dompet & Rekening* atau *Target Tabungan* dari Beranda atau Akun mempertahankan konteks navigasi sebelumnya.
- **Klik Tab Aktif → Scroll Halus ke Atas:** Mengklik tab yang sedang aktif di *sidebar* kiri maupun *navigasi bawah* menggulirkan konten kembali ke `top: 0` secara mulus (`behavior: 'smooth'`, menghormati `prefers-reduced-motion`).
- **Klik Kartu Dompet di Beranda → Fokus Dompet:** Mengklik kartu di *Rekening & E-Wallet* pada *Beranda* langsung membuka halaman *Dompet & Rekening*, memilih, serta menyorot dompet tersebut beserta mutasinya.
- **Tombol Keluar Akun Terpusat:** Aksi *Keluar dari akun* berada di halaman **Akun** (diakses lewat Tab 4 di Mobile/Tablet atau klik kartu profil di footer *Sidebar* Desktop).
- **Isolasi Scroll Navigasi:** Menggulir vertikal di atas *sidebar* kiri (`.scrollbar-none overscroll-y-contain`) maupun *navigasi bawah* (`touch-none` + *listener* `wheel`/`touchmove` non-pasif) tidak menggeser konten utama.
- **Logo Sidebar Statis:** Blok ikon monogram `D` + **Dompetin** di *sidebar* kiri bersifat statis (bukan tautan klik).

---

## 2. Alur 1: Autentikasi Terpadu (Masuk, Daftar & Lupa Kata Sandi)

```text
[Pengguna Buka Dompetin (/)]
        │
        ├──► Sesi Firebase aktif ─────────────────────────────────────► [Beranda]
        │
        └──► Belum login ──► [Halaman Masuk & Daftar]
                                  │
       ┌──────────────────────────┼───────────────────────────┐
       ▼                          ▼                           ▼
  [Tab: Masuk]               [Tab: Daftar]         [Klik "Lupa kata sandi?"]
1. Isi Email & Sandi       1. Isi Nama, Tgl Lahir       │
2. Checkbox "Ingat sesi"      (opsional), Email, Sandi  ▼
   (default: tercentang)   2. Centang persetujuan  [State: Lupa Kata Sandi]
3. Klik "Masuk" / Google      Syarat & Ketentuan & 1. Isi email terdaftar
       │                      Kebijakan Privasi    2. Klik "Kirim tautan reset"
       │                   3. Klik "Buat akun"     3. Firebase kirim email reset
       │                   4. Init profil, budget, 4. State: "Tautan reset terkirim"
       │                      & dompet awal           (Kirim ulang / Kembali)
       │                          │                           │
       ├──► [Sukses] ─────────────┴──► [Beranda]              ▼
       │                                           [Atur sandi baru di email]
       └──► [Gagal / Belum centang]                           │
            └─► Pesan error inline Bahasa Indonesia;          ▼
                input email tetap terjaga                [Masuk]
```

---

## 3. Alur 2: Beranda & Privasi Saldo

1. Pengguna masuk ke **Beranda** dan melihat sapaan waktu dengan **nama lengkap** (`Selamat pagi/siang/sore/malam, <Nama Lengkap>`) di mobile/tablet serta ringkasan **Total Saldo Bersih**, **Pemasukan**, **Pengeluaran**, **Dompet**, **Transaksi Terbaru**, **Batas Belanja Bulanan**, dan **Target Tabungan**.
2. **Toggle Privasi (Ikon Mata):** Mengklik tombol ikon mata menyembunyikan/menampilkan seluruh nominal sensitif pada halaman **Beranda** (`Rp ••••••`, disimpan di `localStorage` dengan key `dompetin_hide_balances`).
3. Pengguna dapat memfilter transaksi terbaru (*Semua*, *Pengeluaran*, *Pemasukan*), mengetuk salah satu dompet untuk langsung menyorot mutasinya di *Dompet & Rekening*, membuka modal setoran cepat **+ Tambah tabungan**, atau mengetuk **Catat transaksi**.

---

## 4. Alur 3: Catat Transaksi Cepat (*Target: < 5 Detik*)

```text
[Klik "Catat transaksi"] ──► [Halaman Fokus Catat Transaksi]
                                     │
   1. Pilih Jenis: [Pengeluaran] (default) / [Pemasukan]
      └─► Pilihan kategori otomatis menyesuaikan jenis terpilih
   2. Isi Nominal: Ketik angka ATAU ketuk chip cepat (+10rb, +25rb, +50rb, +100rb)
   3. Pilih Dompet (sumber/tujuan, ikon seragam smartphone untuk E-Wallet) + Kategori + Waktu (Hari ini / Kemarin) + Catatan
   4. Cek pratinjau di kartu [Ringkasan Transaksi] (dampak saldo dompet)
                                     │
                          [Klik "Simpan transaksi"]
                                     │
              ┌──────────────────────┴──────────────────────┐
              ▼                                             ▼
    [Nominal ≤ 0 / Dompet kosong]                  [Input Valid]
    Fokus otomatis ke kolom terkait +              [Firestore runTransaction]
    tampilkan peringatan inline                    1. Simpan ke `transactions`
                                                   2. Update `wallets/{id}.balance`
                                                   3. Update `budgets/{YYYY-MM}`
                                                            │
                                                            ▼
                                                   [Toast "Transaksi tersimpan."]
                                                   Sinkron real-time ke semua layar
```

---

## 5. Alur 4: Riwayat Transaksi, Koreksi Data & Ekspor Rekap (PDF / Excel)

1. Pengguna membuka **Riwayat Transaksi** yang memuat **10 transaksi terbaru** pada bulan terpilih (`<select>` 6 bulan terakhir) secara *real-time*, dikelompokkan berdasarkan tanggal (*Hari ini*, *Kemarin*, *tanggal*). Jika masih ada data lama, tombol **Muat lebih banyak** mengambil 10 transaksi berikutnya lewat *cursor* `startAfter`.
2. **Pencarian & Filter:** Pengguna dapat mencari berdasarkan catatan/kategori/dompet, memilih bulan, memfilter berdasarkan jenis (**Semua**, **Pengeluaran**, **Pemasukan**), serta memfilter berdasarkan **Dompet** tertentu. Ringkasan periode (*Total Pemasukan*, *Total Pengeluaran*, *Selisih Bersih*) dihitung *real-time* dari koleksi `transactions` disertai *auto-heal*.
3. **Edit / Hapus Transaksi:** Mengetuk baris transaksi membuka modal detail untuk mengubah nominal/dompet/kategori/catatan atau menghapus transaksi. Perubahan dijalankan melalui `runTransaction` agar saldo dompet dan anggaran bulan lama maupun baru tetap sinkron.
4. **Ekspor Rekap Transaksi:**
   - Klik **Ekspor rekap** (atau ikon unduh di mobile) → modal pilih format terbuka (**PDF** atau **Excel `.xlsx`**).
   - **Pilih PDF:** Mengatur `document.title` ke `Dompetin Rekap <Bulan Tahun>`, memanggil `window.print()`, dan merender `PrintableRecapReport` (A4 portrait tanpa margin URL browser, kop resmi berlogo monogram `D`, zona waktu `WIB`/`WITA`/`WIT`, 3 kartu KPI, arus per dompet, tabel 6 kolom, subtotal, dan footer `Halaman 1 dari 1`).
   - **Pilih Excel (`.xlsx`):** Memuat `write-excel-file/browser` secara dinamis, merender `/favicon.svg` ke PNG, dan mengunduh **`Dompetin Rekap <Bulan Tahun>.xlsx`** dengan 3 sheet (`Transaksi`, `Ringkasan Kategori`, `Saldo Dompet`) beserta AutoFilter dan formula aktif.

---

## 6. Alur 5: Laporan & Evaluasi Anggaran

1. Pengguna membuka **Laporan & Anggaran** yang berlangganan 6 bulan anggaran dan transaksi 6 bulan terakhir secara paralel untuk rekonsiliasi *real-time* + *auto-heal*.
2. Memilih chip periode 3 bulan terakhir (**Des 2026**, **Nov 2026**, **Okt 2026**) sehingga tampilan berpindah instan **tanpa kedipan** (*zero-flicker*).
3. Melihat kartu **Selisih Arus Kas**, **Total Anggaran**, serta grafik **Tren Arus Kas** dengan pilihan rentang **3 Bulan** atau **6 Bulan** (dilengkapi *Empty State* ramah pengguna baru bila belum ada data).
4. Memantau **Anggaran Per Kategori** (`Makanan`, `Belanja`, `Transport`, `Minuman`, `Tagihan`, `Lainnya`):
   - `< 85%`: *Aman* (hijau zamrud).
   - `85% – 99%`: *Mendekati batas* (amber hangat).
   - `≥ 100%`: *Melewati batas* (merah tegas; pencatatan tetap diizinkan).
5. Klik **Atur anggaran** untuk membuka modal **Atur Batas Anggaran** dan menyimpan batas baru per kategori secara atomik.

---

## 7. Alur 6: Dompet, Mutasi, Pindah Saldo & Target Tabungan

### Dompet & Rekening
1. **Kondisi Kosong (Pengguna Baru):** Jika `0 Dompet` (`Rp 0`), sistem menampilkan kartu *Empty State* dengan tombol **Tambah dompet pertama** dan menonaktifkan tombol **Pindah saldo**.
2. **Tambah Dompet:** Klik **Tambah dompet** → isi nama akun, tipe (*Rekening Bank*, *E-Wallet*, *Uang Tunai*), nomor/label opsional, dan saldo awal.
3. **Pindah Saldo (Transfer Internal):** Klik **Pindah saldo** → pilih *Dompet Asal*, *Dompet Tujuan* (`asal ≠ tujuan`), dan *Nominal* (`≤ saldo asal`). Saldo kedua dompet diperbarui atomik dan transaksi bertipe `transfer` **tidak memengaruhi** total pemasukan/pengeluaran bulanan.
4. **Lihat Mutasi & Fokus Dompet:** Di Mobile/Tablet klik **Lihat mutasi** pada kartu dompet untuk membuka modal 15 transaksi terakhir dompet; di Desktop klik dompet di panel kiri untuk melihat mutasi di panel kanan serta tautan *Lihat semua di Riwayat Transaksi* dengan filter `walletId` aktif.

### Target Tabungan
1. Buka **Target Tabungan** (atau ketuk **+ Tambah tabungan** pada kartu target prioritas di **Beranda**).
2. **Tambah Tabungan:** Isi nominal setoran (atau pilih chip `+100rb`, `+250rb`, `+500rb`, `+1jt`, `Lunasi sisa`) & pilih **Sumber Dompet** → saldo dompet berkurang dan `currentAmount` target bertambah dalam satu `runTransaction`.
3. **Buat Target Baru:** Klik **Buat target baru** → isi nama target, target nominal, perkiraan tenggat, dan pilih salah satu dari 6 ikon kategori target.

---

## 8. Alur 7: Akun, Keamanan (Email vs Google) & Sinkronisasi Offline

### Halaman Akun & Pengaturan
1. Pengguna membuka **Akun** melalui Tab 4 navigasi bawah (Mobile/Tablet) atau mengklik profil pengguna (dengan avatar mini yang tersinkronisasi) di footer sidebar kiri (Desktop).
2. **Ubah Nama & Tanggal Lahir:** Pengguna dapat mengubah *Nama lengkap* dan mengisi/memperbarui *Tanggal lahir* opsional (`birthDate`), lalu menekan **Simpan** / **Simpan perubahan** untuk memperbarui profil di seluruh akun.
3. **Tema Avatar & Lencana Otomatis:** Avatar di halaman **Akun** dan *sidebar* desktop otomatis menampilkan ornamen medali sesuai prioritas tanggal kalender lokal (`Happy Birthday` → `Idulfitri` → `Hari Natal` → `Tahun Baru` dinamis → `17 Agustus` → `Developer` / Standar) dan berganti tepat pukul `00:00` WIB/WITA/WIT.
4. **Keamanan Kondisional (Email vs Google):**
   - Jika login dengan **Email & Sandi**, lencana profil menampilkan ikon `mail` (**Email & Kata Sandi** / **Email & Sandi**) dan tombol **Atur Ulang Kata Sandi** tersedia untuk mengirim tautan reset ke email terdaftar.
   - Jika login dengan **Google**, kata sandi dikelola oleh Google sehingga lencana menampilkan ikon **Google** dan opsi **Atur Ulang Kata Sandi** disembunyikan (atau berstatus non-klik).
5. **Akses Keuangan & Keluar Akun:** Di Mobile/Tablet, pengguna dapat membuka *Dompet & Rekening* atau *Target Tabungan* dari bagian *Keuangan & Aset*. Tombol **Keluar dari akun** berada di bagian bawah halaman Akun.

### Alur Simpan Offline → Sinkronisasi Firebase
1. Saat koneksi internet terputus (*offline*), pengguna tetap dapat mencatat transaksi, menambah dompet, atau melakukan pembaruan lainnya seperti biasa.
2. Data baru disimpan sementara di **penyimpanan lokal** perangkat secara senyap di latar belakang (tanpa penghitung antrean menunggu di antarmuka).
3. Begitu koneksi internet kembali aktif (*online*), sistem otomatis mengirim data lokal tersebut ke **Firebase (Cloud Firestore)** dan menghapus salinan antrean lokal setelah tersimpan aman.
