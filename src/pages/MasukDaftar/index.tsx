import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from 'react';
import { DompetinLogoIcon } from '../../components/DompetinLogo';
import { Icon } from '../../components/Icon';
import { ModalDialog } from '../../components/ModalDialog';
import { useAuth } from '../../context/AuthContext';

type AuthCardState = 'login' | 'register' | 'forgot' | 'reset-sent';
type LegalDocType = 'terms' | 'privacy';
type SubmittingAction = 'login' | 'register' | 'google' | 'reset' | 'resend' | null;

function ErrorAlert({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <div
      role="alert"
      className="flex w-full items-start gap-1.5 rounded-md bg-error-container px-4 py-2.5 text-left text-body-md text-error-on-container"
    >
      <Icon name="error" size={18} className="mt-0.5 shrink-0" />
      <span>{message}</span>
    </div>
  );
}

export default function MasukDaftarPage() {
  const {
    signInEmail,
    signUpEmail,
    signInGoogle,
    resetPassword,
  } = useAuth();

  const [cardState, setCardState] = useState<AuthCardState>('login');
  const [displayName, setDisplayName] = useState<string>('');
  const [email, setEmail] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [rememberSession, setRememberSession] = useState<boolean>(true);
  const [acceptedLegal, setAcceptedLegal] = useState<boolean>(false);
  const [legalModal, setLegalModal] = useState<LegalDocType | null>(null);
  const [submittingAction, setSubmittingAction] = useState<SubmittingAction>(null);
  const isSubmitting = submittingAction !== null;
  const googleAttemptIdRef = useRef(0);
  const loginTabRef = useRef<HTMLButtonElement | null>(null);
  const registerTabRef = useRef<HTMLButtonElement | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [resendInfo, setResendInfo] = useState<string | null>(null);

  useEffect(() => {
    if (submittingAction !== 'google') return;

    let hasBlurred = !document.hasFocus();
    const handleBlur = () => {
      hasBlurred = true;
    };
    const handleFocus = () => {
      if (!hasBlurred) return;
      setSubmittingAction((prev) => (prev === 'google' ? null : prev));
    };

    window.addEventListener('blur', handleBlur);
    window.addEventListener('focus', handleFocus);
    return () => {
      window.removeEventListener('blur', handleBlur);
      window.removeEventListener('focus', handleFocus);
    };
  }, [submittingAction]);

  const switchTab = (target: 'login' | 'register') => {
    googleAttemptIdRef.current += 1;
    setCardState(target);
    setShowPassword(false);
    setErrorMsg(null);
    setResendInfo(null);
  };

  const handleTabListKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (
      e.key !== 'ArrowLeft' &&
      e.key !== 'ArrowRight' &&
      e.key !== 'Home' &&
      e.key !== 'End'
    ) {
      return;
    }
    e.preventDefault();
    const target: 'login' | 'register' =
      e.key === 'Home'
        ? 'login'
        : e.key === 'End'
          ? 'register'
          : cardState === 'login'
            ? 'register'
            : 'login';
    switchTab(target);
    if (target === 'login') {
      loginTabRef.current?.focus();
    } else {
      registerTabRef.current?.focus();
    }
  };

  const handleLoginSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    if (!email.trim() || !password) {
      setErrorMsg('Masukkan email dan kata sandi Anda terlebih dulu.');
      return;
    }
    googleAttemptIdRef.current += 1;
    setSubmittingAction('login');
    setErrorMsg(null);
    try {
      await signInEmail(email, password, rememberSession);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal masuk ke akun Dompetin.'
      );
    } finally {
      setSubmittingAction(null);
    }
  };

  const handleRegisterSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    if (!displayName.trim()) {
      setErrorMsg('Masukkan nama lengkap Anda terlebih dulu.');
      return;
    }
    if (displayName.trim().length > 120) {
      setErrorMsg('Nama lengkap maksimal terdiri dari 120 karakter.');
      return;
    }
    if (!email.trim()) {
      setErrorMsg('Masukkan alamat email aktif Anda.');
      return;
    }
    if (password.length < 6) {
      setErrorMsg('Kata sandi minimal terdiri dari 6 karakter.');
      return;
    }
    if (!acceptedLegal) {
      setErrorMsg(
        'Centang persetujuan Syarat & Ketentuan dan Kebijakan Privasi terlebih dulu.'
      );
      return;
    }

    googleAttemptIdRef.current += 1;
    setSubmittingAction('register');
    setErrorMsg(null);
    try {
      await signUpEmail({
        displayName,
        email,
        password,
      });
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal mendaftarkan akun baru.'
      );
    } finally {
      setSubmittingAction(null);
    }
  };

  const handleResetSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    if (!email.trim()) {
      setErrorMsg('Masukkan alamat email yang terdaftar pada akun Anda.');
      return;
    }

    googleAttemptIdRef.current += 1;
    setSubmittingAction('reset');
    setErrorMsg(null);
    setResendInfo(null);
    try {
      await resetPassword(email);
      setCardState('reset-sent');
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Gagal mengirim tautan reset kata sandi.'
      );
    } finally {
      setSubmittingAction(null);
    }
  };

  const handleResendReset = async () => {
    if (isSubmitting) return;
    googleAttemptIdRef.current += 1;
    setSubmittingAction('resend');
    setErrorMsg(null);
    setResendInfo(null);
    try {
      await resetPassword(email);
      setResendInfo('Tautan reset baru telah dikirim ulang ke email Anda.');
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal mengirim ulang tautan.'
      );
    } finally {
      setSubmittingAction(null);
    }
  };

  const handleGoogleSignIn = async () => {
    if (isSubmitting) return;
    const attemptId = ++googleAttemptIdRef.current;
    setSubmittingAction('google');
    setErrorMsg(null);
    try {
      await signInGoogle();
    } catch (err) {
      if (googleAttemptIdRef.current === attemptId) {
        setErrorMsg(
          err instanceof Error ? err.message : 'Gagal masuk menggunakan Google.'
        );
      }
    } finally {
      if (googleAttemptIdRef.current === attemptId) {
        setSubmittingAction((prev) => (prev === 'google' ? null : prev));
      }
    }
  };

  const trustFooter = (
    <>
      <Icon name="cloud_done" size={16} className="text-primary" />
      <span>Sinkronisasi real-time aman dengan Firebase</span>
    </>
  );

  return (
    <div className="flex min-h-dvh w-full flex-col justify-center bg-surface px-page-margin py-6 text-on-surface md:px-8 lg:justify-start lg:p-0">
      {/* Header Brand untuk Mobile (< 768px) */}
      <header className="flex w-full flex-col items-center gap-2 pb-6 text-center md:hidden">
        <DompetinLogoIcon size={48} className="h-12 w-12" />
        <div className="flex flex-col gap-1">
          <span className="font-display text-headline-lg text-on-surface">
            Dompetin
          </span>
          <p className="text-body-md text-on-surface-variant">
            Kelola arus kas &amp; saldo di semua perangkat secara real-time.
          </p>
        </div>
      </header>

      {/* Wrapper Split: 1 Kartu Split (Tablet md) / Full-bleed 50-50 (Desktop lg) */}
      <div className="flex w-full flex-col md:grid md:grid-cols-12 md:overflow-hidden md:rounded-xl md:border md:border-outline-variant/40 md:bg-surface-container-lowest md:shadow-ambient lg:min-h-dvh lg:rounded-none lg:border-0 lg:bg-transparent lg:shadow-none">
        {/* Panel Kiri Value Showcase (Tablet & Desktop) */}
        <section
          aria-label="Keunggulan Dompetin"
          className="hidden bg-primary text-primary-on md:col-span-5 md:flex md:flex-col md:justify-between md:gap-6 md:p-8 lg:col-span-6 lg:min-h-dvh lg:items-center lg:justify-center lg:gap-8 lg:text-center"
        >
          <div className="flex items-center gap-2.5 lg:justify-center">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-surface-container-lowest p-1.5">
              <DompetinLogoIcon size={28} className="h-full w-full" />
            </div>
            <span className="font-display text-headline-md text-primary-on">
              Dompetin
            </span>
          </div>

          <div className="flex flex-col gap-4 lg:max-w-md lg:items-center lg:gap-2">
            <h2 className="font-display text-title-md text-primary-on lg:text-display-lg">
              Keuangan rapi, pikiran tenang.
            </h2>
            <p className="text-body-md text-primary-on-container lg:text-body-lg">
              Satu akun untuk mencatat transaksi harian, memantau batas belanja,
              dan menjaga progres tabungan secara real-time.
            </p>
          </div>

          <div className="flex items-center gap-1.5 text-primary-on-container">
            <Icon name="lock" size={16} />
            <span className="text-label-sm">Data Pribadi Terenkripsi</span>
          </div>
        </section>

        {/* Kolom Kanan Form Autentikasi */}
        <main className="flex flex-col md:col-span-7 md:justify-center md:p-8 lg:col-span-6 lg:min-h-dvh lg:items-center lg:bg-surface lg:p-8">
          <div className="flex w-full flex-col gap-4 rounded-xl border border-outline-variant/40 bg-surface-container-lowest p-6 shadow-ambient md:gap-6 md:rounded-none md:border-0 md:bg-transparent md:p-0 md:shadow-none lg:max-w-md lg:rounded-xl lg:border lg:border-outline-variant/40 lg:bg-surface-container-lowest lg:p-8 lg:shadow-ambient">
            {cardState === 'login' || cardState === 'register' ? (
              <div className="flex flex-col gap-4 md:gap-6">
                <div className="flex flex-col gap-1">
                  <h1 className="font-display text-title-md text-on-surface md:text-headline-lg">
                    {cardState === 'login'
                      ? 'Masuk ke Dompetin'
                      : 'Daftar akun Dompetin'}
                  </h1>
                  <p className="text-body-md text-on-surface-variant">
                    {cardState === 'login'
                      ? 'Gunakan akun email atau Google untuk mengakses dompetmu.'
                      : 'Buat akun gratis untuk mencatat arus kas dan target tabunganmu.'}
                  </p>
                </div>

                <div
                  role="tablist"
                  aria-label="Pilih mode autentikasi"
                  onKeyDown={handleTabListKeyDown}
                  className="grid grid-cols-2 gap-1 rounded-md bg-surface-container-low p-1"
                >
                  <button
                    ref={loginTabRef}
                    id="tab-login"
                    type="button"
                    role="tab"
                    aria-selected={cardState === 'login'}
                    aria-controls="panel-auth"
                    tabIndex={cardState === 'login' ? 0 : -1}
                    onClick={() => switchTab('login')}
                    className={`min-h-[44px] rounded-sm px-4 py-2 text-label-lg transition-colors duration-state ease-state lg:py-2.5 ${
                      cardState === 'login'
                        ? 'bg-surface-container-lowest text-primary shadow-sm'
                        : 'text-on-surface-variant hover:text-on-surface'
                    }`}
                  >
                    Masuk
                  </button>
                  <button
                    ref={registerTabRef}
                    id="tab-register"
                    type="button"
                    role="tab"
                    aria-selected={cardState === 'register'}
                    aria-controls="panel-auth"
                    tabIndex={cardState === 'register' ? 0 : -1}
                    onClick={() => switchTab('register')}
                    className={`min-h-[44px] rounded-sm px-4 py-2 text-label-lg transition-colors duration-state ease-state lg:py-2.5 ${
                      cardState === 'register'
                        ? 'bg-surface-container-lowest text-primary shadow-sm'
                        : 'text-on-surface-variant hover:text-on-surface'
                    }`}
                  >
                    Daftar
                  </button>
                </div>

                <div
                  id="panel-auth"
                  role="tabpanel"
                  aria-labelledby={
                    cardState === 'login' ? 'tab-login' : 'tab-register'
                  }
                >
                {cardState === 'login' ? (
                  <form
                    onSubmit={handleLoginSubmit}
                    className="flex flex-col gap-4"
                    noValidate
                  >
                    <div className="flex flex-col gap-1">
                      <label
                        htmlFor="login-email"
                        className="text-label-sm text-on-surface-variant"
                      >
                        Email
                      </label>
                      <input
                        id="login-email"
                        name="email"
                        type="email"
                        required
                        spellCheck={false}
                        autoComplete="username"
                        enterKeyHint="next"
                        placeholder="nama@email.com"
                        value={email}
                        onChange={(e) => {
                          setEmail(e.target.value);
                          if (errorMsg) setErrorMsg(null);
                        }}
                        className="min-h-[44px] w-full rounded-md border border-outline-variant/60 bg-surface-container-low px-4 py-2.5 text-body-md text-on-surface placeholder:text-on-surface-variant/60 focus:border-primary focus:outline-none lg:py-3"
                      />
                    </div>

                    <div className="flex flex-col gap-1">
                      <div className="flex items-center justify-between gap-2">
                        <label
                          htmlFor="login-password"
                          className="text-label-sm text-on-surface-variant"
                        >
                          Kata sandi
                        </label>
                        <button
                          type="button"
                          onClick={() => {
                            setCardState('forgot');
                            setShowPassword(false);
                            setErrorMsg(null);
                          }}
                          className="-my-2.5 inline-flex min-h-[44px] items-center px-1 text-label-sm text-primary hover:underline"
                        >
                          Lupa kata sandi?
                        </button>
                      </div>
                      <div className="relative">
                        <input
                          id="login-password"
                          name="password"
                          type={showPassword ? 'text' : 'password'}
                          required
                          autoComplete="current-password"
                          enterKeyHint="done"
                          placeholder="Masukkan kata sandi"
                          value={password}
                          onChange={(e) => {
                            setPassword(e.target.value);
                            if (errorMsg) setErrorMsg(null);
                          }}
                          className="min-h-[44px] w-full rounded-md border border-outline-variant/60 bg-surface-container-low pl-4 pr-12 py-2.5 text-body-md text-on-surface placeholder:text-on-surface-variant/60 focus:border-primary focus:outline-none lg:py-3"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((prev) => !prev)}
                          aria-label={
                            showPassword
                              ? 'Sembunyikan kata sandi'
                              : 'Tampilkan kata sandi'
                          }
                          aria-pressed={showPassword}
                          className="absolute right-0.5 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full text-on-surface-variant transition-colors duration-state ease-state hover:bg-surface-variant hover:text-on-surface"
                        >
                          <Icon
                            name={showPassword ? 'visibility_off' : 'visibility'}
                            size={18}
                          />
                        </button>
                      </div>
                    </div>

                    <div className="flex items-start gap-2.5">
                      <span className="flex h-5 shrink-0 items-center">
                        <input
                          id="login-remember"
                          type="checkbox"
                          checked={rememberSession}
                          onChange={(e) => setRememberSession(e.target.checked)}
                          className="m-0 h-4 w-4 cursor-pointer rounded accent-[#005F49]"
                        />
                      </span>
                      <label
                        htmlFor="login-remember"
                        className="cursor-pointer text-body-md leading-snug text-on-surface-variant"
                      >
                        Ingat sesi saya di perangkat ini
                      </label>
                    </div>

                    <ErrorAlert message={errorMsg} />

                    <button
                      type="submit"
                      disabled={isSubmitting}
                      aria-label={
                        submittingAction === 'login' ? 'Memproses...' : undefined
                      }
                      className={`inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-md bg-primary px-6 py-3 text-label-lg text-primary-on transition-colors duration-state ease-state enabled:hover:bg-primary-container ${
                        submittingAction === 'login' ? 'opacity-60' : ''
                      }`}
                    >
                      {submittingAction === 'login' ? (
                        <span
                          aria-hidden="true"
                          className="h-5 w-5 animate-spin rounded-full border-2 border-primary-on/30 border-t-primary-on"
                        />
                      ) : (
                        <span>Masuk ke Dompetin</span>
                      )}
                    </button>
                  </form>
                ) : (
                  <form
                    onSubmit={handleRegisterSubmit}
                    className="flex flex-col gap-4"
                    noValidate
                  >
                    <div className="flex flex-col gap-1">
                      <label
                        htmlFor="register-name"
                        className="text-label-sm text-on-surface-variant"
                      >
                        Nama lengkap
                      </label>
                      <input
                        id="register-name"
                        name="fullname"
                        type="text"
                        required
                        maxLength={120}
                        autoComplete="name"
                        enterKeyHint="next"
                        placeholder="Contoh: Raka Pratama"
                        value={displayName}
                        onChange={(e) => {
                          setDisplayName(e.target.value);
                          if (errorMsg) setErrorMsg(null);
                        }}
                        className="min-h-[44px] w-full rounded-md border border-outline-variant/60 bg-surface-container-low px-4 py-2.5 text-body-md text-on-surface placeholder:text-on-surface-variant/60 focus:border-primary focus:outline-none lg:py-3"
                      />
                    </div>

                    <div className="flex flex-col gap-1">
                      <label
                        htmlFor="register-email"
                        className="text-label-sm text-on-surface-variant"
                      >
                        Email
                      </label>
                      <input
                        id="register-email"
                        name="email"
                        type="email"
                        required
                        maxLength={254}
                        spellCheck={false}
                        autoComplete="username"
                        enterKeyHint="next"
                        placeholder="nama@email.com"
                        value={email}
                        onChange={(e) => {
                          setEmail(e.target.value);
                          if (errorMsg) setErrorMsg(null);
                        }}
                        className="min-h-[44px] w-full rounded-md border border-outline-variant/60 bg-surface-container-low px-4 py-2.5 text-body-md text-on-surface placeholder:text-on-surface-variant/60 focus:border-primary focus:outline-none lg:py-3"
                      />
                    </div>

                    <div className="flex flex-col gap-1">
                      <label
                        htmlFor="register-password"
                        className="text-label-sm text-on-surface-variant"
                      >
                        Kata sandi baru
                      </label>
                      <div className="relative">
                        <input
                          id="register-password"
                          name="new-password"
                          type={showPassword ? 'text' : 'password'}
                          required
                          minLength={6}
                          autoComplete="new-password"
                          enterKeyHint="done"
                          placeholder="Minimal 6 karakter"
                          value={password}
                          onChange={(e) => {
                            setPassword(e.target.value);
                            if (errorMsg) setErrorMsg(null);
                          }}
                          className="min-h-[44px] w-full rounded-md border border-outline-variant/60 bg-surface-container-low pl-4 pr-12 py-2.5 text-body-md text-on-surface placeholder:text-on-surface-variant/60 focus:border-primary focus:outline-none lg:py-3"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((prev) => !prev)}
                          aria-label={
                            showPassword
                              ? 'Sembunyikan kata sandi'
                              : 'Tampilkan kata sandi'
                          }
                          aria-pressed={showPassword}
                          className="absolute right-0.5 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full text-on-surface-variant transition-colors duration-state ease-state hover:bg-surface-variant hover:text-on-surface"
                        >
                          <Icon
                            name={showPassword ? 'visibility_off' : 'visibility'}
                            size={18}
                          />
                        </button>
                      </div>
                    </div>

                    <div className="flex items-start gap-2.5 text-body-md text-on-surface-variant">
                      <span className="flex h-5 shrink-0 items-center">
                        <input
                          id="register-legal"
                          type="checkbox"
                          checked={acceptedLegal}
                          aria-label="Saya menyetujui Syarat & Ketentuan dan Kebijakan Privasi"
                          onChange={(e) => {
                            setAcceptedLegal(e.target.checked);
                            if (errorMsg) setErrorMsg(null);
                          }}
                          className="m-0 h-4 w-4 cursor-pointer rounded accent-[#005F49]"
                        />
                      </span>
                      <p className="leading-snug">
                        <label
                          htmlFor="register-legal"
                          className="cursor-pointer"
                        >
                          Saya menyetujui
                        </label>{' '}
                        <button
                          type="button"
                          onClick={() => setLegalModal('terms')}
                          className="inline font-semibold leading-snug text-primary hover:underline"
                        >
                          Syarat &amp; Ketentuan
                        </button>{' '}
                        <label
                          htmlFor="register-legal"
                          className="cursor-pointer"
                        >
                          dan
                        </label>{' '}
                        <button
                          type="button"
                          onClick={() => setLegalModal('privacy')}
                          className="inline font-semibold leading-snug text-primary hover:underline"
                        >
                          Kebijakan Privasi
                        </button>
                      </p>
                    </div>

                    <ErrorAlert message={errorMsg} />

                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className={`inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-md bg-primary px-6 py-3 text-label-lg text-primary-on transition-colors duration-state ease-state enabled:hover:bg-primary-container ${
                        submittingAction === 'register' ? 'opacity-60' : ''
                      }`}
                    >
                      <span>
                        {submittingAction === 'register'
                          ? 'Membuat akun...'
                          : 'Buat akun Dompetin'}
                      </span>
                    </button>
                  </form>
                )}
                </div>

                <div className="flex items-center gap-2">
                  <div className="h-px flex-1 bg-outline-variant/50" />
                  <span className="text-label-sm text-on-surface-variant">
                    atau
                  </span>
                  <div className="h-px flex-1 bg-outline-variant/50" />
                </div>

                <button
                  type="button"
                  disabled={isSubmitting}
                  aria-label={
                    submittingAction === 'google'
                      ? 'Memproses masuk dengan Google...'
                      : undefined
                  }
                  onClick={() => void handleGoogleSignIn()}
                  className={`inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-md border border-outline-variant/60 bg-surface-container-low px-6 py-3 text-label-lg text-on-surface transition-colors duration-state ease-state enabled:hover:bg-surface-variant ${
                    submittingAction === 'google' ? 'opacity-60' : ''
                  }`}
                >
                  {submittingAction === 'google' ? (
                    <span
                      aria-hidden="true"
                      className="h-5 w-5 animate-spin rounded-full border-2 border-on-surface/25 border-t-on-surface"
                    />
                  ) : (
                    <>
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
                      <span>Lanjutkan dengan Google</span>
                    </>
                  )}
                </button>
              </div>
            ) : null}

            {cardState === 'forgot' ? (
              <div className="flex flex-col gap-4 lg:gap-6">
                <div>
                  <button
                    type="button"
                    onClick={() => {
                      setCardState('login');
                      setErrorMsg(null);
                    }}
                    className="group inline-flex min-h-[36px] items-center gap-1 text-label-sm text-primary"
                  >
                    <Icon name="arrow_back" size={16} />
                    <span className="group-hover:underline">Kembali ke Masuk</span>
                  </button>
                </div>

                <div className="flex flex-col gap-1">
                  <h1 className="font-display text-title-md text-on-surface md:text-headline-lg">
                    Lupa kata sandi?
                  </h1>
                  <p className="text-body-md text-on-surface-variant">
                    Masukkan alamat email akun Dompetin Anda. Kami akan
                    mengirimkan tautan untuk mengatur ulang kata sandi.
                  </p>
                </div>

                <form
                  onSubmit={handleResetSubmit}
                  className="flex flex-col gap-4"
                  noValidate
                >
                  <div className="flex flex-col gap-1">
                    <label
                      htmlFor="reset-email"
                      className="text-label-sm text-on-surface-variant"
                    >
                      Email terdaftar
                    </label>
                    <input
                      id="reset-email"
                      name="email"
                      type="email"
                      required
                      spellCheck={false}
                      autoComplete="username"
                      autoFocus
                      placeholder="nama@email.com"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        if (errorMsg) setErrorMsg(null);
                      }}
                      className="min-h-[44px] w-full rounded-md border border-outline-variant/60 bg-surface-container-low px-4 py-2.5 text-body-md text-on-surface placeholder:text-on-surface-variant/60 focus:border-primary focus:outline-none lg:py-3"
                    />
                  </div>

                  <ErrorAlert message={errorMsg} />

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    aria-label={
                      submittingAction === 'reset' ? 'Mengirim...' : undefined
                    }
                    className={`inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-md bg-primary px-6 py-3 text-label-lg text-primary-on transition-colors duration-state ease-state enabled:hover:bg-primary-container ${
                      submittingAction === 'reset' ? 'opacity-60' : ''
                    }`}
                  >
                    {submittingAction === 'reset' ? (
                      <span
                        aria-hidden="true"
                        className="h-5 w-5 animate-spin rounded-full border-2 border-primary-on/30 border-t-primary-on"
                      />
                    ) : (
                      <span>Kirim tautan reset</span>
                    )}
                  </button>
                </form>
              </div>
            ) : null}

            {cardState === 'reset-sent' ? (
              <div className="flex flex-col items-center gap-4 py-2 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-surface-variant text-primary">
                  <Icon name="mark_email_read" size={24} />
                </div>
                <div className="flex flex-col gap-1">
                  <h1 className="font-display text-title-md text-on-surface lg:text-headline-md">
                    Tautan reset terkirim
                  </h1>
                  <p className="text-body-md text-on-surface-variant">
                    Kami telah mengirim tautan pemulihan ke{' '}
                    <strong className="font-medium text-on-surface">
                      {email}
                    </strong>
                    . Cek kotak masuk atau folder spam.
                  </p>
                </div>

                {resendInfo ? (
                  <div
                    role="status"
                    className="flex w-full items-center justify-center gap-1.5 rounded-md border border-primary/30 bg-surface-container-low px-4 py-2.5 text-body-md text-primary"
                  >
                    <Icon name="check_circle" size={18} className="shrink-0" />
                    <span>{resendInfo}</span>
                  </div>
                ) : null}

                <ErrorAlert message={errorMsg} />

                <div className="flex w-full flex-col gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setCardState('login');
                      setErrorMsg(null);
                      setResendInfo(null);
                    }}
                    className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-md bg-primary px-6 py-3 text-label-lg text-primary-on transition-colors duration-state ease-state hover:bg-primary-container"
                  >
                    <span>Kembali ke Masuk</span>
                  </button>
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => void handleResendReset()}
                    className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-md border border-outline-variant/60 bg-surface-container-low px-6 py-2.5 text-label-lg text-on-surface transition-colors duration-state ease-state enabled:hover:bg-surface-variant disabled:opacity-60"
                  >
                    <span>
                      {submittingAction === 'resend'
                        ? 'Mengirim ulang...'
                        : 'Kirim ulang tautan'}
                    </span>
                  </button>
                </div>
              </div>
            ) : null}
          </div>

          {/* Trust Footer untuk Mobile & Desktop */}
          <footer className="flex items-center justify-center gap-1 pt-6 text-center text-label-sm text-on-surface-variant md:hidden lg:flex">
            {trustFooter}
          </footer>
        </main>
      </div>

      {/* Trust Footer untuk Tablet */}
      <footer className="hidden items-center justify-center gap-1 pt-6 text-center text-label-sm text-on-surface-variant md:flex lg:hidden">
        {trustFooter}
      </footer>

      <ModalDialog
        open={legalModal !== null}
        onClose={() => setLegalModal(null)}
        title={
          legalModal === 'terms' ? 'Syarat & Ketentuan' : 'Kebijakan Privasi'
        }
        subtitle="Dompetin"
      >
        {legalModal === 'terms' ? (
          <div className="space-y-3 text-body-md text-on-surface-variant">
            <p>
              Dompetin adalah layanan pencatatan keuangan pribadi untuk membantu
              Anda memantau saldo dompet, arus kas, anggaran bulanan, dan target
              tabungan secara real-time.
            </p>
            <p>
              Dengan membuat akun, Anda bertanggung jawab menjaga kerahasiaan
              kredensial akun dan menggunakan layanan sesuai ketentuan
              penyimpanan data Firebase.
            </p>
          </div>
        ) : (
          <div className="space-y-3 text-body-md text-on-surface-variant">
            <p>
              Dompetin mengumpulkan nama, alamat email, dan data pencatatan
              keuangan pribadi yang Anda masukkan untuk menyinkronkan saldo
              serta anggaran lintas perangkat.
            </p>
            <p>
              Data Anda disimpan secara privat di Firebase Authentication dan
              Cloud Firestore dengan isolasi akses per pengguna dan tidak
              dibagikan ke pihak ketiga.
            </p>
          </div>
        )}
        <div className="mt-5 flex">
          <button
            type="button"
            onClick={() => {
              setAcceptedLegal(true);
              if (errorMsg) setErrorMsg(null);
              setLegalModal(null);
            }}
            className="min-h-[44px] w-full rounded-md bg-primary px-4 py-2.5 text-label-lg text-primary-on transition-colors duration-state ease-state hover:bg-primary-container"
          >
            Setuju &amp; Tutup
          </button>
        </div>
      </ModalDialog>
    </div>
  );
}
