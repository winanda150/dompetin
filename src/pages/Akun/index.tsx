import { useEffect, useId, useMemo, useState, type FormEvent } from 'react';
import { DompetinLogoIcon } from '../../components/DompetinLogo';
import { Icon } from '../../components/Icon';
import {
  LegalDocumentModal,
  type LegalDocType,
} from '../../components/LegalDocumentModal';
import { ModalDialog } from '../../components/ModalDialog';
import {
  AvatarThemeBadge,
  getUserInitials,
  UserAvatar,
} from '../../components/UserAvatar';
import { useAuth } from '../../context/AuthContext';
import { useFinance } from '../../context/FinanceContext';
import { useAppNavigation } from '../../context/NavigationContext';
import { useTheme, type ThemeMode } from '../../context/ThemeContext';
import { useActiveAvatarTheme } from '../../hooks/useActiveAvatarTheme';
import { toLocalDateKey } from '../../utils/dateGrouping';
import { formatRupiah } from '../../utils/formatCurrency';
import {
  formatBirthDateId,
  isValidBirthDateString,
} from '../../utils/seasonalTheme';

const APP_VERSION = 'v1.4.0';

const THEME_OPTIONS: ReadonlyArray<{
  value: ThemeMode;
  label: string;
  description: string;
  icon: 'brightness_auto' | 'light_mode' | 'dark_mode';
}> = [
  {
    value: 'system',
    label: 'Ikuti Sistem',
    description: 'Menyesuaikan perangkat otomatis',
    icon: 'brightness_auto',
  },
  {
    value: 'light',
    label: 'Mode Terang',
    description: 'Tampilan cerah untuk siang hari',
    icon: 'light_mode',
  },
  {
    value: 'dark',
    label: 'Mode Gelap',
    description: 'Nyaman di mata saat minim cahaya',
    icon: 'dark_mode',
  },
];

