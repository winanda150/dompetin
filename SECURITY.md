# 🔐 Kebijakan Keamanan (Security Policy)

> Dokumen resmi tata kelola keamanan untuk aplikasi web **[Dompetin](https://dompetinn.vercel.app/)** dan repositori publik **[`winanda150/dompetin`](https://github.com/winanda150/dompetin)**.

---

## ✅ Versi & Layanan yang Didukung

Perbaikan dan pembaruan keamanan diterapkan secara berkelanjutan pada layanan produksi resmi serta branch utama repositori ini:

| Target Layanan | Status Dukungan | Keterangan |
| :--- | :---: | :--- |
| **Aplikasi Web Produksi** (`https://dompetinn.vercel.app/`) | 🟢 **Didukung Penuh** | Deployment resmi terbaru dari branch `main` |
| **Repositori Utama** (`branch: main`) | 🟢 **Didukung Penuh** | Mendapatkan patch keamanan dan pembaruan dependensi |
| **Fork / Salinan Tidak Resmi** | ⚪ **Tidak Didukung** | Di luar tanggung jawab pengembang resmi |

---

## 🚨 Melaporkan Celah Keamanan (Pelaporan Privat)

> [!CAUTION]
> **Mohon JANGAN melaporkan kerentanan keamanan melalui GitHub Issues publik.** Laporan terbuka berisiko mengekspos pengguna aktif sebelum perbaikan selesai diterapkan.

Jika Anda menemukan potensi celah keamanan pada aplikasi web resmi atau repositori ini, silakan laporkan secara **privat** melalui kanal resmi GitHub:

- 🔒 **GitHub Private Vulnerability Reporting:** [**Buat Laporan Keamanan Privat**](https://github.com/winanda150/dompetin/security/advisories/new)

### Informasi yang Perlu Disertakan

Agar proses verifikasi dan mitigasi berjalan cepat, mohon cantumkan detail berikut dalam laporan Anda:

| Komponen Laporan | Detail yang Dibutuhkan |
| :--- | :--- |
| **Jenis Kerentanan** | Kategori masalah (mis. XSS, bypass autentikasi, celah aturan akses data, atau kebocoran informasi) |
| **Lokasi / Target** | URL halaman di `https://dompetinn.vercel.app/` atau berkas terkait di repositori |
| **Langkah Reproduksi** | Tahapan jelas untuk mereplikasi temuan (*Proof of Concept* minimal yang aman) |
| **Dampak Potensial** | Penjelasan singkat risiko terhadap pengguna atau sistem |
| **Bukti Pendukung** | Tangkapan layar, potongan respons jaringan, atau log konsol (tanpa menyertakan data sensitif pihak ketiga) |

---

## 🎯 Ruang Lingkup Pengujian

| Dalam Ruang Lingkup (*In-Scope*) | Di Luar Ruang Lingkup (*Out-of-Scope*) |
| :--- | :--- |
| • Aplikasi web resmi di `https://dompetinn.vercel.app/`<br>• Logika autentikasi & isolasi data pengguna<br>• Kerentanan XSS, CSRF, atau injeksi pada antarmuka/ekspor<br>• Kebocoran konfigurasi sensitif di repositori | • Serangan *Denial of Service* (DoS/DDoS) atau *flooding* trafik<br>• *Brute force* atau pengujian kata sandi secara massal<br>• *Social engineering* atau *phishing* terhadap pengembang/pengguna<br>• Temuan pada layanan pihak ketiga (Vercel/Firebase/Google) di luar konfigurasi Dompetin |

---

## 🤝 Pengungkapan yang Bertanggung Jawab

Kami menghargai kontribusi peneliti keamanan dan komunitas yang melaporkan temuan secara etis:

1. **Jangan mengakses, mengubah, atau menghapus** data milik pengguna lain saat melakukan pengujian.
2. **Gunakan akun uji milik sendiri** saat mereproduksi temuan pada layanan produksi.
3. **Beri waktu yang wajar** bagi pengembang untuk memverifikasi dan merilis perbaikan sebelum temuan dipublikasikan secara terbuka.

---

<div align="center">
  <p>Terima kasih telah membantu menjaga keamanan pengguna <strong>Dompetin</strong>.</p>
</div>
