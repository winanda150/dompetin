# Database Schema — Dompetin (Cloud Firestore)

> **Strategi Penyimpanan:** Skema Cloud Firestore untuk **Dompetin** berbasis dokumen dengan isolasi ketat per pengguna (`users/{uid}/...`), sinkronisasi *real-time* (`onSnapshot`), konsistensi saldo atomik (`runTransaction`), serta *offline persistence* multi-tab (`persistentLocalCache` + `persistentMultipleTabManager`).

---

## 1. Diagram Relasi Koleksi

```text
users/{uid}
 ├── wallets/{walletId}          # Rekening Bank, E-Wallet, Uang Tunai
 ├── transactions/{txId}         # Pemasukan, Pengeluaran, & Transfer Internal
 ├── budgets/{YYYY-MM}           # Ringkasan Arus Kas & Batas Anggaran Per Kategori
 └── savingGoals/{goalId}        # Target Tabungan & Dana Terkumpul
```

---

## 2. Spesifikasi Skema & Validasi Field

Seluruh batasan di bawah ini diterapkan sekaligus di sisi server (`firestore.rules`) dan dinormalisasi di sisi klien (`src/services/schemaValidators.ts`). Batas maksimum nominal Rupiah integer adalah `1_000_000_000_000` (1 triliun IDR).

### A. `users/{uid}`
Menyimpan profil pengguna dan preferensi mata uang. Dokumen ID wajib sama dengan `request.auth.uid`; penghapusan dokumen profil dinonaktifkan (`allow delete: if false`).

| Field | Tipe | Wajib | Batasan & Keterangan |
| :--- | :--- | :---: | :--- |
| `uid` | `string` | Ya | *Immutable*, harus sama dengan `{uid}` dan `request.auth.uid` |
| `displayName` | `string` | Ya | Panjang `1..120` karakter (contoh: `"I Wayan Winanda"`) |
| `email` | `string` | Ya | Panjang `0..254` karakter, format email valid bila tidak kosong |
| `currency` | `string` | Ya | Harus bernilai `"IDR"` |
| `authProvider` | `string` | Ya | `"password"` \| `"google.com"` |
| `createdAt` | `timestamp` | Ya | *Immutable* setelah dibuat |
| `updatedAt` | `timestamp` | Tidak | Opsional, waktu pembaruan profil |
| `onboardingCompleted` | `boolean` | Tidak | Opsional, penanda status *onboarding* |
| `photoURL` | `string \| null` | Tidak | Opsional nullable, maksimal `512` karakter |

### B. `users/{uid}/wallets/{walletId}`
Menyimpan daftar rekening bank, e-wallet, dan uang tunai milik pengguna (`walletId`: `1..128` karakter).

| Field | Tipe | Wajib | Batasan & Keterangan |
| :--- | :--- | :---: | :--- |
| `name` | `string` | Ya | Panjang `1..80` karakter (contoh: `"Bank BCA"`, `"GoPay"`, `"OVO"`, `"Uang Tunai"`) |
| `type` | `string` | Ya | `"bank"` \| `"ewallet"` \| `"cash"` |
| `accountMask` | `string \| null` | Tidak | Opsional nullable, maksimal `60` karakter (contoh: `"•••• 4821"`, `"Dompet Fisik"`) |
| `balance` | `int` | Ya | Saldo terkini dalam Rupiah integer (`-10^12 .. 10^12`) |
| `isActive` | `boolean` | Ya | Status aktif dompet (`true` untuk ditampilkan pada ringkasan) |
| `createdAt` | `timestamp` | Tidak | Opsional, *immutable* setelah diset |
| `updatedAt` | `timestamp` | Ya | Waktu pembaruan saldo terakhir |

### C. `users/{uid}/transactions/{txId}`
Menyimpan seluruh mutasi pengeluaran, pemasukan, dan transfer internal antar dompet (`txId`: `1..128` karakter).

