---
name: "Dompetin - Crisp Emerald"
description: "Sistem desain modern, bersih, dan ramah untuk aplikasi pencatatan keuangan pribadi Dompetin (v1.4.0) di perangkat mobile, tablet, desktop (Mode Terang Crisp Emerald & Mode Gelap Midnight Slate & Mint), serta output ekspor PDF dan Excel."
---

## Overview

Dompetin dirancang untuk membuat pencatatan keuangan pribadi terasa ringan, tenang, dan terkendali. Alih-alih tampilan perbankan yang kaku atau tabel akuntansi yang padat, sistem ini memadukan gaya **Minimalism** dan **Warm Tactile**: ruang putih yang lega, kartu bersudut lembut dengan bayangan halus, serta hierarki angka yang langsung terbaca dalam satu lirikan.

Target penggunanya adalah mahasiswa (usia 18+) maupun pekerja muda di Indonesia yang ingin mencatat pemasukan dan pengeluaran harian di bawah 5 detik, memantau rekening bank, e-wallet, dan uang tunai sekaligus, serta menjaga batas anggaran dan target tabungan tanpa merasa terbebani.

## Brand Identity & Logo (v1.2.0)

- **Logo Resmi Monogram `D`:** Menggunakan aset vektor tunggal `public/favicon.svg` (`images/logo_dompetin_mark.svg` di proyek Stitch) berbentuk monogram `D` hijau zamrud (`#006B4E` / `#005A41` / `#005C43` / `#003E2D`) dengan aksen koin dan kancing amber (`#F7941D`), dirender melalui komponen `DompetinLogoIcon` (`src/components/DompetinLogo.tsx`) tanpa border atau tambahan `rounded-*` CSS agar bentuk aslinya selalu konsisten.
- **Wadah Kontras Panel Gelap:** Pada panel hijau tua (`#005F49`) di halaman *Masuk & Daftar* (Tablet & Desktop), logo ditempatkan dalam wadah putih bersih (`bg-surface-container-lowest rounded-md p-1.5`) agar kontras tetap jelas.
- **Konsistensi Lintas Permukaan & Ekspor:** Aset logo yang sama digunakan pada tab browser (`favicon.ico`, `favicon.svg`, `apple-touch-icon.png`, `icon-192.png`, `icon-512.png`, `og-image.png`), halaman *Masuk & Daftar*, header mobile/tablet, sidebar desktop, kop dokumen **Ekspor PDF A4**, dan disematkan sebagai PNG `128×128` pada kop sheet `Transaksi` di **Ekspor Excel (`.xlsx`)**.

## Colors

Palet **Crisp Emerald** didefinisikan melalui CSS custom properties di `src/index.css` dan dipetakan ke kelas semantik Tailwind di `tailwind.config.js`:

- **Primary (`#005F49`):** Hijau zamrud dalam untuk tombol aksi utama, kartu hero saldo, pemasukan, status tab aktif, header tabel ekspor, dan aksen dokumen PDF/Excel.
- **Secondary / Amber (`#904D00` / `#FE932C`):** Amber hangat untuk progres target tabungan dan peringatan anggaran mendekati batas (`≥ 85%`).
- **Error (`#BA1A1A` / `#FFDAD6`):** Merah tegas untuk pengeluaran, validasi gagal, dan status melewati batas anggaran (`≥ 100%`).
- **Surface Hierarchy:** Kanvas `#F6FAF6`, kartu putih `#FFFFFF`, latar input/chip `#F0F5F0`, dan aksen permukaan aktif `#D9E5DE`.

