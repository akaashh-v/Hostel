import React, { useState, useEffect } from 'react';
import {
  Lock,
  Phone,
  User,
  Mail,
  KeyRound,
  LogIn,
  UserPlus,
  AlertCircle,
  Eye,
  EyeOff,
  HelpCircle,
  Shield,
  GraduationCap,
  UserCheck,
  ArrowLeft,
  Zap,
  CheckCircle2,
  Send
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { api } from '../../services/api';

interface SavedGuest {
  full_name: string;
  phone_number: string;
}

export const StudentAuth: React.FC = () => {
  const [loginType, setLoginType] = useState<'student' | 'guest' | 'signup' | null>(null);
  const [fullName, setFullName] = useState<string>('');
  const [phone, setPhone] = useState<string>('');
  const [email, setEmail] = useState<string>('');
  const [otp, setOtp] = useState<string>('');
  const [otpSent, setOtpSent] = useState<boolean>(false);
  const [resendTimer, setResendTimer] = useState<number>(0);
  const [devOtpHint, setDevOtpHint] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [showForgotModal, setShowForgotModal] = useState<boolean>(false);
  const [returningGuestName, setReturningGuestName] = useState<string | null>(null);
  const [savedGuests, setSavedGuests] = useState<SavedGuest[]>(() => {
    try {
      const raw = localStorage.getItem('mess_saved_guests');
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  const { studentLogin, guestLogin, studentRegister, setActivePortal } = useAuth();
  const { success: toastSuccess, error: toastError } = useToast();

  const sanitizeTenDigits = (val: string) => val.replace(/\D/g, '').slice(0, 10);
  const sanitizeSixDigits = (val: string) => val.replace(/\D/g, '').slice(0, 6);

  // Resend OTP countdown timer
  useEffect(() => {
    if (resendTimer <= 0) return;
    const t = setTimeout(() => setResendTimer(prev => prev - 1), 1000);
    return () => clearTimeout(t);
  }, [resendTimer]);

  // Auto-lookup returning guest when 10 digits are entered in Guest Login
  useEffect(() => {
    if (loginType !== 'guest') return;
    if (phone.length !== 10) {
      setReturningGuestName(null);
      return;
    }

    let cancelled = false;
    api
      .lookupGuest(phone)
      .then(res => {
        if (cancelled) return;
        if (res.found && res.full_name) {
          setReturningGuestName(res.full_name);
          setFullName(prev => prev.trim() || res.full_name || '');
        } else {
          setReturningGuestName(null);
        }
      })
      .catch(() => {
        if (!cancelled) setReturningGuestName(null);
      });

    return () => {
      cancelled = true;
    };
  }, [phone, loginType]);

  const resetOtpState = () => {
    setOtp('');
    setOtpSent(false);
    setResendTimer(0);
    setDevOtpHint('');
  };

  const handleSelectType = (type: 'student' | 'guest' | 'signup') => {
    setLoginType(type);
    setErrorMessage('');
    setPhone('');
    setEmail('');
    setPassword('');
    setFullName('');
    setReturningGuestName(null);
    resetOtpState();
  };

  const handleStudentLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');

    const cleanPhone = sanitizeTenDigits(phone);
    if (!/^\d{10}$/.test(cleanPhone)) {
      const msg = 'Please enter a valid 10-digit phone number.';
      setErrorMessage(msg);
      toastError(msg);
      return;
    }

    if (!password) {
      const msg = 'Please enter your password.';
      setErrorMessage(msg);
      toastError(msg);
      return;
    }

    setIsSubmitting(true);
    try {
      const ok = await studentLogin(cleanPhone, password);
      if (!ok) {
        setErrorMessage('Invalid phone number or password. Please verify your credentials.');
      }
    } catch (err: any) {
      const msg = err.message || 'Authentication failed. Please check your credentials.';
      setErrorMessage(msg);
      toastError(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGuestLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');

    const cleanPhone = sanitizeTenDigits(phone);
    if (!/^\d{10}$/.test(cleanPhone)) {
      const msg = 'Please enter a valid 10-digit phone number.';
      setErrorMessage(msg);
      toastError(msg);
      return;
    }

    const cleanName = fullName.trim();
    if (!returningGuestName && cleanName.length < 2) {
      const msg = 'Please enter your full name (minimum 2 characters).';
      setErrorMessage(msg);
      toastError(msg);
      return;
    }

    setIsSubmitting(true);
    try {
      const ok = await guestLogin(cleanPhone, cleanName || undefined);
      if (!ok) {
        setErrorMessage('Guest login failed. Please check your details and try again.');
      }
    } catch (err: any) {
      const msg = err.message || 'Guest login failed.';
      setErrorMessage(msg);
      toastError(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleQuickGuestLogin = async (guest: SavedGuest) => {
    setErrorMessage('');
    setIsSubmitting(true);
    try {
      const ok = await guestLogin(guest.phone_number, guest.full_name);
      if (!ok) {
        setErrorMessage('Quick login failed. Please enter your details below.');
      }
    } catch (err: any) {
      const msg = err.message || 'Guest login failed.';
      setErrorMessage(msg);
      toastError(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRemoveSavedGuest = (phoneToRemove: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const updated = savedGuests.filter(g => g.phone_number !== phoneToRemove);
    setSavedGuests(updated);
    try {
      localStorage.setItem('mess_saved_guests', JSON.stringify(updated));
    } catch {
      // ignore
    }
  };

  const handleSendSignupOtp = async () => {
    setErrorMessage('');
    const cleanName = fullName.trim();
    const cleanPhone = sanitizeTenDigits(phone);
    const cleanEmail = email.trim().toLowerCase();

    if (cleanName.length < 2) {
      const msg = 'Please enter your full name (minimum 2 characters).';
      setErrorMessage(msg);
      toastError(msg);
      return;
    }
    if (!/^\d{10}$/.test(cleanPhone)) {
      const msg = 'Please enter a valid 10-digit phone number.';
      setErrorMessage(msg);
      toastError(msg);
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      const msg = 'Please enter a valid Gmail / email address.';
      setErrorMessage(msg);
      toastError(msg);
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await api.sendGmailOtp({
        email: cleanEmail,
        login_type: 'signup',
        full_name: cleanName,
        phone_number: cleanPhone
      });
      setOtpSent(true);
      setResendTimer(60);
      setDevOtpHint(res.dev_otp || '');
      toastSuccess(res.message || `OTP sent to ${cleanEmail}`);
    } catch (err: any) {
      const msg = err.message || 'Failed to send OTP.';
      setErrorMessage(msg);
      toastError(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');

    const cleanName = fullName.trim();
    const cleanPhone = sanitizeTenDigits(phone);
    const cleanEmail = email.trim().toLowerCase();
    const cleanOtp = sanitizeSixDigits(otp);

    if (cleanName.length < 2) {
      const msg = 'Please enter your full name (minimum 2 characters).';
      setErrorMessage(msg);
      toastError(msg);
      return;
    }
    if (!/^\d{10}$/.test(cleanPhone)) {
      const msg = 'Please enter a valid 10-digit phone number.';
      setErrorMessage(msg);
      toastError(msg);
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      const msg = 'Please enter a valid Gmail / email address.';
      setErrorMessage(msg);
      toastError(msg);
      return;
    }
    if (!otpSent || cleanOtp.length !== 6) {
      const msg = 'Please click Send OTP and enter the 6-digit OTP from your Gmail.';
      setErrorMessage(msg);
      toastError(msg);
      return;
    }
    if (!password || password.trim().length < 4) {
      const msg = 'Password must be at least 4 characters long.';
      setErrorMessage(msg);
      toastError(msg);
      return;
    }

    setIsSubmitting(true);
    try {
      const ok = await studentRegister(
        cleanName,
        cleanPhone,
        password.trim(),
        '',
        cleanEmail,
        cleanOtp
      );
      if (!ok) {
        setErrorMessage('Sign up failed. Please verify your OTP and details.');
      }
    } catch (err: any) {
      const msg = err.message || 'Sign up failed.';
      setErrorMessage(msg);
      toastError(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] flex flex-col justify-center items-center py-10 px-4 sm:px-6 lg:px-8 bg-[#F7FAFA]">
      <div className="max-w-lg w-full bg-white rounded-3xl shadow-xl shadow-slate-200/50 border border-slate-100 p-8 sm:p-10 relative overflow-hidden">
        {/* Subtle decorative background ambient glow */}
        <div className="absolute -right-16 -top-16 w-36 h-36 bg-[#0D9488]/10 rounded-full blur-2xl pointer-events-none" />
        <div className="absolute -left-16 -bottom-16 w-36 h-36 bg-[#0D9488]/10 rounded-full blur-2xl pointer-events-none" />

        {/* Branding & Header */}
        <div className="relative text-center mb-6">
          <div className="w-16 h-16 rounded-full mx-auto mb-3.5 shadow-lg border-2 border-amber-400 overflow-hidden bg-black flex items-center justify-center">
            <img
              src="/tastebox-logo.jpg"
              alt="Tastebox Meals Co."
              className="w-full h-full object-cover"
            />
          </div>
          <h2 className="text-2xl font-black text-slate-900 tracking-tight">TASTEBOX</h2>
          <span className="inline-block mt-0.5 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-widest bg-amber-50 text-amber-800 border border-amber-300">
            MEALS CO.
          </span>
          <p className="text-xs text-slate-500 mt-1.5 font-medium">
            Scheduled daily meals & food collection
          </p>
        </div>

        {/* LANDING: TWO BOXES (STUDENT LOGIN & GUEST LOGIN) + SIGN UP LINK */}
        {loginType === null && (
          <div className="space-y-4">
            <p className="text-xs font-bold text-slate-500 uppercase tracking-wider text-center">
              Choose your login portal
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Box 1: Student Login */}
              <button
                type="button"
                onClick={() => handleSelectType('student')}
                className="group text-left p-5 rounded-2xl border-2 border-slate-200 hover:border-[#0D9488] bg-slate-50/60 hover:bg-teal-50/40 transition-all shadow-xs hover:shadow-md cursor-pointer flex flex-col justify-between gap-4"
              >
                <div className="w-12 h-12 rounded-2xl bg-[#0D9488]/10 text-[#0D9488] group-hover:bg-[#0D9488] group-hover:text-white flex items-center justify-center transition-colors">
                  <GraduationCap className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-slate-900 group-hover:text-[#0D9488] transition-colors">
                    Student Login
                  </h3>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                    Registered students — sign in with phone &amp; password.
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0D9488]">
                  <span>Continue</span>
                  <LogIn className="w-3.5 h-3.5" />
                </span>
              </button>

              {/* Box 2: Guest Login */}
              <button
                type="button"
                onClick={() => handleSelectType('guest')}
                className="group text-left p-5 rounded-2xl border-2 border-slate-200 hover:border-amber-500 bg-slate-50/60 hover:bg-amber-50/40 transition-all shadow-xs hover:shadow-md cursor-pointer flex flex-col justify-between gap-4"
              >
                <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-700 group-hover:bg-amber-500 group-hover:text-white flex items-center justify-center transition-colors">
                  <UserCheck className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-slate-900 group-hover:text-amber-700 transition-colors">
                    Guest Login
                  </h3>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                    Walk-in guests — enter name &amp; 10-digit phone for fast access.
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-700">
                  <span>Continue</span>
                  <Zap className="w-3.5 h-3.5" />
                </span>
              </button>
            </div>

            {/* Sign Up Card */}
            <button
              type="button"
              onClick={() => handleSelectType('signup')}
              className="w-full p-4 rounded-2xl border border-dashed border-teal-300 bg-teal-50/40 hover:bg-teal-50 transition-all flex items-center justify-between gap-3 cursor-pointer group"
            >
              <div className="flex items-center gap-3 text-left">
                <div className="w-10 h-10 rounded-xl bg-[#0D9488] text-white flex items-center justify-center shrink-0">
                  <UserPlus className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-sm font-extrabold text-slate-900 group-hover:text-[#0D9488] transition-colors">
                    New Student Sign Up
                  </p>
                  <p className="text-xs text-slate-500">
                    Register using Gmail OTP &amp; 10-digit phone number
                  </p>
                </div>
              </div>
              <span className="text-xs font-bold text-[#0D9488] shrink-0">Sign Up →</span>
            </button>
          </div>
        )}

        {/* STUDENT LOGIN FORM (PHONE + PASSWORD ONLY, NO EMAIL) */}
        {loginType === 'student' && (
          <div>
            <button
              type="button"
              onClick={() => {
                setLoginType(null);
                setErrorMessage('');
              }}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-slate-900 mb-4 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to selection</span>
            </button>

            <div className="mb-5 p-3 rounded-2xl bg-emerald-50/70 border border-emerald-100 text-xs text-emerald-900 flex items-center gap-2.5">
              <Shield className="w-4 h-4 text-[#0D9488] shrink-0" />
              <span className="font-semibold text-[11px] leading-tight">
                Student Login • Official Student Dining Access
              </span>
            </div>

            {errorMessage && (
              <div className="mb-5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-start gap-2.5 animate-fade-in">
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                <div className="flex-1 font-medium leading-relaxed">{errorMessage}</div>
              </div>
            )}

            <form onSubmit={handleStudentLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                  Phone Number
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                    <Phone className="w-4 h-4" />
                  </div>
                  <input
                    type="tel"
                    required
                    inputMode="numeric"
                    maxLength={10}
                    pattern="[0-9]{10}"
                    autoComplete="tel"
                    placeholder="Enter your registered 10-digit phone number"
                    value={phone}
                    onChange={e => {
                      setPhone(sanitizeTenDigits(e.target.value));
                      if (errorMessage) setErrorMessage('');
                    }}
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#0D9488] focus:border-transparent text-sm bg-slate-50/60 font-mono text-slate-900"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider">
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowForgotModal(true)}
                    className="text-[11px] text-slate-500 hover:text-[#0D9488] font-medium transition-colors focus:outline-none cursor-pointer"
                  >
                    Forgot Password?
                  </button>
                </div>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                    <Lock className="w-4 h-4" />
                  </div>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    placeholder="Enter password"
                    value={password}
                    onChange={e => {
                      setPassword(e.target.value);
                      if (errorMessage) setErrorMessage('');
                    }}
                    className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#0D9488] focus:border-transparent text-sm bg-slate-50/60 text-slate-900"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600 focus:outline-none cursor-pointer"
                    title={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="pt-1">
                <button
                  type="submit"
                  disabled={isSubmitting}
                  style={{ backgroundColor: '#0D9488', color: '#FFFFFF' }}
                  className="w-full h-[50px] min-h-[50px] rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white font-semibold text-sm tracking-wider uppercase shadow-lg shadow-[#0D9488]/25 transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-[0.99] disabled:opacity-60"
                >
                  {isSubmitting ? (
                    <>
                      <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      <span>AUTHENTICATING...</span>
                    </>
                  ) : (
                    <>
                      <LogIn className="w-4 h-4 text-white" />
                      <span>LOGIN</span>
                    </>
                  )}
                </button>
              </div>

              <div className="text-center pt-1">
                <button
                  type="button"
                  onClick={() => handleSelectType('signup')}
                  className="text-xs font-bold text-[#0D9488] hover:underline cursor-pointer"
                >
                  New student? Sign Up with Gmail &amp; Phone
                </button>
              </div>
            </form>
          </div>
        )}

        {/* GUEST LOGIN FORM (NAME + 10-DIGIT PHONE ONLY, NO EMAIL) */}
        {loginType === 'guest' && (
          <div>
            <button
              type="button"
              onClick={() => {
                setLoginType(null);
                setErrorMessage('');
              }}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-slate-900 mb-4 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to selection</span>
            </button>

            <div className="mb-5 p-3 rounded-2xl bg-amber-50/80 border border-amber-200 text-xs text-amber-900 flex items-center gap-2.5">
              <UserCheck className="w-4 h-4 text-amber-700 shrink-0" />
              <span className="font-semibold text-[11px] leading-tight">
                Guest Login • Your details are saved for fast login next time
              </span>
            </div>

            {savedGuests.length > 0 && (
              <div className="mb-5 p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                  <Zap className="w-3.5 h-3.5 text-amber-500" />
                  <span>Fast Login (Saved Guests)</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {savedGuests.map(g => (
                    <div
                      key={g.phone_number}
                      onClick={() => !isSubmitting && handleQuickGuestLogin(g)}
                      className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white border border-slate-200 hover:border-amber-400 hover:bg-amber-50/50 text-xs font-semibold text-slate-800 cursor-pointer transition-all shadow-2xs"
                    >
                      <span>{g.full_name}</span>
                      <span className="text-[11px] font-mono text-slate-500">{g.phone_number}</span>
                      <button
                        type="button"
                        onClick={e => handleRemoveSavedGuest(g.phone_number, e)}
                        title="Remove saved guest"
                        className="text-slate-400 hover:text-red-500 ml-0.5 text-xs font-bold"
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {errorMessage && (
              <div className="mb-5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-start gap-2.5 animate-fade-in">
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                <div className="flex-1 font-medium leading-relaxed">{errorMessage}</div>
              </div>
            )}

            <form onSubmit={handleGuestLogin} className="space-y-4">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider">
                    10-Digit Phone Number
                  </label>
                  <span
                    className={`text-[11px] font-mono font-semibold ${
                      phone.length === 10 ? 'text-[#0D9488]' : 'text-slate-400'
                    }`}
                  >
                    {phone.length}/10
                  </span>
                </div>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                    <Phone className="w-4 h-4" />
                  </div>
                  <input
                    type="tel"
                    required
                    inputMode="numeric"
                    maxLength={10}
                    pattern="[0-9]{10}"
                    autoComplete="tel"
                    placeholder="Enter 10-digit phone number"
                    value={phone}
                    onChange={e => {
                      setPhone(sanitizeTenDigits(e.target.value));
                      if (errorMessage) setErrorMessage('');
                    }}
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-transparent text-sm bg-slate-50/60 font-mono text-slate-900"
                  />
                </div>
                {returningGuestName && (
                  <p className="mt-1.5 text-[11px] font-semibold text-emerald-700 flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Welcome back, {returningGuestName}! Ready for fast login.</span>
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                  Full Name {returningGuestName ? '(Saved)' : ''}
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                    <User className="w-4 h-4" />
                  </div>
                  <input
                    type="text"
                    required={!returningGuestName}
                    autoComplete="name"
                    placeholder="Enter your full name"
                    value={fullName}
                    onChange={e => {
                      setFullName(e.target.value);
                      if (errorMessage) setErrorMessage('');
                    }}
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-transparent text-sm bg-slate-50/60 text-slate-900"
                  />
                </div>
              </div>

              <div className="pt-1">
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full h-[50px] min-h-[50px] rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-semibold text-sm tracking-wider uppercase shadow-lg shadow-amber-500/25 transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-[0.99] disabled:opacity-60"
                >
                  {isSubmitting ? (
                    <>
                      <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      <span>SIGNING IN...</span>
                    </>
                  ) : (
                    <>
                      <Zap className="w-4 h-4 text-white" />
                      <span>{returningGuestName ? 'FAST GUEST LOGIN' : 'CONTINUE AS GUEST'}</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* SIGN UP PAGE (FULL NAME + 10-DIGIT PHONE + GMAIL + OTP + PASSWORD) */}
        {loginType === 'signup' && (
          <div>
            <button
              type="button"
              onClick={() => {
                setLoginType(null);
                setErrorMessage('');
                resetOtpState();
              }}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-slate-900 mb-4 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to selection</span>
            </button>

            <div className="mb-5 p-3 rounded-2xl bg-emerald-50/70 border border-emerald-100 text-xs text-emerald-900 flex items-center gap-2.5">
              <UserPlus className="w-4 h-4 text-[#0D9488] shrink-0" />
              <span className="font-semibold text-[11px] leading-tight">
                Sign Up • Register with Phone Number &amp; Gmail OTP Verification
              </span>
            </div>

            {errorMessage && (
              <div className="mb-5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-start gap-2.5 animate-fade-in">
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                <div className="flex-1 font-medium leading-relaxed">{errorMessage}</div>
              </div>
            )}

            {devOtpHint && (
              <div className="mb-4 p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
                <span className="font-bold">Dev Mode OTP:</span>{' '}
                <span className="font-mono font-black tracking-widest">{devOtpHint}</span>{' '}
                <span className="text-[11px] text-amber-700">(Set GMAIL_USER &amp; GMAIL_APP_PASSWORD in .env for real Gmail)</span>
              </div>
            )}

            <form onSubmit={handleSignUp} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                  Full Name
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                    <User className="w-4 h-4" />
                  </div>
                  <input
                    type="text"
                    required
                    autoComplete="name"
                    placeholder="Enter your full name"
                    value={fullName}
                    onChange={e => {
                      setFullName(e.target.value);
                      if (errorMessage) setErrorMessage('');
                    }}
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#0D9488] focus:border-transparent text-sm bg-slate-50/60 text-slate-900"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider">
                    Phone Number (10 Digits)
                  </label>
                  <span
                    className={`text-[11px] font-mono font-semibold ${
                      phone.length === 10 ? 'text-[#0D9488]' : 'text-slate-400'
                    }`}
                  >
                    {phone.length}/10
                  </span>
                </div>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                    <Phone className="w-4 h-4" />
                  </div>
                  <input
                    type="tel"
                    required
                    inputMode="numeric"
                    maxLength={10}
                    pattern="[0-9]{10}"
                    autoComplete="tel"
                    placeholder="Enter 10-digit phone number"
                    value={phone}
                    onChange={e => {
                      setPhone(sanitizeTenDigits(e.target.value));
                      if (errorMessage) setErrorMessage('');
                    }}
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#0D9488] focus:border-transparent text-sm bg-slate-50/60 font-mono text-slate-900"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                  Gmail / Email Address
                </label>
                <div className="flex items-stretch gap-2">
                  <div className="relative flex-1">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                      <Mail className="w-4 h-4" />
                    </div>
                    <input
                      type="email"
                      required
                      disabled={otpSent}
                      autoComplete="email"
                      placeholder="yourname@gmail.com"
                      value={email}
                      onChange={e => {
                        setEmail(e.target.value);
                        if (errorMessage) setErrorMessage('');
                      }}
                      className="w-full pl-10 pr-3 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#0D9488] focus:border-transparent text-sm bg-slate-50/60 text-slate-900 disabled:opacity-70"
                    />
                  </div>
                  <button
                    type="button"
                    disabled={isSubmitting || (otpSent && resendTimer > 0)}
                    onClick={handleSendSignupOtp}
                    className="px-3.5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold whitespace-nowrap transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50 shrink-0"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{otpSent ? (resendTimer > 0 ? `${resendTimer}s` : 'Resend') : 'Send OTP'}</span>
                  </button>
                </div>
              </div>

              {otpSent && (
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider">
                      6-Digit Gmail OTP
                    </label>
                    <button
                      type="button"
                      onClick={() => resetOtpState()}
                      className="text-[11px] font-bold text-[#0D9488] hover:underline cursor-pointer"
                    >
                      Change Email
                    </button>
                  </div>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                      <KeyRound className="w-4 h-4" />
                    </div>
                    <input
                      type="text"
                      required
                      inputMode="numeric"
                      maxLength={6}
                      placeholder="Enter 6-digit OTP"
                      value={otp}
                      onChange={e => {
                        setOtp(sanitizeSixDigits(e.target.value));
                        if (errorMessage) setErrorMessage('');
                      }}
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#0D9488] focus:border-transparent text-base font-mono font-bold tracking-[0.35em] bg-slate-50/60 text-slate-900"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                  Create Password
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                    <Lock className="w-4 h-4" />
                  </div>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="new-password"
                    placeholder="Create password (min. 4 characters)"
                    value={password}
                    onChange={e => {
                      setPassword(e.target.value);
                      if (errorMessage) setErrorMessage('');
                    }}
                    className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#0D9488] focus:border-transparent text-sm bg-slate-50/60 text-slate-900"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600 focus:outline-none cursor-pointer"
                    title={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="pt-1">
                <button
                  type="submit"
                  disabled={isSubmitting}
                  style={{ backgroundColor: '#0D9488', color: '#FFFFFF' }}
                  className="w-full h-[50px] min-h-[50px] rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white font-semibold text-sm tracking-wider uppercase shadow-lg shadow-[#0D9488]/25 transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-[0.99] disabled:opacity-60"
                >
                  {isSubmitting ? (
                    <>
                      <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      <span>CREATING ACCOUNT...</span>
                    </>
                  ) : (
                    <>
                      <UserPlus className="w-4 h-4 text-white" />
                      <span>VERIFY &amp; SIGN UP</span>
                    </>
                  )}
                </button>
              </div>

              <div className="text-center pt-1">
                <button
                  type="button"
                  onClick={() => handleSelectType('student')}
                  className="text-xs font-bold text-[#0D9488] hover:underline cursor-pointer"
                >
                  Already have an account? Student Login
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Admin Portal Switcher */}
        <div className="mt-6 pt-5 border-t border-slate-100 text-center">
          <p className="text-xs text-slate-500">
            Hostel warden or manager?{' '}
            <button
              type="button"
              onClick={() => setActivePortal('admin')}
              className="font-bold text-[#0D9488] hover:underline cursor-pointer"
            >
              Admin Portal
            </button>
          </p>
        </div>
      </div>

      {/* Forgot Password Modal */}
      {showForgotModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
          <div className="bg-white rounded-3xl max-w-sm w-full p-6 text-center shadow-2xl border border-slate-100">
            <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-700 flex items-center justify-center mx-auto mb-3 border border-amber-200">
              <HelpCircle className="w-6 h-6" />
            </div>
            <h3 className="text-base font-bold text-slate-900">Forgot Your Password?</h3>
            <p className="text-xs text-slate-600 mt-2 leading-relaxed">
              You can contact the <strong>Mess Warden Office</strong> or administrator to reset your password or verify your registered phone number.
            </p>
            <div className="mt-4 p-3 rounded-xl bg-slate-50 border border-slate-200 text-left text-[11px] space-y-1 text-slate-600">
              <p>📍 <strong>Mess Office:</strong> Block-B, Ground Floor</p>
              <p>⏰ <strong>Office Hours:</strong> 8:00 AM – 8:00 PM</p>
              <p>📞 <strong>Helpline:</strong> +91 98765 00000</p>
            </div>
            <button
              type="button"
              onClick={() => setShowForgotModal(false)}
              className="mt-5 w-full py-2.5 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 transition-colors cursor-pointer"
            >
              Understood
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