function GoogleMarkSvg() {
  return (
    <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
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
  const { mode: themeMode, statusLabel: themeStatusLabel, badgeLabel: themeBadgeLabel, setMode: setThemeMode } =
    useTheme();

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

  // Modal states (unified Mobile Bottom Sheet + Tablet/Desktop Centered Modal via ModalDialog)
  const [avatarPreviewOpen, setAvatarPreviewOpen] = useState<boolean>(false);
  const [editProfileOpen, setEditProfileOpen] = useState<boolean>(false);
  const [themeModalOpen, setThemeModalOpen] = useState<boolean>(false);
  const [resetModalOpen, setResetModalOpen] = useState<boolean>(false);
  const [resetStep, setResetStep] = useState<'confirm' | 'sent'>('confirm');
  const [resetCooldown, setResetCooldown] = useState<number>(0);
  const [logoutModalOpen, setLogoutModalOpen] = useState<boolean>(false);
  const [legalModal, setLegalModal] = useState<LegalDocType | null>(null);

  // Edit profile form state
  const [nameInput, setNameInput] = useState<string>(currentName);
  const [birthDateInput, setBirthDateInput] = useState<string>(currentBirthDate);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [profileSaved, setProfileSaved] = useState<boolean>(false);
  const [savingProfile, setSavingProfile] = useState<boolean>(false);

  const [sendingReset, setSendingReset] = useState<boolean>(false);
  const [signingOut, setSigningOut] = useState<boolean>(false);

  const profileFormId = useId();
  const profileNameId = useId();
  const profileBirthId = useId();
  const profileErrorId = useId();

  useEffect(() => {
    setNameInput(currentName);
  }, [currentName]);

  useEffect(() => {
    setBirthDateInput(currentBirthDate);
  }, [currentBirthDate]);

  useEffect(() => {
    if (!profileSaved) return;
    const timer = window.setTimeout(() => setProfileSaved(false), 3000);
    return () => window.clearTimeout(timer);
  }, [profileSaved]);

  useEffect(() => {
    if (resetCooldown <= 0) return;
    const timer = window.setTimeout(
      () => setResetCooldown((prev) => Math.max(0, prev - 1)),
      1000
    );
    return () => window.clearTimeout(timer);
  }, [resetCooldown]);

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

  const profileSummaryLine = useMemo(
    () => `${currentName} • ${formattedBirthDateLong || 'Tanggal lahir belum diatur'}`,
    [currentName, formattedBirthDateLong]
  );

  const openEditProfileModal = () => {
    setNameInput(currentName);
    setBirthDateInput(currentBirthDate);
    setProfileError(null);
    setEditProfileOpen(true);
  };

  const openResetPasswordModal = () => {
    if (!currentEmail || isGoogleUser) return;
    setResetStep('confirm');
    setResetModalOpen(true);
  };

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
      setProfileSaved(true);
      setEditProfileOpen(false);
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

  const handleSendPasswordReset = async () => {
    if (!currentEmail || isGoogleUser || sendingReset) return;
    setSendingReset(true);
    try {
      await resetPassword(currentEmail);
      setResetStep('sent');
      setResetCooldown(30);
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
      setLogoutModalOpen(false);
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
  const previewLiveName = nameInput.trim() || currentName;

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
            <button
              type="button"
              onClick={() => setAvatarPreviewOpen(true)}
              aria-label="Lihat pratinjau profil"
              className="inline-flex shrink-0 rounded-full transition-opacity hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <UserAvatar
                initials={initials}
                theme={avatarTheme}
                size="md"
                photoUrl={user?.photoURL}
              />
            </button>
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
                <span>{formattedBirthDateLong || 'Belum diatur'}</span>
              </span>
            </div>

            <button
              type="button"
              onClick={openEditProfileModal}
              className="inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-md bg-surface-container-low px-4 py-2 text-label-lg text-primary transition-colors duration-state ease-state hover:bg-surface-variant"
            >
              <Icon name="edit" size={17} />
              <span>Edit Profil</span>
            </button>

            {profileSaved ? (
              <div
                role="status"
                aria-live="polite"
                className="flex w-full items-center justify-center gap-1.5 rounded-md bg-surface-variant px-3 py-1.5 text-label-sm text-primary"
              >
                <Icon name="check_circle" filled size={16} />
                <span>Profil berhasil diperbarui</span>
              </div>
            ) : null}
          </div>
        </section>

        {/* 2. Keuangan & Aset */}
        <section
          aria-label="Keuangan dan Aset"
          className="flex flex-col gap-2"
        >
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
                  <span className="truncate text-label-sm text-on-surface-variant">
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
                  <span className="truncate text-label-sm text-on-surface-variant">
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
            <button
              type="button"
              onClick={() => setThemeModalOpen(true)}
              className="flex min-h-[60px] w-full items-center justify-between gap-4 p-4 text-left transition-colors duration-state ease-state hover:bg-surface-container-low"
            >
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-surface-variant text-primary">
                  <Icon name="contrast" size={20} />
                </span>
                <div className="flex min-w-0 flex-col">
                  <span className="text-label-lg text-on-surface">
                    Tema Tampilan
                  </span>
                  <span className="truncate text-label-sm text-on-surface-variant">
                    {themeStatusLabel}
                  </span>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <span className="rounded-full bg-surface-container px-2.5 py-0.5 text-label-sm text-on-surface-variant">
                  {themeBadgeLabel}
                </span>
                <Icon
                  name="chevron_right"
                  size={20}
                  className="text-on-surface-variant"
                />
              </div>
            </button>

            {!isGoogleUser ? (
              <button
                type="button"
                onClick={openResetPasswordModal}
                className="flex min-h-[60px] w-full items-center justify-between gap-4 p-4 text-left transition-colors duration-state ease-state hover:bg-surface-container-low"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-surface-container-low text-on-surface-variant">
                    <Icon name="lock_reset" size={20} />
                  </span>
                  <div className="flex min-w-0 flex-col">
                    <span className="text-label-lg text-on-surface">
                      Atur Ulang Kata Sandi
                    </span>
                    <span className="truncate text-label-sm text-on-surface-variant">
                      Kirim tautan reset ke email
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
                name="chevron_right"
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
                name="chevron_right"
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
            onClick={() => setLogoutModalOpen(true)}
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
            <button
              type="button"
              onClick={() => setAvatarPreviewOpen(true)}
              aria-label="Lihat pratinjau profil"
              className="inline-flex rounded-full transition-opacity hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <UserAvatar
                initials={initials}
                theme={avatarTheme}
                size="lg"
                photoUrl={user?.photoURL}
              />
            </button>

            <div className="flex w-full min-w-0 flex-col items-center gap-1">
              <h2 className="max-w-full truncate font-display text-headline-md text-on-surface">
                {currentName}
              </h2>
              <AvatarThemeBadge theme={avatarTheme} />
              <p className="max-w-full truncate text-body-md text-on-surface-variant">
                {currentEmail || 'Akun Dompetin'}
              </p>
            </div>

            {/* Dual Pills: Auth Provider + Tanggal Lahir */}
            <div className="flex w-full flex-wrap items-center justify-center gap-1.5">
              <span
                data-auth-provider={isGoogleUser ? 'google' : 'email'}
                className="inline-flex items-center gap-1.5 rounded-full bg-surface-container-low px-2.5 py-1 text-[11px] font-medium text-on-surface-variant lg:px-3 lg:text-label-sm"
              >
                {isGoogleUser ? (
                  <GoogleMarkSvg />
                ) : (
                  <Icon
                    name="mail"
                    size={15}
                    className="shrink-0 text-primary"
                  />
                )}
                <span>{isGoogleUser ? 'Google' : 'Email & Sandi'}</span>
              </span>

              <span className="inline-flex items-center gap-1 rounded-full bg-surface-container-low px-2.5 py-1 text-[11px] font-medium text-on-surface-variant lg:px-3 lg:text-label-sm">
                <Icon
                  name="cake"
                  size={14}
                  className={
                    formattedBirthDateLong
                      ? 'shrink-0 text-primary'
                      : 'shrink-0 text-on-surface-variant/70'
                  }
                />
                <span>{formattedBirthDateLong || 'Belum diatur'}</span>
              </span>
            </div>

            {profileSaved ? (
              <div
                role="status"
                aria-live="polite"
                className="flex w-full items-center justify-center gap-1.5 rounded-md bg-surface-variant px-3 py-1.5 text-label-sm text-primary"
              >
                <Icon name="check_circle" filled size={16} />
                <span>Profil berhasil diperbarui</span>
              </div>
            ) : null}

            <div className="flex w-full items-center justify-between gap-2 border-t border-outline-variant/30 pt-4 text-left">
              <div className="flex items-center gap-1.5">
                <Icon name="cloud_done" size={18} className="text-primary" />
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
                name="chevron_right"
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
                name="chevron_right"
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
            onClick={() => setLogoutModalOpen(true)}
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
                    <span className="truncate text-label-sm text-on-surface-variant">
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
                    <span className="truncate text-label-sm text-on-surface-variant">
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

          {/* Keamanan & Preferensi (Tablet & Desktop unified list matching Stitch) */}
          <section
            aria-label="Keamanan dan Preferensi"
            className="flex flex-col gap-2"
          >
            <h2 className="font-display text-title-md text-on-surface">
              Keamanan &amp; Preferensi
            </h2>
            <div className="divide-y divide-outline-variant/30 overflow-hidden rounded-xl border border-outline-variant/40 bg-surface-container-lowest shadow-ambient">
              <button
                type="button"
                onClick={openEditProfileModal}
                className="flex min-h-[60px] w-full items-center justify-between gap-4 p-4 text-left transition-colors duration-state ease-state hover:bg-surface-container-low"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-surface-variant text-primary">
                    <Icon name="person" size={20} />
                  </span>
                  <div className="flex min-w-0 flex-col">
                    <span className="text-label-lg text-on-surface">
                      Informasi Profil
                    </span>
                    <span className="truncate text-label-sm text-on-surface-variant">
                      {profileSummaryLine}
                    </span>
                  </div>
                </div>
                <Icon
                  name="chevron_right"
                  size={20}
                  className="shrink-0 text-on-surface-variant"
                />
              </button>

              {!isGoogleUser ? (
                <button
                  type="button"
                  onClick={openResetPasswordModal}
                  className="flex min-h-[60px] w-full items-center justify-between gap-4 p-4 text-left transition-colors duration-state ease-state hover:bg-surface-container-low"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-surface-container-low text-on-surface-variant">
                      <Icon name="lock_reset" size={20} />
                    </span>
                    <div className="flex min-w-0 flex-col">
                      <span className="text-label-lg text-on-surface">
                        Atur Ulang Kata Sandi
                      </span>
                      <span className="truncate text-label-sm text-on-surface-variant">
                        Kirim tautan reset ke email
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
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-surface-container-low">
                      <GoogleMarkSvg />
                    </span>
                    <div className="flex min-w-0 flex-col">
                      <span className="text-label-lg text-on-surface">
                        Keamanan Dikelola oleh Google
                      </span>
                      <span className="text-label-sm text-on-surface-variant">
                        Kata sandi dan pemulihan akun dikelola langsung oleh Google.
                      </span>
                    </div>
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={() => setThemeModalOpen(true)}
                className="flex min-h-[60px] w-full items-center justify-between gap-4 p-4 text-left transition-colors duration-state ease-state hover:bg-surface-container-low"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-surface-variant text-primary">
                    <Icon name="contrast" size={20} />
                  </span>
                  <div className="flex min-w-0 flex-col">
                    <span className="text-label-lg text-on-surface">
                      Tema Tampilan
                    </span>
                    <span className="truncate text-label-sm text-on-surface-variant">
                      {themeStatusLabel}
                    </span>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <span className="rounded-full bg-surface-container px-2.5 py-0.5 text-label-sm text-on-surface-variant">
                    {themeBadgeLabel}
                  </span>
                  <Icon
                    name="chevron_right"
                    size={20}
                    className="text-on-surface-variant"
                  />
                </div>
              </button>

              <div className="hidden items-center justify-between gap-4 p-4 lg:flex">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-surface-variant text-primary">
                    <Icon name="cloud_done" size={20} />
                  </span>
                  <div className="flex min-w-0 flex-col">
                    <span className="text-label-lg text-on-surface">
                      Sinkronisasi Cloud &amp; Offline
                    </span>
                    <span className="text-label-sm text-on-surface-variant">
                      Real-time Firebase • Simpan offline siap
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
        </div>
      </div>

      {/* ==================== MODAL PRATINJAU AVATAR ==================== */}
      <ModalDialog
        open={avatarPreviewOpen}
        onClose={() => setAvatarPreviewOpen(false)}
        title="Foto Profil Akun"
        maxWidthClass="max-w-md"
      >
        <div className="flex flex-col items-center gap-4 text-center">
          <UserAvatar
            initials={initials}
            theme={avatarTheme}
            size="xl"
            photoUrl={user?.photoURL}
          />

          <div className="flex w-full min-w-0 flex-col items-center gap-1">
            <div className="flex flex-wrap items-center justify-center gap-2">
              <h3 className="font-display text-title-md text-on-surface">
                {currentName}
              </h3>
              <AvatarThemeBadge theme={avatarTheme} compact />
            </div>
            <p className="max-w-full truncate text-body-md text-on-surface-variant">
              {currentEmail || 'Akun Dompetin'}
            </p>
          </div>

          <div className="grid w-full grid-cols-2 gap-3 pt-1">
            <button
              type="button"
              onClick={() => setAvatarPreviewOpen(false)}
              className="min-h-[44px] w-full rounded-md border border-outline-variant bg-surface-container-low px-4 py-2.5 text-label-lg text-on-surface transition-colors hover:bg-surface-container"
            >
              Tutup
            </button>
            <button
              type="button"
              onClick={() => {
                setAvatarPreviewOpen(false);
                openEditProfileModal();
              }}
              className="min-h-[44px] w-full rounded-md bg-primary px-4 py-2.5 text-label-lg text-primary-on transition-colors hover:bg-primary-container"
            >
              Edit Profil
            </button>
          </div>
        </div>
      </ModalDialog>

      {/* ==================== MODAL EDIT PROFIL ==================== */}
      <ModalDialog
        open={editProfileOpen}
        onClose={() => {
          setEditProfileOpen(false);
          setProfileError(null);
        }}
        title="Edit Profil"
        subtitle="Perbarui nama tampilan & tanggal lahir"
        maxWidthClass="max-w-md"
      >
        <div className="mb-4 flex items-center gap-3 rounded-xl border border-outline-variant/30 bg-surface-container-low p-3">
          <UserAvatar
            initials={getUserInitials(previewLiveName || currentEmail)}
            theme={avatarTheme}
            size="md"
            photoUrl={user?.photoURL}
          />
          <div className="flex min-w-0 flex-col">
            <span className="truncate text-label-lg text-on-surface">
              {previewLiveName}
            </span>
            <span className="truncate text-label-sm text-on-surface-variant">
              {currentEmail || 'Akun Dompetin'}
            </span>
          </div>
        </div>

        <form
          id={profileFormId}
          onSubmit={handleSaveProfile}
          className="flex flex-col gap-4"
        >
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor={profileNameId}
              className="inline-flex items-center gap-1.5 text-label-sm text-on-surface-variant"
            >
              <Icon name="person" size={16} className="text-primary" />
              <span>Nama lengkap</span>
            </label>
            <input
              id={profileNameId}
              type="text"
              value={nameInput}
              maxLength={120}
              placeholder="Masukkan nama lengkap"
              aria-invalid={profileError ? 'true' : 'false'}
              aria-describedby={profileError ? profileErrorId : undefined}
              onChange={(e) => {
                setNameInput(e.target.value);
                if (profileError) setProfileError(null);
              }}
              className="min-h-[44px] w-full rounded-md border border-outline-variant bg-surface-container-low px-4 py-2.5 text-body-md text-on-surface focus:border-primary focus:outline-none"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor={profileBirthId}
              className="inline-flex items-center gap-1.5 text-label-sm text-on-surface-variant"
            >
              <Icon name="cake" size={16} className="text-primary" />
              <span>Tanggal lahir</span>
            </label>
            <input
              id={profileBirthId}
              type="date"
              autoComplete="bday"
              max={todayMaxDate}
              value={birthDateInput}
              aria-invalid={profileError ? 'true' : 'false'}
              aria-describedby={profileError ? profileErrorId : undefined}
              onChange={(e) => {
                setBirthDateInput(e.target.value);
                if (profileError) setProfileError(null);
              }}
              className="min-h-[44px] w-full rounded-md border border-outline-variant bg-surface-container-low px-4 py-2.5 text-body-md text-on-surface focus:border-primary focus:outline-none"
            />
          </div>

          {profileError ? (
            <p id={profileErrorId} role="alert" className="text-label-sm text-error">
              {profileError}
            </p>
          ) : null}

          <div className="grid grid-cols-2 gap-3 pt-1">
            <button
              type="button"
              onClick={() => {
                setEditProfileOpen(false);
                setProfileError(null);
              }}
              className="min-h-[44px] rounded-md border border-outline-variant bg-surface-container-low px-4 py-2.5 text-label-lg text-on-surface transition-colors hover:bg-surface-container"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={savingProfile}
              className="min-h-[44px] rounded-md bg-primary px-4 py-2.5 text-label-lg text-primary-on transition-colors hover:bg-primary-container disabled:opacity-60"
            >
              {savingProfile ? 'Menyimpan...' : 'Simpan'}
            </button>
          </div>
        </form>
      </ModalDialog>

      {/* ==================== MODAL TEMA TAMPILAN ==================== */}
      <ModalDialog
        open={themeModalOpen}
        onClose={() => setThemeModalOpen(false)}
        title="Tema Tampilan"
        subtitle="Tersimpan otomatis di perangkat ini"
        maxWidthClass="max-w-md"
      >
        <div className="flex flex-col gap-2">
          {THEME_OPTIONS.map((option) => {
            const selected = themeMode === option.value;
            return (
              <button
                key={option.value}
                type="button"
                aria-pressed={selected}
                onClick={() => {
                  setThemeMode(option.value);
                  setThemeModalOpen(false);
                }}
                className={`flex w-full items-center justify-between gap-3 rounded-xl border p-3 text-left transition-colors ${
                  selected
                    ? 'border-primary bg-surface-variant/60'
                    : 'border-outline-variant/40 hover:bg-surface-container-low'
                }`}
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-md ${
                      selected
                        ? 'bg-surface-container-lowest text-primary'
                        : 'bg-surface-container-low text-on-surface-variant'
                    }`}
                  >
                    <Icon name={option.icon} size={20} />
                  </span>
                  <div className="flex min-w-0 flex-col">
                    <span className="text-label-lg text-on-surface">
                      {option.label}
                    </span>
                    <span className="text-label-sm text-on-surface-variant">
                      {option.description}
                    </span>
                  </div>
                </div>
                {selected ? (
                  <Icon
                    name="check_circle"
                    filled
                    size={20}
                    className="shrink-0 text-primary"
                  />
                ) : null}
              </button>
            );
          })}
        </div>
      </ModalDialog>

      {/* ==================== MODAL ATUR ULANG KATA SANDI (2 LANGKAH) ==================== */}
      <ModalDialog
        open={resetModalOpen}
        onClose={() => setResetModalOpen(false)}
        title="Atur Ulang Kata Sandi"
        subtitle="Verifikasi keamanan akun Dompetin"
        maxWidthClass="max-w-md"
      >
        {resetStep === 'confirm' ? (
          <div className="flex flex-col gap-4">
            <div className="flex items-center gap-3 rounded-xl border border-outline-variant/30 bg-surface-container-low p-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-surface-variant text-primary">
                <Icon name="mark_email_unread" size={20} />
              </span>
              <div className="flex min-w-0 flex-col">
                <span className="text-label-sm text-on-surface-variant">
                  Kirim tautan reset ke
                </span>
                <span className="truncate text-label-lg text-on-surface">
                  {currentEmail}
                </span>
              </div>
            </div>

            <p className="text-body-md leading-relaxed text-on-surface-variant">
              Kami akan mengirimkan tautan aman untuk membuat kata sandi baru.
              Tautan ini hanya berlaku selama{' '}
              <strong className="font-medium text-on-surface">15 menit</strong>.
            </p>

            <div className="flex items-start gap-2 rounded-lg bg-surface-container-low px-3 py-2.5 text-on-surface-variant">
              <Icon
                name="info"
                size={16}
                className="mt-0.5 shrink-0 text-primary"
              />
              <span className="text-label-sm">
                Periksa folder Kotak Masuk atau Spam apabila email belum
                terlihat.
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-1">
              <button
                type="button"
                onClick={() => setResetModalOpen(false)}
                className="min-h-[44px] w-full rounded-md border border-outline-variant bg-surface-container-low px-4 py-2.5 text-label-lg text-on-surface transition-colors hover:bg-surface-container"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={sendingReset}
                onClick={() => void handleSendPasswordReset()}
                className="min-h-[44px] w-full rounded-md bg-primary px-4 py-2.5 text-label-lg text-primary-on transition-colors hover:bg-primary-container disabled:opacity-60"
              >
                {sendingReset ? 'Mengirim...' : 'Kirim Tautan'}
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-4 pt-1 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-surface-variant text-primary">
              <Icon name="mark_email_read" filled size={26} />
            </div>

            <div className="flex flex-col gap-1">
              <h4 className="font-display text-title-md text-on-surface">
                Tautan Reset Terkirim
              </h4>
              <p className="text-body-md leading-relaxed text-on-surface-variant">
                Silakan cek kotak masuk{' '}
                <strong className="font-medium text-on-surface">
                  {currentEmail}
                </strong>{' '}
                dan ikuti instruksi untuk mengganti kata sandi Anda.
              </p>
            </div>

            <div className="flex items-center justify-center gap-1.5 text-label-sm text-on-surface-variant">
              {resetCooldown > 0 ? (
                <span>
                  Belum menerima email? Kirim ulang dalam{' '}
                  <strong className="text-on-surface">{resetCooldown}d</strong>
                </span>
              ) : (
                <button
                  type="button"
                  disabled={sendingReset}
                  onClick={() => void handleSendPasswordReset()}
                  className="text-label-sm text-primary hover:underline disabled:opacity-60"
                >
                  {sendingReset ? 'Mengirim ulang...' : 'Kirim ulang tautan'}
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => setResetModalOpen(false)}
              className="min-h-[44px] w-full rounded-md bg-primary px-4 py-2.5 text-label-lg text-primary-on transition-colors hover:bg-primary-container"
            >
              Selesai
            </button>
          </div>
        )}
      </ModalDialog>

      {/* ==================== MODAL KONFIRMASI KELUAR ==================== */}
      <ModalDialog
        open={logoutModalOpen}
        onClose={() => setLogoutModalOpen(false)}
        title="Keluar dari akun?"
        maxWidthClass="max-w-md"
      >
        <div className="flex flex-col items-center gap-4 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-error-container/50 text-error">
            <Icon name="logout" size={24} />
          </div>

          <p className="text-body-md leading-relaxed text-on-surface-variant">
            Data keuangan Anda tetap tersimpan aman di cloud. Anda perlu masuk
            kembali untuk mengakses Dompetin di perangkat ini.
          </p>

          <div className="grid w-full grid-cols-2 gap-3 pt-1">
            <button
              type="button"
              onClick={() => setLogoutModalOpen(false)}
              className="min-h-[44px] w-full rounded-md border border-outline-variant bg-surface-container-low px-4 py-2.5 text-label-lg text-on-surface transition-colors hover:bg-surface-container"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={signingOut}
              onClick={() => void handleSignOut()}
              className="min-h-[44px] w-full rounded-md bg-error px-4 py-2.5 text-label-lg text-error-on transition-opacity hover:opacity-90 disabled:opacity-60"
            >
              {signingOut ? 'Keluar...' : 'Keluar'}
            </button>
          </div>
        </div>
      </ModalDialog>

      <LegalDocumentModal
        type={legalModal}
        onClose={() => setLegalModal(null)}
        acceptLabel="Mengerti"
      />
    </div>
  );
}