```yaml
colors:
  success: "#006C53"
  on-success: "#FFFFFF"
  warning: "#B56100"
  on-warning: "#060606"
  light:
    primary: "#005F49"
    on-primary: "#FFFFFF"
    primary-container: "#0D7A5F"
    on-primary-container: "#A8FFDF"
    secondary: "#904D00"
    on-secondary: "#FFFFFF"
    secondary-container: "#FE932C"
    on-secondary-container: "#572D00"
    tertiary: "#873D33"
    on-tertiary: "#FFFFFF"
    tertiary-container: "#A55449"
    on-tertiary-container: "#FFE9E5"
    error: "#BA1A1A"
    on-error: "#FFFFFF"
    error-container: "#FFDAD6"
    on-error-container: "#93000A"
    background: "#F6FAF6"
    on-background: "#181D1A"
    surface: "#F6FAF6"
    surface-dim: "#D7DBD7"
    surface-bright: "#F6FAF6"
    surface-container-lowest: "#FFFFFF"
    surface-container-low: "#F0F5F0"
    surface-container: "#EBEFEB"
    surface-container-high: "#E5E9E5"
    surface-container-highest: "#DFE4DF"
    on-surface: "#181D1A"
    surface-variant: "#D9E5DE"
    on-surface-variant: "#3E4944"
    outline: "#6E7A74"
    outline-variant: "#BDC9C2"
    inverse-surface: "#2D312F"
    inverse-on-surface: "#EEF2EE"
    inverse-primary: "#7CD8B8"
  dark:
    primary: "#7CD8B8"
    on-primary: "#00382A"
    primary-container: "#0D7A5F"
    on-primary-container: "#A8FFDF"
    secondary: "#FFB77D"
    on-secondary: "#4D2600"
    secondary-container: "#D97707"
    on-secondary-container: "#2E1500"
    tertiary: "#FFB4A9"
    on-tertiary: "#5A1B14"
    tertiary-container: "#A55449"
    on-tertiary-container: "#FFE9E5"
    error: "#FFB4AB"
    on-error: "#690005"
    error-container: "#93000A"
    on-error-container: "#FFDAD6"
    background: "#101412"
    on-background: "#DFE4DF"
    surface: "#101412"
    surface-dim: "#101412"
    surface-bright: "#353A38"
    surface-container-lowest: "#0A0F0D"
    surface-container-low: "#181D1A"
    surface-container: "#1C211E"
    surface-container-high: "#262B29"
    surface-container-highest: "#313633"
    on-surface: "#DFE4DF"
    surface-variant: "#3E4944"
    on-surface-variant: "#BDC9C2"
    outline: "#88938D"
    outline-variant: "#3E4944"
    inverse-surface: "#DFE4DF"
    inverse-on-surface: "#2D312F"
    inverse-primary: "#006C53"
```

## Typography

Sistem tipografi dimuat secara lokal via `@font-face` (`public/fonts/*.woff2`) di `src/index.css`:
- **Plus Jakarta Sans** (`600;700`) untuk judul halaman, judul kartu, dan nominal saldo utama (`font-display`).
- **Instrument Sans** (`400;500;600;700`) untuk teks isi, label antarmuka, tombol, serta header tabel ekspor PDF (`font-sans`).
- **Spline Sans Mono** (`500;600`) untuk nominal transaksi dan angka perbandingan dengan `tabular-nums` (`font-mono`).

```yaml
typography:
  display-lg:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 40px
    fontWeight: 700
    lineHeight: 48px
    letterSpacing: -0.75px
  display-lg-mobile:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 30px
    fontWeight: 700
    lineHeight: 36px
    letterSpacing: -0.5px
  headline-lg:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 24px
    fontWeight: 700
    lineHeight: 32px
    letterSpacing: -0.25px
  headline-md:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 20px
    fontWeight: 600
    lineHeight: 28px
    letterSpacing: -0.15px
  title-md:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Instrument Sans"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  body-md:
    fontFamily: "Instrument Sans"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Instrument Sans"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0.1px
  label-sm:
    fontFamily: "Instrument Sans"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0.2px
  mono-lg:
    fontFamily: "Spline Sans Mono"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: -0.2px
  mono-md:
    fontFamily: "Spline Sans Mono"
    fontSize: 14px
    fontWeight: 500
    lineHeight: 20px
    letterSpacing: 0px
```

## Layout, Breakpoints, Navigation & Spacing

Dompetin menerapkan pendekatan **Fluid Responsive + Ultrawide Cap** dengan skala kelipatan 4px/8px:

