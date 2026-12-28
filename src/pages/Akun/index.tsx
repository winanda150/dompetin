import { useEffect, useId, useMemo, useState, type FormEvent } from 'react';
import { DompetinLogoIcon } from '../../components/DompetinLogo';
import { Icon } from '../../components/Icon';
import {
  LegalDocumentModal,
  type LegalDocType,
} from '../../components/LegalDocumentModal';
import {
  AvatarThemeBadge,
  getUserInitials,
  UserAvatar,
} from '../../components/UserAvatar';
import { useAuth } from '../../context/AuthContext';
import { useFinance } from '../../context/FinanceContext';
import { useAppNavigation } from '../../context/NavigationContext';
import { useActiveAvatarTheme } from '../../hooks/useActiveAvatarTheme';
import { toLocalDateKey } from '../../utils/dateGrouping';
import { formatRupiah } from '../../utils/formatCurrency';
import {
  formatBirthDateId,
  isValidBirthDateString,
} from '../../utils/seasonalTheme';

const APP_VERSION = 'v1.3.0';
const DEFAULT_PROFILE_HELPER =
  'Nama & tanggal lahir akan diperbarui di seluruh akun Dompetin.';

function GoogleMarkSvg() {
  return (
    <svg
      className="h-4 w-4 shrink-0"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
      />
    </svg>
  );
}

