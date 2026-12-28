import {
  Timestamp,
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  runTransaction,
} from 'firebase/firestore';
import { db } from '../config/firebase';
import type {
  CreateWalletInput,
  Transaction,
  TransferBalanceInput,
  Wallet,
} from '../types/finance';
import { toLocalMonthKey } from '../utils/dateGrouping';
import { validateTransferRequest } from '../utils/formatCurrency';
import { normalizeWallet } from './schemaValidators';
import {
  buildSubcollectionEntriesFromDocs,
  syncMissingSubcollectionDocs,
} from './schemaBackfill';

export function subscribeWallets(
  uid: string,
  onNext: (wallets: Wallet[]) => void,
  onError: (error: Error) => void
): () => void {
  if (!db) {
    onError(new Error('Koneksi Cloud Firestore belum tersedia.'));
    return () => {};
  }

  const walletsRef = collection(db, 'users', uid, 'wallets');
  return onSnapshot(
    walletsRef,
    (snapshot) => {
      const items = snapshot.docs
        .map((d) => normalizeWallet(d.id, d.data()))
        .filter((w) => w.isActive)
        .sort((a, b) => b.balance - a.balance);
      onNext(items);
      if (!snapshot.metadata?.fromCache && !snapshot.empty) {
        const entries = buildSubcollectionEntriesFromDocs(
          'wallets',
          snapshot.docs
        );
        if (entries.length > 0) {
          void syncMissingSubcollectionDocs(uid, 'wallets', entries);
        }
      }
    },
    (err) => {
      onError(new Error(err.message || 'Gagal memuat daftar dompet.'));
    }
  );
}

const MAX_RUPIAH_BALANCE = 1_000_000_000_000;
const ALLOWED_WALLET_TYPES = new Set(['bank', 'ewallet', 'cash']);

export async function createWallet(
  uid: string,
  input: CreateWalletInput
): Promise<string> {
  if (!db) {
    throw new Error('Koneksi Cloud Firestore belum tersedia.');
  }

  const cleanName = input.name.trim();
  if (!cleanName) {
    throw new Error('Nama dompet wajib diisi.');
  }
  if (cleanName.length > 80) {
    throw new Error('Nama dompet maksimal 80 karakter.');
  }
  if (!ALLOWED_WALLET_TYPES.has(input.type)) {
    throw new Error('Tipe dompet tidak valid.');
  }

  const cleanMask = input.accountMask?.trim() || null;
  if (cleanMask && cleanMask.length > 60) {
    throw new Error('Catatan nomor rekening maksimal 60 karakter.');
  }

  const rawInitial = Number.isFinite(input.initialBalance)
    ? Math.round(input.initialBalance)
    : 0;
  if (rawInitial < 0 || rawInitial > MAX_RUPIAH_BALANCE) {
    throw new Error('Saldo awal berada di luar batas nominal yang diizinkan.');
  }

  const now = Timestamp.now();
  const createdTimestamp =
    input.createdAt instanceof Date && !Number.isNaN(input.createdAt.getTime())
      ? Timestamp.fromDate(input.createdAt)
      : now;

  const payload: Record<string, unknown> = {
    name: cleanName,
    type: input.type,
    accountMask: cleanMask,
    balance: rawInitial,
    isActive: true,
    createdAt: createdTimestamp,
    updatedAt: now,
  };

  const createdRef = await addDoc(collection(db, 'users', uid, 'wallets'), payload);
  return createdRef.id;
}

export async function removeWallet(
  uid: string,
  walletId: string
): Promise<void> {
  if (!db) {
    throw new Error('Koneksi Cloud Firestore belum tersedia.');
  }
  if (!walletId.trim() || walletId.length > 128) {
    throw new Error('Identitas dompet tidak valid.');
  }
  await deleteDoc(doc(db, 'users', uid, 'wallets', walletId));
}

export async function transferWalletBalance(
  uid: string,
  input: TransferBalanceInput
): Promise<Transaction | void> {
  const basicError = validateTransferRequest(
    input.fromWalletId,
    input.toWalletId,
    input.amount
  );
  if (basicError) {
    throw new Error(basicError);
  }

  const cleanNote = input.note?.trim() || '';
  if (cleanNote.length > 280) {
    throw new Error('Catatan pindah saldo maksimal 280 karakter.');
  }

  if (!db) {
    throw new Error('Koneksi Cloud Firestore belum tersedia.');
  }

  const firestore = db;
  const amount = Math.round(input.amount);
  const occurredDate = input.occurredAt || new Date();
  if (Number.isNaN(occurredDate.getTime())) {
    throw new Error('Tanggal transaksi pindah saldo tidak valid.');
  }
  const occurredTimestamp = Timestamp.fromDate(occurredDate);
  const now = Timestamp.now();
  const createdTimestamp =
    input.createdAt instanceof Date && !Number.isNaN(input.createdAt.getTime())
      ? Timestamp.fromDate(input.createdAt)
      : now;
  const monthKey = toLocalMonthKey(occurredDate);

  await runTransaction(firestore, async (tx) => {
    const fromRef = doc(firestore, 'users', uid, 'wallets', input.fromWalletId);
    const toRef = doc(firestore, 'users', uid, 'wallets', input.toWalletId);
    const txRef = doc(collection(firestore, 'users', uid, 'transactions'));

    const [fromSnap, toSnap] = await Promise.all([
      tx.get(fromRef),
      tx.get(toRef),
    ]);

    if (!fromSnap.exists() || !toSnap.exists()) {
      throw new Error('Dompet asal atau tujuan tidak ditemukan.');
    }

    const fromWallet = normalizeWallet(fromSnap.id, fromSnap.data());
    const toWallet = normalizeWallet(toSnap.id, toSnap.data());

    if (fromWallet.balance < amount) {
      throw new Error('Saldo dompet asal tidak mencukupi untuk pindah saldo ini.');
    }
    if (toWallet.balance + amount > MAX_RUPIAH_BALANCE) {
      throw new Error(
        'Saldo dompet tujuan melebihi batas maksimum penyimpanan (Rp 1 Triliun).'
      );
    }

    tx.update(fromRef, {
      balance: fromWallet.balance - amount,
      updatedAt: now,
    });
    tx.update(toRef, {
      balance: toWallet.balance + amount,
      updatedAt: now,
    });

    const fallbackNote = `Pindah saldo ke ${toWallet.name}`.slice(0, 280);

    tx.set(txRef, {
      type: 'transfer',
      amount,
      walletId: input.fromWalletId,
      targetWalletId: input.toWalletId,
      category: 'Pindah Saldo',
      note: cleanNote || fallbackNote,
      goalId: null,
      occurredAt: occurredTimestamp,
      monthKey,
      createdAt: createdTimestamp,
    });
  });
}
