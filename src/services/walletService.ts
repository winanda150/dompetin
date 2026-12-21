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
    },
    (err) => {
      onError(new Error(err.message || 'Gagal memuat daftar dompet.'));
    }
  );
}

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
  const initialBalance = Math.max(0, Math.round(input.initialBalance || 0));
  const now = Timestamp.now();

  const payload: Record<string, unknown> = {
    name: cleanName,
    type: input.type,
    accountMask: input.accountMask?.trim() || null,
    balance: initialBalance,
    isActive: true,
    createdAt: now,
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

  if (!db) {
    throw new Error('Koneksi Cloud Firestore belum tersedia.');
  }

  const firestore = db;
  const amount = Math.round(input.amount);
  const occurredDate = input.occurredAt || new Date();
  const occurredTimestamp = Timestamp.fromDate(occurredDate);
  const now = Timestamp.now();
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

    tx.update(fromRef, {
      balance: fromWallet.balance - amount,
      updatedAt: now,
    });
    tx.update(toRef, {
      balance: toWallet.balance + amount,
      updatedAt: now,
    });

    tx.set(txRef, {
      type: 'transfer',
      amount,
      walletId: input.fromWalletId,
      targetWalletId: input.toWalletId,
      category: 'Pindah Saldo',
      note: input.note?.trim() || `Pindah saldo ke ${toWallet.name}`,
      occurredAt: occurredTimestamp,
      monthKey,
      createdAt: now,
    });
  });
}
