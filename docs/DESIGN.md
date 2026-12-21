# Design System Documentation — Dompetin

> **Tema Visual:** *Crisp Emerald* — Sistem desain untuk **Dompetin** (*Web Application Dashboard* pengelolaan keuangan pribadi) yang minimalis, hangat, tenang, dan konsisten mulai dari tampilan Mobile, Tablet, Desktop, hingga dokumen hasil ekspor **PDF** dan **Excel (`.xlsx`)**.

| Token Sistem | Nilai Standar |
| :--- | :--- |
| **Gaya Visual** | Minimalism & Warm Tactile |
| **Logo Resmi** | `public/favicon.svg` via `DompetinLogoIcon` (tanpa border/pembulatan tambahan) |
| **Warna Utama** | Emerald Deep (`#005F49`) & Warm Amber (`#904D00` / `#FE932C`) |
| **Latar Dasar** | Soft Mint Surface (`#F6FAF6`) & Pure Card (`#FFFFFF`) |
| **Tipografi** | Plus Jakarta Sans (`600;700`) • Instrument Sans (`400;500;600;700`) • Spline Sans Mono (`500;600`) |
| **Ikonografi** | Material Symbols Outlined (`16px`–`24px`, terbungkus di `@layer components`) |

---

## 1. Filosofi & Prinsip Desain
1. **Tenang & Bebas Intimidasi:** Ruang putih yang lega dengan palet hijau zamrud lembut membuat pemantauan keuangan harian terasa nyaman.
2. **Hierarki Angka yang Jelas:** Seluruh nominal Rupiah memakai `tabular-nums` dan *monospace* pada kartu/tabel sehingga kolom angka selalu sejajar vertikal.
3. **Responsif Penuh & Proporsional:** Tata letak melebar penuh mengikuti ukuran layar Mobile, Tablet, hingga Desktop, dengan penyesuaian khusus pada `1024px–1279px` (`lg:`) dan batas atas nyaman `max-w-[1440px]` untuk monitor *ultrawide*.
4. **Identitas Terpadu hingga Dokumen Ekspor:** File PDF dan workbook Excel `.xlsx` hasil ekspor memakai palet `#005F49`, `#F0F5F0`, `#F6FAF6`, `#D9E5DE`, `#BA1A1A`, serta ikon resmi `favicon.svg` yang sama dengan aplikasi web.

---

## 2. Palet Warna Semantik (*Crisp Emerald*)

Token warna didefinisikan menggunakan CSS custom properties RGB di `src/index.css` dan diakses melalui kelas semantik Tailwind (`bg-primary`, `text-on-surface`, `bg-surface-container-lowest`, dst.).

### Mode Terang (*Light Mode — Default*)
| Peran | Kelas Tailwind Semantik | Kode Hex | Penggunaan |
| :--- | :--- | :--- | :--- |
| **Primary** | `bg-primary` / `text-primary` | `#005F49` | Tombol utama, kartu hero saldo, pemasukan, tab aktif, header tabel ekspor |
| **Primary Container** | `bg-primary-container` | `#0D7A5F` | Status *hover* tombol utama, badge di atas kartu hero |
| **Secondary** | `text-secondary` / `bg-secondary-container` | `#904D00` / `#FE932C` | Progres target tabungan, peringatan mendekati batas (`≥ 85%`) |
| **Error** | `text-error` / `bg-error-container` | `#BA1A1A` / `#FFDAD6` | Pengeluaran, validasi gagal, batas anggaran terlampaui (`≥ 100%`) |
| **Surface** | `bg-surface` | `#F6FAF6` | Latar belakang utama kanvas aplikasi |
| **Surface Card** | `bg-surface-container-lowest` | `#FFFFFF` | Kartu konten utama (saldo, transaksi, dompet, formulir, modal) |
| **Surface Low** | `bg-surface-container-low` | `#F0F5F0` | Kolom input, chip non-aktif, latar ikon kategori, strip ringkasan ekspor |
| **Surface Variant** | `bg-surface-variant` | `#D9E5DE` | Latar tab/menu aktif, latar ikon pemasukan, baris total bersih Excel |
| **On Surface** | `text-on-surface` / `text-on-surface-variant` | `#181D1A` / `#3E4944` | Teks utama dan teks sekunder (memenuhi kontras WCAG AA) |
| **Outline Variant** | `border-outline-variant` | `#BDC9C2` | Garis pemisah halus antar baris & tepi kartu (`30%`–`60%` opacity) |

*(Variabel tema gelap juga tersedia di `tailwind.config.js` & `src/index.css` dengan permukaan `#101412` dan primary `#7CD8B8`.)*

---

## 3. Sistem Tipografi

| Peran Font | Keluarga Font | Token Tailwind | Ukuran / Berat | Penggunaan |
| :--- | :--- | :--- | :--- | :--- |
| **Display** | Plus Jakarta Sans | `text-display-lg` / `mobile` | `40px` Bold (`30px` Mobile) | Total Saldo Bersih & input nominal hero |
| **Headline** | Plus Jakarta Sans | `text-headline-lg` / `md` | `24px` Bold / `20px` SemiBold | Judul halaman & judul kartu utama |
| **Title** | Plus Jakarta Sans | `text-title-md` | `16px` SemiBold | Judul bagian & nama kartu |
| **Body** | Instrument Sans | `text-body-lg` / `md` | `16px` / `14px` Regular | Deskripsi, subjudul, dan teks input |
| **Label** | Instrument Sans | `text-label-lg` / `sm` | `14px` SemiBold / `12px` Medium | Label tombol, badge status, metadata |
| **Mono** | Spline Sans Mono | `text-mono-lg` / `md` | `16px` SemiBold / `14px` Medium | Nominal Rupiah pada kartu & daftar transaksi |

