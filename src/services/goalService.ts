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
import {
  buildSubcollectionEntriesFromDocs,
  syncMissingSubcollectionDocs,
} from './schemaBackfill';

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
      if (!snap.metadata?.fromCache && !snap.empty) {
        const entries = buildSubcollectionEntriesFromDocs(
          'savingGoals',
          snap.docs
        );
        if (entries.length > 0) {
          void syncMissingSubcollectionDocs(uid, 'savingGoals', entries);
        }
      }
    },
    (err) => {
      onError(new Error(err.message || 'Gagal memuat target tabungan.'));
    }
  );
}

const MAX_GOAL_RUPIAH = 1_000_000_000_000;
const SAFE_ICON_PATTERN = /^[a-z0-9_]{1,60}$/;

export async function createSavingGoal(
  uid: string,
  input: CreateGoalInput
): Promise<string> {
  const cleanTitle = input.title.trim();
  if (!cleanTitle) {
    throw new Error('Nama target tabungan wajib diisi.');
  }
  if (cleanTitle.length > 100) {
    throw new Error('Nama target tabungan maksimal 100 karakter.');
  }
  const amountErr = validatePositiveNominal(input.targetAmount);
  if (amountErr) {
    throw new Error(amountErr);
  }

  const cleanDeadline = input.deadlineLabel.trim() || 'Fleksibel';
  if (cleanDeadline.length > 60) {
    throw new Error('Label batas waktu target maksimal 60 karakter.');
  }

  const rawIcon = input.icon?.trim() || 'savings';
  const cleanIcon = SAFE_ICON_PATTERN.test(rawIcon) ? rawIcon : 'savings';

  if (!db) {
    throw new Error('Koneksi Cloud Firestore belum tersedia.');
  }

  const now = Timestamp.now();
  const createdTimestamp =
    input.createdAt instanceof Date && !Number.isNaN(input.createdAt.getTime())
      ? Timestamp.fromDate(input.createdAt)
      : now;
  const ref = await addDoc(collection(db, 'users', uid, 'savingGoals'), {
    title: cleanTitle,
    targetAmount: Math.round(input.targetAmount),
    currentAmount: 0,
    deadlineLabel: cleanDeadline,
    icon: cleanIcon,
    createdAt: createdTimestamp,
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
  if (!input.walletId || input.walletId.length > 128) {
    throw new Error('Pilih sumber dompet untuk setoran ini.');
  }
  if (!input.goalId || input.goalId.length > 128) {
    throw new Error('Target tabungan tidak valid.');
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
    if (goal.currentAmount + amount > MAX_GOAL_RUPIAH) {
      throw new Error(
        'Total dana terkumpul melebihi batas maksimum penyimpanan.'
      );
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