- **Mobile (`< 640px`):** Melebar penuh 100% mengikuti lebar perangkat dengan `px-page-margin` (`20px`), `pt-4 pb-24`, grid 1 kolom, dan *Fixed Bottom Navigation* 4 tab yang terkunci dari *scroll chaining*.
- **Tablet (`640px–1023px`):** Melebar penuh dengan `sm:px-6 sm:pt-5 pb-24`, grid 12 kolom (contoh Beranda: Hero `7/12` + kartu Pemasukan/Pengeluaran bertumpuk `5/12`), dan *Bottom Navigation* 4 tab.
- **Navigasi Bawah Cerdas (v1.1.0):** Status aktif tab navigasi bawah sebelumnya tetap menyala saat membuka sub-halaman *Target Tabungan*; mengetuk ulang tab yang sedang aktif akan menggulir halaman ke atas secara mulus (*smooth scroll-to-top*).
- **Desktop Compact (`1024px–1279px`, `lg:`):** *Fixed Left Sidebar* `240px` (5 menu + blok profil pengguna beravatar tersinkron klik → *Akun*) + area konten melebar penuh dengan `lg:px-8 lg:py-6`. Khusus baris ringkasan Beranda memakai proporsi adaptif `5/12` (Hero) + `7/12` (`grid-cols-2` untuk Pemasukan & Pengeluaran) dan padding kartu `lg:p-5`.
- **Desktop Luas & Ultrawide (`≥ 1280px`, `xl:`):** Proporsi Hero Beranda kembali ke `6 + 3 + 3` (`xl:p-6`), dengan batas atas nyaman **`max-w-[1440px]`** (`mx-auto`) untuk monitor *ultrawide*.
- **Ikonografi Seragam:** Seluruh dompet bertipe E-Wallet menggunakan ikon `smartphone`, Rekening Bank menggunakan `account_balance`, dan Uang Tunai menggunakan `payments`.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 32px
  page-margin: 20px
```

## Elevation, Depth & Shapes

- **Tonal Layers & Ambient Shadows:** Permukaan dasar `#F6FAF6`, kartu utama `#FFFFFF` dengan border halus `outline-variant/40` dan bayangan `shadow-ambient` (`0 4px 20px -2px rgba(0, 56, 42, 0.05)`). Modal dan *toast* memakai `shadow-floating` (`0 16px 40px -8px rgba(0, 38, 28, 0.18)`).
- **Border Radius:** Kartu utama `rounded-xl` (`20px`), tombol & input `rounded-md` (`12px`), dialog mobile `rounded-t-xl`, lencana/chip/progress bar `rounded-full` (`9999px`).

```yaml
rounded:
  sm: 6px
  DEFAULT: 10px
  md: 12px
  lg: 16px
  xl: 20px
  full: 9999px
```

## Motion, Scrollbar, Scroll & Print Rules

- **Transisi:** Perubahan status interaktif `120ms ease-out`, masuk permukaan/progress `220ms cubic-bezier(0.2, 0, 0, 1)`, keluar `150ms cubic-bezier(0.3, 0, 1, 1)`. Otomatis dinonaktifkan saat `@media (prefers-reduced-motion: reduce)`.
- **Custom Scrollbar Crisp Emerald (v1.1.0):** Menggunakan `scrollbar-color: var(--scrollbar-thumb) var(--scrollbar-track)` (`#0D7A5F` / `#F0F5F0`) dan `scrollbar-width: thin` pada kontainer gulir (`src/index.css`) dengan dukungan mode kontras tinggi (`prefers-contrast: more` → `#002E22` / `#FFFFFF`), serta `.scrollbar-none` pada sidebar kiri. Pada kanvas mockup HTML statis di Stitch, scrollbar `html` disembunyikan agar presentasi artboard bersih.
- **Scroll Isolation:** Sidebar kiri menggunakan `.scrollbar-none overflow-y-auto overscroll-y-contain`; navigasi bawah menggunakan `touch-none overscroll-y-contain` + *listener* non-pasif `wheel`/`touchmove`; `<dialog:modal>` menerapkan `overscroll-behavior: contain`.
- **Ikon SVG Inline:** `Icon` (`src/components/Icon.tsx`) merender Material Symbols Outlined & Filled langsung sebagai `<svg>` inline dari peta path di `src/components/materialSymbolIcons.ts` (`@material-symbols/svg-400`), tanpa memuat file font `.woff2` terpisah sehingga utilitas ukuran/visibilitas Tailwind langsung berlaku dan bebas *cache* font lama.
- **Media Print (`@media print`):** `@page { size: A4 portrait; margin: 0; }` dengan `print-color-adjust: exact` sehingga ekspor PDF bebas dari header/footer URL browser dan merender warna *Crisp Emerald* secara akurat.