---

## 4. Tata Letak Responsif, Spacing & Bentuk

### Breakpoint & Perilaku Layout
| Perangkat | Rentang Lebar | Navigasi | Kontainer & Pola Grid |
| :--- | :--- | :--- | :--- |
| **Mobile** | `< 640px` | Bottom Navigation 4 tab (*scroll-locked*) | `w-full px-page-margin (20px) pt-4 pb-24`, 1 kolom |
| **Tablet** | `640px–1023px` | Bottom Navigation 4 tab (*scroll-locked*) | `w-full sm:px-6 sm:pt-5 pb-24`, grid 12 kolom (`7 + 5` di Beranda) |
| **Desktop Compact** | `1024px–1279px` (`lg:`) | Fixed Left Sidebar `240px` (5 menu) | `w-full lg:px-8 lg:py-6`, Beranda Hero `5 + 7(grid-cols-2)`, kartu `lg:p-5` |
| **Desktop Luas & Ultrawide** | `≥ 1280px` (`xl:`) | Fixed Left Sidebar `240px` (5 menu) | `max-w-[1440px] mx-auto lg:px-8 lg:py-6`, Beranda Hero `6 + 3 + 3`, kartu `xl:p-6` |

### Skala Jarak, Radius & Motion
- **Spacing:** `gutter-xs (4px)`, `gutter-sm (8px)`, `gutter-md (16px)`, `gutter-lg (24px)`, `gutter-xl (32px)`, `page-margin (20px)`.
- **Border Radius:** Kartu utama `rounded-xl (20px)`, tombol & input `rounded-md (12px)`, badge/chip/progress bar `rounded-full (9999px)`.
- **Motion:** Perubahan status `120ms ease-out`; masuk permukaan `220ms cubic-bezier(0.2, 0, 0, 1)`; keluar `150ms`. Menghormati `prefers-reduced-motion`.

---

## 5. Katalog Komponen & Template Ekspor
1. **Button:** *Primary* (`Catat transaksi`), *Secondary* (`Lanjutkan dengan Google`, `Pindah saldo`, `Ekspor rekap`), *Icon Button* (ikon mata privasi saldo bersih, tombol keluar, kembali), dan *Button with Icon*.
2. **Card:** *Hero Primary Card* (Total Saldo Bersih dengan toggle privasi khusus box hero), *Elevated Summary Card*, *Action Card* (Target Tabungan & Dompet), *Empty State Card* (Dompet Kosong & Tren Arus Kas Kosong), dan *Form/Summary Card* (`Ringkasan Transaksi` di Catat Transaksi).
3. **Chip:** *Filter Chip* (*Semua*, *Pengeluaran*, *Pemasukan*), *Period Chip* (*Des 2026*, *Nov 2026*, *Okt 2026*), *Trend Range Toggle* (*3 Bulan* / *6 Bulan*), dan *Quick Nominal Chip* (`+10rb`..`+100rb`).
4. **List (`TransactionRow`):** Baris transaksi kronologis dengan ikon kategori, dompet/tujuan transfer, jam, serta nominal rata kanan (`tabular-nums`).
5. **Modal & Sheet (`ModalDialog`):** Menggunakan elemen HTML `<dialog>` native dengan `overscroll-behavior: contain` dan backdrop blur—tampil sebagai *Bottom Sheet* penuh (`max-sm:max-w-full`) di Mobile dan dialog terpusat di Tablet/Desktop.
6. **Template Ekspor PDF (`PrintableRecapReport`) & Excel (`exportRecap.ts`):**
   - **PDF:** A4 portrait tanpa margin browser (`@page { margin: 0 }`), aksen atas `#005F49`, kop berlogo + badge `REKAP RESMI`, kotak metadata kanan berzona waktu (`WIB`/`WITA`/`WIT`), 3 kartu ringkasan arus kas, grid arus per dompet, tabel 6 kolom bergaris pemisah vertikal dengan header rata tengah `font-bold`, subtotal, dan *footer* penuh di bawah halaman (`Dompetin - Pengelolaan Keuangan Pribadi` | `Halaman 1 dari 1`).
   - **Excel (`.xlsx`):** Workbook 3 sheet (`Transaksi`, `Ringkasan Kategori`, `Saldo Dompet`) dengan ikon `favicon.svg` di `A1`, AutoFilter di baris header, padding teks `indent: 1`, warna sel semantik, dan formula aktif (`SUMIF`, `SUM`, `=C-D`, `=D/C`).

---

## 6. Strategi Konten & Penulisan (*Voice & Tone*)
- **Bahasa:** Bahasa Indonesia alami yang hangat dan bebas istilah akuntansi rumit.
- **Format Angka:** Pemisah titik ribuan dan penanda arah arus kas (`+Rp 9.500.000`, `-Rp 28.000`, `Rp 18.450.000`, serta `+Rp 0` pada kartu *Selisih Bersih (Seimbang)* di PDF).
- **Format Tanggal:** Ringkas dan kontekstual (*Hari ini*, *Kemarin*, *21 Des 2026*, dan `YYYY-MM-DD` pada sheet Excel untuk kemudahan pengurutan).