| Field | Tipe | Wajib | Batasan & Keterangan |
| :--- | :--- | :---: | :--- |
| `type` | `string` | Ya | `"expense"` \| `"income"` \| `"transfer"` |
| `amount` | `int` | Ya | Nominal positif Rupiah integer (`1 .. 10^12`) |
| `walletId` | `string` | Ya | ID dompet sumber (`1..128` karakter) |
| `targetWalletId` | `string \| null` | Kondisional | Wajib `string` `1..128` karakter dan `!= walletId` saat `type == "transfer"`; harus `null`/tidak ada untuk `expense` & `income` |
| `category` | `string` | Ya | Panjang `1..60` karakter (contoh pengeluaran: `Makanan`, `Transport`, `Belanja`, `Minuman`, `Tagihan`, `Lainnya`; pemasukan: `Uang Saku`, `Gaji`, `Bonus`, `Usaha`, `Beasiswa`, `Lainnya`; transfer: `Pindah Saldo`) |
| `note` | `string \| null` | Tidak | Opsional nullable, maksimal `280` karakter |
| `goalId` | `string \| null` | Tidak | Opsional nullable, maksimal `128` karakter (tautan opsional ke target tabungan) |
| `occurredAt` | `timestamp` | Ya | Waktu aktual transaksi terjadi |
| `monthKey` | `string` | Ya | Format regex `^[0-9]{4}-(0[1-9]\|1[0-2])$` berdasarkan zona waktu lokal perangkat (`toLocalMonthKey`) |
| `createdAt` | `timestamp` | Ya | *Immutable* setelah dibuat |
| `updatedAt` | `timestamp` | Tidak | Opsional, diisi saat transaksi diedit |

**Contoh Payload `transactions/{txId}`:**
```json
{
  "type": "expense",
  "amount": 28000,
  "walletId": "gopay_01",
  "targetWalletId": null,
  "category": "Makanan",
  "note": "Makan Siang Warteg",
  "occurredAt": "2026-12-21T12:15:00+08:00",
  "monthKey": "2026-12",
  "createdAt": "2026-12-21T12:15:04+08:00"
}
```

### D. `users/{uid}/budgets/{monthId}`
Menyimpan agregasi arus kas dan batas belanja bulanan per kategori. `monthId` wajib berformat `YYYY-MM` dan sama dengan `monthKey`.

| Field | Tipe | Wajib | Batasan & Keterangan |
| :--- | :--- | :---: | :--- |
| `monthKey` | `string` | Ya | Harus sama dengan `{monthId}` berformat `YYYY-MM` |
| `totalLimit` | `int` | Ya | Total batas belanja bulanan (`0 .. 10^12`), default bawaan `5000000` |
| `totalSpent` | `int` | Ya | Total pengeluaran terakumulasi bulan berjalan (`0 .. 10^12`) |
| `totalIncome` | `int` | Ya | Total pemasukan terakumulasi bulan berjalan (`0 .. 10^12`) |
| `categories` | `map` | Ya | Maksimal `50` key; tiap kategori berisi `{ limit: int \| null, spent: int }` |
| `createdAt` | `timestamp` | Tidak | Opsional, *immutable* setelah diset |
| `updatedAt` | `timestamp` | Ya | Waktu pembaruan terakhir |

**Nilai Bawaan `DEFAULT_CATEGORY_LIMITS` (`createEmptyBudget`):**
```json
{
  "monthKey": "2026-12",
  "totalLimit": 5000000,
  "totalSpent": 0,
  "totalIncome": 0,
  "categories": {
    "Makanan":   { "limit": 2000000, "spent": 0 },
    "Belanja":   { "limit": 1000000, "spent": 0 },
    "Transport": { "limit": 800000,  "spent": 0 },
    "Minuman":   { "limit": 300000,  "spent": 0 },
    "Tagihan":   { "limit": 900000,  "spent": 0 },
    "Lainnya":   { "limit": null,    "spent": 0 }
  }
}
```

### E. `users/{uid}/savingGoals/{goalId}`
Menyimpan target tabungan aktif milik pengguna (`goalId`: `1..128` karakter).

| Field | Tipe | Wajib | Batasan & Keterangan |
| :--- | :--- | :---: | :--- |
| `title` | `string` | Ya | Panjang `1..100` karakter (contoh: `"Dana Darurat"`, `"Laptop Kerja Baru"`) |
| `targetAmount` | `int` | Ya | Target nominal integer (`1 .. 10^12`) |
| `currentAmount` | `int` | Ya | Dana terkumpul integer (`0 .. 10^12`) |
| `deadlineLabel` | `string` | Ya | Panjang `0..60` karakter (contoh: `"Maret 2027"`, default `"Fleksibel"`) |
| `icon` | `string` | Ya | Nama ikon Material Symbols (`1..60` karakter, default `"savings"`) |
| `createdAt` | `timestamp` | Tidak | Opsional, *immutable* setelah diset |
| `updatedAt` | `timestamp` | Ya | Waktu pembaruan/setoran terakhir |

