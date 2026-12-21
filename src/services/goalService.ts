import {
  Timestamp,
  addDoc,
  collection,
  doc,
  onSnapshot,
  runTransaction,
} from 'firebase/firestore';
import { db } from '../config/firebase';
import type {
  CreateGoalInput,
  GoalDepositInput,
  SavingGoal,
} from '../types/finance';
import { validatePositiveNominal } from '../utils/formatCurrency';
import { normalizeSavingGoal, normalizeWallet } from './schemaValidators';

export function subscribeSavingGoals(
  uid: string,
  onNext: (goals: SavingGoal[]) => void,
  onError: (err: Error) => void
): () => void {
  if (!db) {
    onError(new Error('Koneksi Cloud Firestore belum tersedia.'));
    return () => {};
  }

  const goalsRef = collection(db, 'users', uid, 'savingGoals');
  return onSnapshot(
    goalsRef,
    (snap) => {
      const items = snap.docs.map((d) => normalizeSavingGoal(d.id, d.data()));
      items.sort((a, b) => {
        if (a.title === 'Dana Darurat') return -1;
        if (b.title === 'Dana Darurat') return 1;
        return b.updatedAt.getTime() - a.updatedAt.getTime();
      });
      onNext(items);
    },
    (err) => {
      onError(new Error(err.message || 'Gagal memuat target tabungan.'));
    }
  );
}

export async function createSavingGoal(
  uid: string,
  input: CreateGoalInput
): Promise<string> {
  const cleanTitle = input.title.trim();
  if (!cleanTitle) {
    throw new Error('Nama target tabungan wajib diisi.');
  }
  const amountErr = validatePositiveNominal(input.targetAmount);
  if (amountErr) {
    throw new Error(amountErr);
  }

  if (!db) {
    throw new Error('Koneksi Cloud Firestore belum tersedia.');
  }

  const now = Timestamp.now();
  const ref = await addDoc(collection(db, 'users', uid, 'savingGoals'), {
    title: cleanTitle,
    targetAmount: Math.round(input.targetAmount),
    currentAmount: 0,
    deadlineLabel: input.deadlineLabel.trim() || 'Fleksibel',
    icon: input.icon?.trim() || 'savings',
    createdAt: now,
    updatedAt: now,
  });

  return ref.id;
}

export async function depositToSavingGoal(
  uid: string,
  input: GoalDepositInput
): Promise<void> {
  const amountErr = validatePositiveNominal(input.amount);
  if (amountErr) {
    throw new Error(amountErr);
  }
  if (!input.walletId) {
    throw new Error('Pilih sumber dompet untuk setoran ini.');
  }

  if (!db) {
    throw new Error('Koneksi Cloud Firestore belum tersedia.');
  }

  const firestore = db;
  const amount = Math.round(input.amount);
  const now = Timestamp.now();

  await runTransaction(firestore, async (tx) => {
    const goalRef = doc(firestore, 'users', uid, 'savingGoals', input.goalId);
    const walletRef = doc(firestore, 'users', uid, 'wallets', input.walletId);

    const [goalSnap, walletSnap] = await Promise.all([
      tx.get(goalRef),
      tx.get(walletRef),
    ]);

    if (!goalSnap.exists()) {
      throw new Error('Target tabungan tidak ditemukan.');
    }
    if (!walletSnap.exists()) {
      throw new Error('Dompet sumber tidak ditemukan.');
    }

    const goal = normalizeSavingGoal(goalSnap.id, goalSnap.data());
    const wallet = normalizeWallet(walletSnap.id, walletSnap.data());

    if (wallet.balance < amount) {
      throw new Error('Saldo dompet sumber tidak mencukupi untuk setoran ini.');
    }

    tx.update(walletRef, {
      balance: wallet.balance - amount,
      updatedAt: now,
    });
    tx.update(goalRef, {
      currentAmount: goal.currentAmount + amount,
      updatedAt: now,
    });
  });
}