export default function AkunPage() {
  const {
    user,
    isFirebaseReady,
    resetPassword,
    updateDisplayName,
    updateProfileInfo,
    signOutUser,
  } = useAuth();
  const { wallets, savingGoals, isOffline, pushToast } = useFinance();
  const { navigateTo } = useAppNavigation();

  const avatarTheme = useActiveAvatarTheme(user, isFirebaseReady);

  const currentName = user?.displayName || 'Pengguna Dompetin';
  const currentEmail = user?.email || '';
  const currentBirthDate = user?.birthDate ?? '';
  const isGoogleUser = user?.authProvider === 'google.com';
  const initials = useMemo(
    () => getUserInitials(user?.displayName || user?.email),
    [user?.displayName, user?.email]
  );
  const formattedBirthDateLong = useMemo(
    () => formatBirthDateId(user?.birthDate, 'long'),
    [user?.birthDate]
  );

  const [mobileEditOpen, setMobileEditOpen] = useState<boolean>(false);
  const [nameInput, setNameInput] = useState<string>(currentName);
  const [birthDateInput, setBirthDateInput] = useState<string>(currentBirthDate);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [profileStatusText, setProfileStatusText] = useState<string>(
    DEFAULT_PROFILE_HELPER
  );
  const [profileSaved, setProfileSaved] = useState<boolean>(false);
  const [savingProfile, setSavingProfile] = useState<boolean>(false);

  const [sendingReset, setSendingReset] = useState<boolean>(false);
  const [resetSubText, setResetSubText] = useState<string>(
    'Kirim tautan atur ulang ke email terdaftar'
  );
  const [resetSent, setResetSent] = useState<boolean>(false);
  const [signingOut, setSigningOut] = useState<boolean>(false);
  const [legalModal, setLegalModal] = useState<LegalDocType | null>(null);

  const mobileFormId = useId();
  const mobileNameId = useId();
  const mobileBirthId = useId();
  const mobileErrorId = useId();
  const wideNameId = useId();
  const wideBirthId = useId();
  const wideEmailId = useId();
  const wideErrorId = useId();

  useEffect(() => {
    setNameInput(currentName);
  }, [currentName]);

  useEffect(() => {
    setBirthDateInput(currentBirthDate);
  }, [currentBirthDate]);

  const totalWalletBalance = useMemo(
    () => wallets.reduce((acc, w) => acc + w.balance, 0),
    [wallets]
  );

  const goalOverallPercent = useMemo(() => {
    if (savingGoals.length === 0) return 0;
    let collected = 0;
    let target = 0;
    for (const g of savingGoals) {
      collected += g.currentAmount;
      target += g.targetAmount;
    }
    return target > 0
      ? Math.min(100, Math.round((collected / target) * 100))
      : 0;
  }, [savingGoals]);

  const walletSummaryText = useMemo(() => {
    if (wallets.length === 0) {
      return 'Belum ada dompet • Tambah dompet';
    }
    return `${wallets.length} dompet aktif • ${formatRupiah(totalWalletBalance)}`;
  }, [wallets.length, totalWalletBalance]);

  const goalSummaryText = useMemo(() => {
    if (savingGoals.length === 0) {
      return 'Belum ada target • Buat target';
    }
    return `${savingGoals.length} target aktif • ${goalOverallPercent}% tercapai`;
  }, [savingGoals.length, goalOverallPercent]);

  const handleSaveProfile = async (event: FormEvent) => {
    event.preventDefault();
    const cleanName = nameInput.trim();
    if (!cleanName) {
      setProfileError('Nama lengkap tidak boleh kosong.');
      return;
    }
    if (cleanName.length > 120) {
      setProfileError('Nama lengkap maksimal 120 karakter.');
      return;
    }

    const cleanBirth = birthDateInput.trim();
    if (cleanBirth && !isValidBirthDateString(cleanBirth)) {
      setProfileError(
        'Tanggal lahir belum valid atau melebihi tanggal hari ini.'
      );
      return;
    }

    setProfileError(null);
    setSavingProfile(true);
    try {
      if (typeof updateProfileInfo === 'function') {
        const saved = await updateProfileInfo({
          displayName: cleanName,
          birthDate: cleanBirth || null,
        });
        setNameInput(saved.displayName);
        setBirthDateInput(saved.birthDate ?? '');
      } else {
        const savedName = await updateDisplayName(cleanName);
        setNameInput(savedName);
      }
      setProfileStatusText('Perubahan profil tersimpan.');
      setProfileSaved(true);
      setMobileEditOpen(false);
      pushToast('Profil akun diperbarui.', 'success');
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Gagal memperbarui profil akun.';
      setProfileError(msg);
      pushToast(msg, 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePasswordReset = async () => {
    if (!currentEmail || isGoogleUser || sendingReset) return;
    setSendingReset(true);
    try {
      await resetPassword(currentEmail);
      setResetSent(true);
      setResetSubText(`Tautan atur ulang terkirim ke ${currentEmail}`);
      pushToast(`Tautan atur ulang terkirim ke ${currentEmail}.`, 'success');
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Gagal mengirim tautan atur ulang kata sandi.';
      pushToast(msg, 'error');
    } finally {
      setSendingReset(false);
    }
  };

  const handleSignOut = async () => {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await signOutUser();
    } catch (err) {
      setSigningOut(false);
      pushToast(
        err instanceof Error ? err.message : 'Gagal keluar dari akun.',
        'error'
      );
    }
  };

  const todayMaxDate = toLocalDateKey(new Date());

  return (
    <div className="flex flex-col gap-6">
      {/* Header Kontekstual: Mobile, Tablet, dan Desktop (1 H1 semantik) */}
      <header className="flex items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-2 sm:gap-2.5 lg:hidden">
          <DompetinLogoIcon size={40} className="h-9 w-9 sm:h-10 sm:w-10" />
          <div className="flex min-w-0 flex-col">
            <span className="truncate text-label-sm text-on-surface-variant">
              Pengaturan &amp; Profil
            </span>
            <span
              aria-hidden="true"
              className="truncate font-display text-title-md text-on-surface sm:text-headline-md"
            >
              Akun
            </span>
          </div>
        </div>

        <div className="sr-only lg:not-sr-only lg:flex lg:flex-col lg:gap-1">
          <h1 className="font-display text-headline-lg text-on-surface">
            Akun &amp; Pengaturan
          </h1>
          <p className="text-body-md text-on-surface-variant">
            Kelola informasi profil, keamanan kata sandi, dan preferensi privasi
            Dompetin.
          </p>
        </div>

        <span className="shrink-0 rounded-full bg-surface-variant px-3 py-1 text-label-sm text-primary">
          <span className="sm:hidden">IDR (Rp)</span>
          <span className="hidden sm:inline">Mata Uang: IDR (Rp)</span>
        </span>
      </header>

      {/* ==================== MOBILE LAYOUT (< 640px) ==================== */}
      <div className="flex flex-col gap-6 sm:hidden">
        {/* 1. Kartu Profil Pengguna */}
        <section
          aria-label="Profil Pengguna"
          className="flex flex-col gap-4 rounded-xl border border-outline-variant/40 bg-surface-container-lowest p-6 shadow-ambient"
        >
          <div className="flex items-center gap-4">
            <UserAvatar
              initials={initials}
              theme={avatarTheme}
              size="md"
            />
            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="truncate font-display text-title-md text-on-surface">
                  {currentName}
                </h2>
                <AvatarThemeBadge theme={avatarTheme} compact />
              </div>
              <p className="truncate text-body-md text-on-surface-variant">
                {currentEmail || 'Akun Dompetin'}
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-2 border-t border-outline-variant/30 pt-3">
            <div className="flex items-center justify-between gap-2">
              <span
                data-auth-provider={isGoogleUser ? 'google' : 'email'}
                className="inline-flex min-w-0 items-center gap-1.5 text-label-sm text-on-surface-variant"
              >
                {isGoogleUser ? (
                  <GoogleMarkSvg />
                ) : (
                  <Icon
                    name="mail"
                    size={16}
                    className="shrink-0 text-primary"
                  />
                )}
                <span className="truncate">
                  {isGoogleUser ? 'Google' : 'Email & Sandi'}
                </span>
              </span>

              <span className="inline-flex shrink-0 items-center gap-1 text-label-sm text-on-surface-variant">
                <Icon
                  name="cake"
                  size={15}
                  className={
                    formattedBirthDateLong
                      ? 'shrink-0 text-primary'
                      : 'shrink-0 text-on-surface-variant/70'
                  }
                />
                <span>
                  {formattedBirthDateLong || 'Tanggal lahir belum diisi'}
                </span>
              </span>
            </div>

            <button
              type="button"
              aria-expanded={mobileEditOpen}
              aria-controls={mobileFormId}
              onClick={() => {
                setMobileEditOpen((prev) => !prev);
                setProfileError(null);
              }}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-md bg-surface-container-low px-4 py-2 text-label-md text-primary transition-colors duration-state ease-state hover:bg-surface-variant"
            >
              <Icon name="edit" size={17} />
              <span>Ubah profil</span>
            </button>
          </div>

          {mobileEditOpen ? (
            <form
              id={mobileFormId}
              onSubmit={handleSaveProfile}
              className="flex flex-col gap-2.5 border-t border-outline-variant/30 pt-3"
              noValidate
            >
              <div className="flex flex-col gap-1">
                <label
                  htmlFor={mobileNameId}
                  className="text-label-sm text-on-surface-variant"
                >
                  Nama lengkap
                </label>
                <input
                  id={mobileNameId}
                  name="displayName"
                  type="text"
                  autoComplete="name"
                  required
                  maxLength={120}
                  value={nameInput}
                  aria-invalid={profileError ? 'true' : 'false'}
                  aria-describedby={profileError ? mobileErrorId : undefined}
                  onChange={(e) => {
                    setNameInput(e.target.value);
                    if (profileError) setProfileError(null);
                  }}
                  className="min-h-[44px] w-full rounded-md border border-outline-variant bg-surface-container-low px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label
                  htmlFor={mobileBirthId}
                  className="text-label-sm text-on-surface-variant"
                >
                  Tanggal lahir
                </label>
                <div className="flex items-center gap-2">
                  <input
                    id={mobileBirthId}
                    name="birthDate"
                    type="date"
                    autoComplete="bday"
                    max={todayMaxDate}
                    value={birthDateInput}
                    aria-invalid={profileError ? 'true' : 'false'}
                    aria-describedby={profileError ? mobileErrorId : undefined}
                    onChange={(e) => {
                      setBirthDateInput(e.target.value);
                      if (profileError) setProfileError(null);
                    }}
                    className="min-h-[44px] min-w-0 flex-1 rounded-md border border-outline-variant bg-surface-container-low px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={savingProfile}
                    className="min-h-[44px] shrink-0 rounded-md bg-primary px-3.5 py-2 text-label-sm text-primary-on transition-colors duration-state ease-state hover:bg-primary-container disabled:opacity-60"
                  >
                    {savingProfile ? 'Menyimpan...' : 'Simpan'}
                  </button>
                </div>
              </div>

              {profileError ? (
                <p
                  id={mobileErrorId}
                  role="alert"
                  className="text-label-sm text-error"
                >
                  {profileError}
                </p>
              ) : null}
            </form>
          ) : null}
        </section>

        {/* 2. Keuangan & Aset */}
        <section aria-label="Keuangan dan Aset" className="flex flex-col gap-2">
          <h2 className="font-display text-title-md text-on-surface">
            Keuangan &amp; Aset
          </h2>
          <div className="divide-y divide-outline-variant/30 overflow-hidden rounded-xl border border-outline-variant/40 bg-surface-container-lowest shadow-ambient">
            <button
              type="button"
              onClick={() => navigateTo('dompet')}
              className="flex min-h-[60px] w-full items-center justify-between gap-4 p-4 text-left transition-colors duration-state ease-state hover:bg-surface-container-low"
            >
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-surface-variant text-primary">
                  <Icon name="wallet" size={20} />
                </span>
                <div className="flex min-w-0 flex-col">
                  <span className="text-label-lg text-on-surface">
                    Dompet &amp; Rekening
                  </span>
                  <span className="truncate text-label-sm text-on-surface-variant tabular-nums">
                    {walletSummaryText}
                  </span>
                </div>
              </div>
              <Icon
                name="chevron_right"
                size={20}
                className="shrink-0 text-on-surface-variant"
              />
            </button>

            <button
              type="button"
              onClick={() => navigateTo('tabungan')}
              className="flex min-h-[60px] w-full items-center justify-between gap-4 p-4 text-left transition-colors duration-state ease-state hover:bg-surface-container-low"
            >
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-secondary-container/25 text-secondary">
                  <Icon name="savings" size={20} />
                </span>
                <div className="flex min-w-0 flex-col">
                  <span className="text-label-lg text-on-surface">
                    Target Tabungan
                  </span>
                  <span className="truncate text-label-sm text-on-surface-variant tabular-nums">
                    {goalSummaryText}
                  </span>
                </div>
              </div>
              <Icon
                name="chevron_right"
                size={20}
                className="shrink-0 text-on-surface-variant"
              />
            </button>
          </div>
        </section>

        {/* 3. Keamanan & Preferensi */}
        <section
          aria-label="Keamanan dan Preferensi"
          className="flex flex-col gap-2"
        >
          <h2 className="font-display text-title-md text-on-surface">
            Keamanan &amp; Preferensi
          </h2>
          <div className="divide-y divide-outline-variant/30 overflow-hidden rounded-xl border border-outline-variant/40 bg-surface-container-lowest shadow-ambient">
            {!isGoogleUser ? (
              <button
                type="button"
                disabled={sendingReset}
                onClick={() => void handlePasswordReset()}
                className="flex min-h-[60px] w-full items-center justify-between gap-4 p-4 text-left transition-colors duration-state ease-state hover:bg-surface-container-low disabled:opacity-60"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-surface-container-low text-on-surface-variant">
                    <Icon name="lock_reset" size={20} />
                  </span>
                  <div className="flex min-w-0 flex-col">
                    <span className="text-label-lg text-on-surface">
                      Atur Ulang Kata Sandi
                    </span>
                    <span
                      className={`truncate text-label-sm ${
                        resetSent ? 'text-primary' : 'text-on-surface-variant'
                      }`}
                    >
                      {sendingReset
                        ? 'Mengirim tautan...'
                        : resetSent
                          ? resetSubText
                          : 'Kirim tautan reset ke email'}
                    </span>
                  </div>
                </div>
                <Icon
                  name="chevron_right"
                  size={20}
                  className="shrink-0 text-on-surface-variant"
                />
              </button>
            ) : (
              <div className="flex items-center justify-between gap-4 p-4">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-surface-container-low text-on-surface-variant">
                    <GoogleMarkSvg />
                  </span>
                  <div className="flex min-w-0 flex-col">
                    <span className="text-label-lg text-on-surface">
                      Keamanan Kata Sandi
                    </span>
                    <span className="text-label-sm text-on-surface-variant">
                      Dikelola langsung oleh akun Google Anda
                    </span>
                  </div>
                </div>
              </div>
            )}

            <div className="flex items-center justify-between gap-4 p-4">
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-surface-variant text-primary">
                  <Icon name="cloud_done" size={20} />
                </span>
                <div className="flex min-w-0 flex-col">
                  <span className="text-label-lg text-on-surface">
                    Sinkronisasi Cloud
                  </span>
                  <span className="text-label-sm text-on-surface-variant">
                    Real-time Firebase
                  </span>
                </div>
              </div>
              <span
                className={`shrink-0 rounded-full px-2.5 py-0.5 text-label-sm ${
                  isOffline
                    ? 'bg-secondary-container/25 text-secondary'
                    : 'bg-surface-variant text-primary'
                }`}
              >
                {isOffline ? 'Offline' : 'Aktif'}
              </span>
            </div>
          </div>
        </section>

        {/* 4. Informasi & Keluar */}
        <section
          aria-label="Informasi dan Keluar Akun"
          className="flex flex-col gap-2"
        >
          <div className="divide-y divide-outline-variant/30 overflow-hidden rounded-xl border border-outline-variant/40 bg-surface-container-lowest shadow-ambient">
            <button
              type="button"
              onClick={() => setLegalModal('terms')}
              className="flex min-h-[48px] w-full items-center justify-between gap-4 p-4 text-left transition-colors hover:bg-surface-container-low"
            >
              <span className="text-label-lg text-on-surface">
                Syarat &amp; Ketentuan
              </span>
              <Icon
                name="open_in_new"
                size={20}
                className="text-on-surface-variant"
              />
            </button>
            <button
              type="button"
              onClick={() => setLegalModal('privacy')}
              className="flex min-h-[48px] w-full items-center justify-between gap-4 p-4 text-left transition-colors hover:bg-surface-container-low"
            >
              <span className="text-label-lg text-on-surface">
                Kebijakan Privasi
              </span>
              <Icon
                name="open_in_new"
                size={20}
                className="text-on-surface-variant"
              />
            </button>
            <div className="flex items-center justify-between gap-4 p-4">
              <span className="text-label-lg text-on-surface-variant">
                Versi Aplikasi Web
              </span>
              <span className="font-mono text-mono-md text-on-surface-variant">
                {APP_VERSION}
              </span>
            </div>
          </div>

          <button
            type="button"
            disabled={signingOut}
            onClick={() => void handleSignOut()}
            className="mt-1 inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-md border border-error/30 bg-error-container/50 px-6 py-3 text-label-lg text-error transition-colors duration-state ease-state hover:bg-error-container disabled:opacity-60"
          >
            <Icon name="logout" size={20} />
            <span>{signingOut ? 'Keluar...' : 'Keluar dari akun'}</span>
          </button>
        </section>
      </div>

      {/* ==================== TABLET & DESKTOP LAYOUT (>= 640px) ==================== */}
      <div className="hidden sm:grid sm:grid-cols-12 sm:items-start sm:gap-6">
        {/* Left Column (5 cols Tablet, 4 cols Desktop): Profile Summary + Legal + Logout */}
        <div className="flex flex-col gap-4 sm:col-span-5 lg:col-span-4">
          <section
            aria-label="Ringkasan Profil"
            className="flex flex-col items-center gap-4 rounded-xl border border-outline-variant/40 bg-surface-container-lowest p-6 text-center shadow-ambient"
          >
            <UserAvatar
              initials={initials}
              theme={avatarTheme}
              size="lg"
            />

            <div className="flex w-full min-w-0 flex-col items-center gap-1">
              <h2 className="max-w-full truncate font-display text-headline-md text-on-surface">
                {currentName}
              </h2>
              <AvatarThemeBadge theme={avatarTheme} />
              <p className="max-w-full truncate text-body-md text-on-surface-variant">
                {currentEmail || 'Akun Dompetin'}
              </p>
            </div>

            <span
              data-auth-provider={isGoogleUser ? 'google' : 'email'}
              className="inline-flex items-center gap-1.5 rounded-full bg-surface-container-low px-3 py-1 text-label-sm text-on-surface-variant"
            >
              {isGoogleUser ? (
                <GoogleMarkSvg />
              ) : (
                <Icon
                  name="mail"
                  size={16}
                  className="shrink-0 text-primary"
                />
              )}
              <span>
                {isGoogleUser ? 'Google' : 'Email & Kata Sandi'}
              </span>
            </span>

            {/* Tablet single sync row; Desktop detailed sync rows */}
            <div className="flex w-full items-center justify-between gap-2 border-t border-outline-variant/30 pt-4 text-left lg:hidden">
              <div className="flex items-center gap-1.5">
                <Icon
                  name="cloud_done"
                  size={18}
                  className="text-primary"
                />
                <span className="text-label-sm text-on-surface-variant">
                  Sync Real-Time
                </span>
              </div>
              <span
                className={`text-label-sm ${
                  isOffline ? 'text-secondary' : 'text-primary'
                }`}
              >
                {isOffline ? 'Offline' : 'Aktif'}
              </span>
            </div>

            <div className="hidden w-full flex-col gap-1.5 border-t border-outline-variant/30 pt-4 text-left lg:flex">
              <div className="flex items-center justify-between gap-2">
                <span className="text-label-sm text-on-surface-variant">
                  Sinkronisasi Cloud
                </span>
                <span
                  className={`text-label-sm ${
                    isOffline ? 'text-secondary' : 'text-primary'
                  }`}
                >
                  {isOffline ? 'Offline' : 'Real-Time'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-label-sm text-on-surface-variant">
                  Simpan Offline
                </span>
                <span className="text-label-sm text-on-surface">Siap</span>
              </div>
            </div>
          </section>

          {/* Informasi Legal & Versi */}
          <section
            aria-label="Informasi Legal"
            className="divide-y divide-outline-variant/30 overflow-hidden rounded-xl border border-outline-variant/40 bg-surface-container-lowest shadow-ambient"
          >
            <button
              type="button"
              onClick={() => setLegalModal('terms')}
              className="flex min-h-[48px] w-full items-center justify-between gap-4 px-6 py-3.5 text-left transition-colors hover:bg-surface-container-low"
            >
              <span className="text-label-lg text-on-surface">
                Syarat &amp; Ketentuan
              </span>
              <Icon
                name="open_in_new"
                size={18}
                className="text-on-surface-variant"
              />
            </button>
            <button
              type="button"
              onClick={() => setLegalModal('privacy')}
              className="flex min-h-[48px] w-full items-center justify-between gap-4 px-6 py-3.5 text-left transition-colors hover:bg-surface-container-low"
            >
              <span className="text-label-lg text-on-surface">
                Kebijakan Privasi
              </span>
              <Icon
                name="open_in_new"
                size={18}
                className="text-on-surface-variant"
              />
            </button>
            <div className="flex items-center justify-between gap-4 px-6 py-3.5">
              <span className="text-label-lg text-on-surface-variant">
                Versi Aplikasi Web
              </span>
              <span className="font-mono text-mono-md text-on-surface-variant">
                {APP_VERSION}
              </span>
            </div>
          </section>

          <button
            type="button"
            disabled={signingOut}
            onClick={() => void handleSignOut()}
            className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-md border border-error/30 bg-error-container/50 px-6 py-3 text-label-lg text-error transition-colors duration-state ease-state hover:bg-error-container disabled:opacity-60"
          >
            <Icon name="logout" size={20} />
            <span>{signingOut ? 'Keluar...' : 'Keluar dari akun'}</span>
          </button>
        </div>

        {/* Right Column (7 cols Tablet, 8 cols Desktop) */}
        <div className="flex flex-col gap-6 sm:col-span-7 lg:col-span-8">
          {/* Tablet Only: Keuangan & Aset */}
          <section
            aria-label="Keuangan dan Aset"
            className="flex flex-col gap-2 lg:hidden"
          >
            <h2 className="font-display text-title-md text-on-surface">
              Keuangan &amp; Aset
            </h2>
            <div className="divide-y divide-outline-variant/30 overflow-hidden rounded-xl border border-outline-variant/40 bg-surface-container-lowest shadow-ambient">
              <button
                type="button"
                onClick={() => navigateTo('dompet')}
                className="flex min-h-[60px] w-full items-center justify-between gap-4 p-4 text-left transition-colors hover:bg-surface-container-low"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-surface-variant text-primary">
                    <Icon name="wallet" size={20} />
                  </span>
                  <div className="flex min-w-0 flex-col">
                    <span className="text-label-lg text-on-surface">
                      Dompet &amp; Rekening
                    </span>
                    <span className="truncate text-label-sm text-on-surface-variant tabular-nums">
                      {walletSummaryText}
                    </span>
                  </div>
                </div>
                <Icon
                  name="chevron_right"
                  size={20}
                  className="shrink-0 text-on-surface-variant"
                />
              </button>

              <button
                type="button"
                onClick={() => navigateTo('tabungan')}
                className="flex min-h-[60px] w-full items-center justify-between gap-4 p-4 text-left transition-colors hover:bg-surface-container-low"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-secondary-container/25 text-secondary">
                    <Icon name="savings" size={20} />
                  </span>
                  <div className="flex min-w-0 flex-col">
                    <span className="text-label-lg text-on-surface">
                      Target Tabungan
                    </span>
                    <span className="truncate text-label-sm text-on-surface-variant tabular-nums">
                      {goalSummaryText}
                    </span>
                  </div>
                </div>
                <Icon
                  name="chevron_right"
                  size={20}
                  className="shrink-0 text-on-surface-variant"
                />
              </button>
            </div>
          </section>

          {/* Informasi Profil (Tablet & Desktop unified form card) */}
          <section
            aria-label="Informasi Profil"
            className="flex flex-col gap-4 rounded-xl border border-outline-variant/40 bg-surface-container-lowest p-6 shadow-ambient"
          >
            <h2 className="font-display text-title-md text-on-surface">
              <span className="lg:hidden">Profil, Keamanan &amp; Preferensi</span>
              <span className="hidden lg:inline">Informasi Profil</span>
            </h2>

            <form
              onSubmit={handleSaveProfile}
              className="grid grid-cols-12 items-end gap-4"
              noValidate
            >
              <div className="col-span-12 flex flex-col gap-1 sm:col-span-6">
                <label
                  htmlFor={wideNameId}
                  className="text-label-sm text-on-surface-variant"
                >
                  Nama lengkap
                </label>
                <input
                  id={wideNameId}
                  name="displayName"
                  type="text"
                  autoComplete="name"
                  required
                  maxLength={120}
                  value={nameInput}
                  aria-invalid={profileError ? 'true' : 'false'}
                  aria-describedby={profileError ? wideErrorId : undefined}
                  onChange={(e) => {
                    setNameInput(e.target.value);
                    if (profileError) setProfileError(null);
                    if (profileSaved) {
                      setProfileSaved(false);
                      setProfileStatusText(DEFAULT_PROFILE_HELPER);
                    }
                  }}
                  className="min-h-[44px] w-full rounded-md border border-outline-variant bg-surface-container-low px-4 py-2.5 text-body-md text-on-surface focus:border-primary focus:outline-none"
                />
              </div>

              <div className="col-span-12 flex flex-col gap-1 sm:col-span-6">
                <label
                  htmlFor={wideBirthId}
                  className="text-label-sm text-on-surface-variant"
                >
                  Tanggal lahir
                </label>
                <input
                  id={wideBirthId}
                  name="birthDate"
                  type="date"
                  autoComplete="bday"
                  max={todayMaxDate}
                  value={birthDateInput}
                  aria-invalid={profileError ? 'true' : 'false'}
                  aria-describedby={profileError ? wideErrorId : undefined}
                  onChange={(e) => {
                    setBirthDateInput(e.target.value);
                    if (profileError) setProfileError(null);
                    if (profileSaved) {
                      setProfileSaved(false);
                      setProfileStatusText(DEFAULT_PROFILE_HELPER);
                    }
                  }}
                  className="min-h-[44px] w-full rounded-md border border-outline-variant bg-surface-container-low px-4 py-2.5 text-body-md text-on-surface focus:border-primary focus:outline-none"
                />
              </div>

              <div className="hidden flex-col gap-1 lg:col-span-12 lg:flex">
                <label
                  htmlFor={wideEmailId}
                  className="text-label-sm text-on-surface-variant"
                >
                  Email terdaftar
                </label>
                <input
                  id={wideEmailId}
                  type="email"
                  value={currentEmail}
                  readOnly
                  className="min-h-[44px] w-full cursor-not-allowed rounded-md border border-outline-variant/60 bg-surface-container px-4 py-2.5 text-body-md text-on-surface-variant"
                />
              </div>

              {profileError ? (
                <p
                  id={wideErrorId}
                  role="alert"
                  className="col-span-12 text-label-sm text-error"
                >
                  {profileError}
                </p>
              ) : null}

              <div className="col-span-12 flex items-center justify-end gap-4 pt-1 lg:justify-between">
                <span
                  role="status"
                  className={`hidden text-label-sm lg:inline ${
                    profileSaved ? 'text-primary' : 'text-on-surface-variant'
                  }`}
                >
                  {profileStatusText}
                </span>
                <button
                  type="submit"
                  disabled={savingProfile}
                  className="min-h-[44px] shrink-0 rounded-md bg-primary px-6 py-2.5 text-label-lg text-primary-on transition-colors duration-state ease-state hover:bg-primary-container disabled:opacity-60"
                >
                  {savingProfile ? 'Menyimpan...' : 'Simpan perubahan'}
                </button>
              </div>
            </form>

            {/* Tablet-only password reset inside the same card */}
            <div className="flex items-center justify-between gap-4 border-t border-outline-variant/30 pt-4 lg:hidden">
              <div className="flex min-w-0 flex-col">
                <span className="text-label-lg text-on-surface">
                  {isGoogleUser ? 'Keamanan Kata Sandi' : 'Kata Sandi'}
                </span>
                <span
                  className={`text-label-sm ${
                    resetSent ? 'text-primary' : 'text-on-surface-variant'
                  }`}
                >
                  {isGoogleUser
                    ? 'Dikelola langsung oleh akun Google Anda'
                    : resetSubText}
                </span>
              </div>
              {!isGoogleUser ? (
                <button
                  type="button"
                  disabled={sendingReset}
                  onClick={() => void handlePasswordReset()}
                  className="min-h-[40px] shrink-0 rounded-md border border-outline-variant bg-surface-container-low px-3.5 py-2 text-label-sm text-primary transition-colors hover:bg-surface-variant disabled:opacity-60"
                >
                  {sendingReset ? 'Mengirim...' : 'Atur ulang'}
                </button>
              ) : null}
            </div>
          </section>

          {/* Desktop-only Keamanan & Akun card */}
          <section
            aria-label="Keamanan dan Akun"
            className="hidden flex-col gap-4 rounded-xl border border-outline-variant/40 bg-surface-container-lowest p-6 shadow-ambient lg:flex"
          >
            <h2 className="font-display text-title-md text-on-surface">
              Keamanan &amp; Akun
            </h2>

            {!isGoogleUser ? (
              <div className="flex items-center justify-between gap-4">
                <div className="flex min-w-0 flex-col">
                  <span className="text-label-lg text-on-surface">
                    Atur Ulang Kata Sandi
                  </span>
                  <span
                    className={`text-label-sm ${
                      resetSent ? 'text-primary' : 'text-on-surface-variant'
                    }`}
                  >
                    {resetSubText}
                  </span>
                </div>
                <button
                  type="button"
                  disabled={sendingReset}
                  onClick={() => void handlePasswordReset()}
                  className="min-h-[42px] shrink-0 rounded-md border border-outline-variant bg-surface-container-low px-4 py-2 text-label-sm text-primary transition-colors hover:bg-surface-variant disabled:opacity-60"
                >
                  {sendingReset ? 'Mengirim...' : 'Kirim tautan reset'}
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-surface-container-low">
                  <GoogleMarkSvg />
                </span>
                <div className="flex min-w-0 flex-col">
                  <span className="text-label-lg text-on-surface">
                    Keamanan Dikelola oleh Google
                  </span>
                  <span className="text-label-sm text-on-surface-variant">
                    Akun ini masuk menggunakan Google Sign-In sehingga kata
                    sandi dan pemulihan akun dikelola langsung oleh Google.
                  </span>
                </div>
              </div>
            )}
          </section>
        </div>
      </div>

      <LegalDocumentModal
        type={legalModal}
        onClose={() => setLegalModal(null)}
        acceptLabel="Tutup"
      />
    </div>
  );
}