---

## 3. Operasi Atomik (`runTransaction`)

Seluruh mutasi yang menyentuh lebih dari satu dokumen dijalankan secara atomik:

1. **Inisialisasi Pengguna Baru (`ensureUserInitialized`):** Membuat dokumen `users/{uid}`, dokumen `budgets/{currentMonth}` dengan batas bawaan, serta dompet awal `Uang Tunai` (`balance: 0`) saat registrasi baru/Google Sign-In bila belum memiliki dompet.
2. **Catat Transaksi (`recordTransaction`):**
   - Pengeluaran: tambah dokumen `transactions` + `wallets[walletId].balance -= amount` + `budgets[monthKey].totalSpent += amount` + `budgets[monthKey].categories[category].spent += amount`.
   - Pemasukan: tambah dokumen `transactions` + `wallets[walletId].balance += amount` + `budgets[monthKey].totalIncome += amount`.
3. **Edit & Hapus Transaksi (`editTransaction`, `removeTransaction`):** Mengembalikan dampak saldo dompet lama dan anggaran bulan lama (`oldMonthKey`), lalu menerapkan dampak baru pada dompet serta anggaran bulan tujuan (`newMonthKey`) dalam satu transaksi atomik.
4. **Pindah Saldo (`transferWalletBalance`):** Memvalidasi `fromWalletId !== toWalletId` dan kecukupan saldo sumber, lalu mengurangi `wallets[from].balance`, menambah `wallets[to].balance`, dan menulis catatan `transactions` bertipe `"transfer"` (`category: "Pindah Saldo"`) **tanpa mengubah `budgets`**.
5. **Atur Batas Anggaran (`saveMonthlyBudgetLimits`):** Memperbarui batas per kategori (selain `Lainnya` yang tetap `null`) sekaligus menghitung ulang `totalLimit`.
6. **Setor Target Tabungan (`depositToSavingGoal`):** Memvalidasi kecukupan saldo dompet sumber, lalu `wallets[walletId].balance -= amount` dan `savingGoals[goalId].currentAmount += amount`.

---

## 4. Indeks Komposit (`firestore.indexes.json`)

1. **`transactions` (`monthKey ASC, occurredAt DESC`)** — digunakan oleh *Riwayat Transaksi* (`subscribeFirstTransactionsPage` & `fetchNextTransactionsPage` dengan `limit(10)` + `startAfter`).
2. **`transactions` (`walletId ASC, occurredAt DESC`)** — digunakan oleh modal *Lihat mutasi* per dompet (`subscribeWalletMutations`, `limit(15)`).

---

## 5. Keamanan & Privasi Konfigurasi (`firestore.rules`)

Aturan keamanan produksi di `firestore.rules` menerapkan prinsip *zero-trust* dan validasi skema penuh pada setiap operasi `create` dan `update`:
- **Isolasi Kepemilikan:** `isOwner(userId)` mensyaratkan `request.auth != null && request.auth.uid == userId` pada seluruh subkoleksi di bawah `users/{userId}`.
- **Validasi Domain Ketat:** Fungsi `isValidUser`, `isValidWallet`, `isValidTransaction`, `isValidBudget`, dan `isValidSavingGoal` memeriksa kelengkapan field wajib (`hasAll`), menolak field liar (`hasOnly`), memvalidasi panjang string, format email, format `YYYY-MM`, integritas transfer (`targetWalletId != walletId`), serta tipe integer Rupiah.
- **Imutabilitas & Proteksi:** `uid` dan `createdAt` tidak dapat diubah setelah dokumen dibuat; dokumen `users/{userId}` tidak dapat dihapus dari klien; dan `match /{document=**}` memblokir semua akses lain secara default (`allow read, write: if false`).
- **Privasi Repositori Publik:** File konfigurasi & aturan lokal (`firebase.json`, `.firebaserc`, `firestore.rules`, `firestore.indexes.json`, `.env*`) diblokir di `.gitignore` agar proyek publik di GitHub tidak mengekspos konfigurasi proyek Firebase milik pengembang.
