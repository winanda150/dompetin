# 📋 Catatan Perubahan (Changelog)

> Seluruh perubahan penting pada aplikasi web **[Dompetin](https://dompetinn.vercel.app/)** dicatat dalam dokumen ini mengacu pada standar [Keep a Changelog](https://keepachangelog.com/id-ID/1.1.0/) dan [Semantic Versioning](https://semver.org/).

---

## [1.0.0] - 2026-12-22

Rilis produksi resmi aplikasi web **Dompetin** dengan tema **Crisp Emerald** dan sinkronisasi *real-time* lintas perangkat.

### ✨ Fitur Utama
- **Autentikasi & Sesi Aman:** Login Email/Kata Sandi, Google Sign-In, *Ingat Sesi Saya*, serta alur Lupa Kata Sandi dan modal legal (*Terms of Service & Privacy Policy*).
- **7 Halaman SPA Terpadu (`/`):** `Beranda`, `CatatTransaksi`, `RiwayatTransaksi`, `LaporanAnggaran`, `DompetRekening`, `TargetTabungan`, dan `MasukDaftar`.
- **Cloud Firestore Real-Time & Offline-First:** Isolasi data per akun (`users/{uid}`), operasi saldo atomik (`runTransaction`), dan cache lokal multi-tab.
- **Ekspor Dokumen Lengkap:** Cetak/ekspor rekap **PDF A4** siap cetak (`@media print`) dan workbook **Excel (`.xlsx`)** 3 sheet dengan formula `SUM`/`SUMIF`.
- **Mode Privasi Saldo:** Tombol sembunyikan nominal pada ringkasan saldo di halaman Beranda.

### 🎨 Peningkatan Antarmuka & Performa
- Optimasi skor Lighthouse, *self-hosted fonts* (`Instrument Sans`, `Plus Jakarta Sans`, `Spline Sans Mono`, `Material Symbols Outlined`), serta pemisahan *chunk* Firebase & React di Vite.
- Penambahan metadata SEO lengkap, `robots.txt`, `sitemap.xml`, `llms.txt`, dan konfigurasi header keamanan serta *SPA rewrite* pada `vercel.json`.
- Penyempurnaan tampilan pemilih bulan pada halaman Riwayat Transaksi (`appearance-none`) dan aturan aksesibilitas/sentuhan dasar di `index.css`.

### 🛡️ Tata Kelola & Dokumentasi Repositori
- Dokumentasi lengkap produk, riset UX, alur pengguna, sistem desain, basis data, dan arsitektur di folder `docs/`.
- Pengujian otomatis unit dan integrasi alur 7 halaman SPA dengan Vitest & Testing Library (`npm test`).
- Penambahan dokumen tata kelola publik (`SECURITY.md`, `LICENSE`, `CODE_OF_CONDUCT.md`), template *Issues*, serta workflow CI GitHub Actions.