```yaml
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 220ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

- **Nada bicara:** Hangat, ringkas, dan suportif dalam Bahasa Indonesia alami (termasuk *Syarat & Ketentuan* serta *Kebijakan Privasi*). Hindari istilah akuntansi teknis (gunakan *Pemasukan*, *Pengeluaran*, *Saldo*, *Anggaran*, *Target Tabungan*).
- **Pemisah Judul Halaman:** Seluruh judul tab browser memakai tanda hubung standar `-` (contoh: `Beranda - Dompetin`).
- **Sapaan Personal:** Header mobile/tablet Beranda menampilkan sapaan berdasarkan waktu lokal (*Selamat pagi/siang/sore/malam*) diikuti **nama lengkap** pengguna.
- **Format Angka & Waktu:** Pemisah titik ribuan (`Rp 18.450.000`, `+Rp 9.500.000`, `-Rp 28.000`, serta `+Rp 0` pada kartu *Selisih Bersih (Seimbang)* di PDF), tanggal relatif (*Hari ini*, *Kemarin*, *21 Des 2026*), dan zona waktu Indonesia (`WIB`/`WITA`/`WIT`) pada metadata ekspor PDF.

## Components (Implementasi Aktual di `src/components/`)

| Komponen | File | Fungsi Utama |
| :--- | :--- | :--- |
| **AppShell** | `src/components/AppShell.tsx` | Shell responsif (Sidebar desktop 240px dengan profil avatar tersinkron klik ke Akun, Bottom Nav 4 tab **Beranda · Transaksi · Anggaran · Akun**, *smooth scroll to top* tab aktif, banner *offline*, & *ToastViewport*) |
| **UserAvatar & AvatarThemeBadge** | `src/components/UserAvatar.tsx` | Render avatar lingkaran / medali emas 3D beserta 6 ornamen tematik (*Developer*, *Happy Birthday*, *Idulfitri*, *Natal*, *Tahun Baru* dinamis, *17 Agustus*) dalam ukuran `sm`/`md`/`lg` |
| **DompetinLogoIcon** | `src/components/DompetinLogo.tsx` | Render logo resmi monogram `D` (`/favicon.svg`) tanpa pembulatan atau border tambahan |
| **Icon** | `src/components/Icon.tsx` | Merender SVG inline Material Symbols (Outlined & Filled) dari `materialSymbolIcons.ts` dengan dukungan `size` & aksesibilitas |
| **ModalDialog** | `src/components/ModalDialog.tsx` | Modal berbasis elemen native `<dialog>` (*Bottom Sheet* penuh `max-sm:max-w-full` di mobile, dialog terpusat di tablet/desktop) |
| **TransactionRow** | `src/components/TransactionRow.tsx` | Baris mutasi transaksi konsisten dengan ikon kategori, dompet, waktu, dan nominal `tabular-nums` |
| **GoalDepositModal** | `src/components/GoalDepositModal.tsx` | Modal setoran cepat ke target tabungan (chip `+100rb`..`+1jt` & `Lunasi sisa`, dipakai di Beranda & Target Tabungan) |
| **PrintableRecapReport** | `src/components/PrintableRecapReport.tsx` | Dokumen rekap A4 PDF (*Top Accent Bar*, kop resmi, 3 KPI card, arus per dompet, tabel 6 kolom, subtotal, footer `Halaman 1 dari 1`) |
| **DataStateViews** | `src/components/DataStateViews.tsx` | Kartu kondisi kosong (`EmptyStateCard`) dan kondisi gagal muat dengan tombol coba ulang (`ErrorStateCard`) |
