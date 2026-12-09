import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Coffee,
  Eye,
  EyeOff,
  Gift,
  Heart,
  HelpCircle,
  Lock,
  Mail,
  MessageCircle,
  Sparkles,
  Store,
  TrendingUp,
  UserPlus,
  Wifi,
} from 'lucide-react';
import { API_BASE, apiRequest, getSupportWhatsAppUrl, setToken } from '../api';
import { BitePassLogo } from '../components/BrandLogo';

const FEATURE_PILLS = [
  { icon: Gift, label: 'Reward Customers' },
  { icon: TrendingUp, label: 'Grow Your Business' },
  { icon: Heart, label: 'Build Loyalty' },
];

export default function AuthPage({ mode = 'login', onAuthSuccess }) {
  const navigate = useNavigate();
  const [prevMode, setPrevMode] = useState(mode);
  const [isRegister, setIsRegister] = useState(mode === 'register');
  const [businessName, setBusinessName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showForgotHelp, setShowForgotHelp] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [serverReady, setServerReady] = useState(false);

  if (mode !== prevMode) {
    setPrevMode(mode);
    setIsRegister(mode === 'register');
    setError('');
  }

  useEffect(() => {
    let active = true;
    const base = API_BASE || '';
    fetch(`${base}/api/health`)
      .then((res) => {
        if (active && res.ok) setServerReady(true);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  async function completeAuth(endpoint, body) {
    setError('');
    setLoading(true);
    try {
      const data = await apiRequest(endpoint, {
        method: 'POST',
        body: JSON.stringify(body),
      });
      setToken(data.access_token);
      if (onAuthSuccess) onAuthSuccess(data.merchant);
      navigate('/app/home');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit(e) {
    e.preventDefault();
    const endpoint = isRegister ? '/api/auth/register' : '/api/auth/login';
    const body = isRegister
      ? { business_name: businessName, email, password }
      : { email, password };
    completeAuth(endpoint, body);
  }

  function handleDemoLogin() {
    completeAuth('/api/auth/login', {
      email: 'demo@nexuscafe.com',
      password: 'demo1234',
    });
  }

  const resetWhatsappUrl = getSupportWhatsAppUrl(
    `Hi BitePass Team, please help reset the password for my café account (${email.trim() || 'my registered email'}).`,
  );

  return (
    <div className="min-h-screen relative overflow-hidden bg-gradient-to-br from-[#F4F7F4] via-[#F9FBF9] to-[#EAF1EC] flex flex-col">
      {/* Subtle ambient shapes matching BitePass palette */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-32 -left-24 w-96 h-96 rounded-full bg-[#143628]/[0.07] blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -right-24 w-96 h-96 rounded-full bg-[#F7B955]/[0.14] blur-3xl"
      />

      <main className="flex-1 flex items-center justify-center px-4 py-8 sm:px-6 lg:px-10 relative z-10">
        <div className="w-full max-w-5xl grid lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          {/* Left Hero Column */}
          <section className="lg:col-span-6 text-center lg:text-left flex flex-col items-center lg:items-start">
            <div className="flex items-center gap-3.5 mb-6">
              <div className="w-14 h-14 rounded-2xl bg-[#E7F0EA] border border-[#D4E3D9] shadow-sm flex items-center justify-center shrink-0">
                <BitePassLogo className="w-10 h-10" />
              </div>
              <div className="text-left">
                <div className="text-3xl sm:text-4xl font-extrabold tracking-tight leading-none">
                  <span className="text-[#143628]">Bite</span>
                  <span className="text-[#D4962A]">Pass</span>
                </div>
                <div className="text-xs font-medium tracking-wider uppercase text-[#5E7066] mt-1">
                  Digital Loyalty Cards
                </div>
              </div>
            </div>

            <h1 className="text-3xl sm:text-4xl font-extrabold text-[#111C16] tracking-tight leading-tight">
              {isRegister ? 'Start your digital loyalty club' : 'Welcome Back!'}
            </h1>
            <p className="text-sm sm:text-base text-[#5E7066] mt-3 max-w-md leading-relaxed">
              Manage cards, scan customers, send offers, and view reports — built for busy cafés and restaurants.
            </p>

            <div className="mt-7 grid grid-cols-3 gap-4 sm:gap-6 w-full max-w-md">
              {FEATURE_PILLS.map(({ icon: Icon, label }) => (
                <div key={label} className="flex flex-col items-center lg:items-start gap-2">
                  <div className="w-11 h-11 rounded-2xl bg-[#E4EFE8] border border-[#D2E2D8] flex items-center justify-center text-[#143628] shadow-xs">
                    <Icon className="w-5 h-5" />
                  </div>
                  <span className="text-xs font-semibold text-[#1E3327] leading-snug text-center lg:text-left">
                    {label}
                  </span>
                </div>
              ))}
            </div>

            <div className="mt-7 inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/90 border border-[#DCE6DF] shadow-xs text-xs font-semibold text-[#143628]">
              <Sparkles className="w-3.5 h-3.5 text-[#D4962A]" />
              <span>14-Day Free Trial · Zero App Install for Customers</span>
            </div>
          </section>

          {/* Right Auth Card */}
          <section className="lg:col-span-6 w-full max-w-md mx-auto">
            <div className="bg-white rounded-3xl shadow-xl shadow-[#143628]/[0.06] border border-[#E2EAE4] p-7 sm:p-8">
              <div className="flex items-start justify-between gap-3 mb-6">
                <div>
                  <h2 className="text-2xl font-extrabold text-[#111C16] tracking-tight">
                    {isRegister ? 'Create your account' : 'Sign in to your account'}
                  </h2>
                  <p className="text-xs sm:text-sm text-[#5E7066] mt-1">
                    {isRegister ? 'Start your 14-day free café trial' : 'Access your business dashboard'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleDemoLogin}
                  disabled={loading}
                  title="Instant login with demo café account"
                  className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#FDF6E7] hover:bg-[#FAECD0] border border-[#EED9A8] text-xs font-semibold text-[#6F4D11] transition cursor-pointer disabled:opacity-60"
                >
                  <Coffee className="w-3.5 h-3.5 text-[#B97B16]" />
                  <span>Demo: Nexus Café</span>
                </button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                {isRegister && (
                  <div>
                    <label className="block text-xs font-semibold text-[#3C4F44] mb-1.5">
                      Café or Business Name
                    </label>
                    <div className="relative">
                      <Store className="w-4 h-4 text-[#6B7E73] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        required
                        value={businessName}
                        onChange={(e) => setBusinessName(e.target.value)}
                        placeholder="e.g. Aroma Coffee Co."
                        className="w-full rounded-xl border border-[#DCE6DF] bg-[#F7FAF7] pl-10 pr-4 py-2.5 text-sm text-[#111C16] placeholder-[#829489] focus:bg-white focus:border-[#143628] focus:ring-2 focus:ring-[#143628]/15 focus:outline-none transition"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-[#3C4F44] mb-1.5">
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-[#6B7E73] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="email"
                      required
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="owner@yourcafe.com"
                      className="w-full rounded-xl border border-[#DCE6DF] bg-[#F7FAF7] pl-10 pr-4 py-2.5 text-sm text-[#111C16] placeholder-[#829489] focus:bg-white focus:border-[#143628] focus:ring-2 focus:ring-[#143628]/15 focus:outline-none transition"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-semibold text-[#3C4F44]">Password</label>
                    {!isRegister && (
                      <button
                        type="button"
                        onClick={() => setShowForgotHelp((prev) => !prev)}
                        className="text-xs font-semibold text-[#143628] hover:underline cursor-pointer"
                      >
                        Forgot password?
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-[#6B7E73] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      autoComplete={isRegister ? 'new-password' : 'current-password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={isRegister ? 'At least 6 characters' : 'Enter your password'}
                      className="w-full rounded-xl border border-[#DCE6DF] bg-[#F7FAF7] pl-10 pr-10 py-2.5 text-sm text-[#111C16] placeholder-[#829489] focus:bg-white focus:border-[#143628] focus:ring-2 focus:ring-[#143628]/15 focus:outline-none transition"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6B7E73] hover:text-[#143628] cursor-pointer p-0.5"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {showForgotHelp && !isRegister && (
                  <div className="rounded-xl bg-[#F4F8F5] border border-[#DCE6DF] p-3.5 text-xs text-[#2E4237] space-y-2">
                    <div className="flex items-start gap-2">
                      <HelpCircle className="w-4 h-4 text-[#143628] shrink-0 mt-0.5" />
                      <div>
                        <p className="font-semibold text-[#111C16]">Need a password reset?</p>
                        <p className="text-[#5E7066] mt-0.5 leading-relaxed">
                          Cashier staff: ask your café owner to create a new login in the{' '}
                          <span className="font-semibold text-[#143628]">Home</span> tab. Café owners:
                          message BitePass Admin to reset your password in 1 click.
                        </p>
                      </div>
                    </div>
                    <a
                      href={resetWhatsappUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#143628] hover:underline"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      Contact BitePass Support on WhatsApp
                    </a>
                  </div>
                )}

                {error && (
                  <div className="rounded-xl bg-[#FEEBEB] border border-[#F5C2C2] px-3.5 py-2.5 text-xs text-[#A82A2A] font-medium">
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 px-4 rounded-xl bg-[#143628] hover:bg-[#1B4735] text-white text-sm font-semibold flex items-center justify-center gap-2 transition cursor-pointer shadow-sm disabled:opacity-60"
                >
                  <span>{loading ? 'Please wait...' : isRegister ? 'Create Free Account' : 'Sign In'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>

              <div className="mt-5 flex items-center gap-3">
                <div className="flex-1 h-px bg-[#E8EFEA]" />
                <span className="text-xs text-[#7B8E82]">or</span>
                <div className="flex-1 h-px bg-[#E8EFEA]" />
              </div>

              <div className="mt-4 text-center text-xs text-[#5E7066]">
                {isRegister ? 'Already have an account? ' : 'New café or retail store? '}
                <button
                  type="button"
                  onClick={() => {
                    setIsRegister((prev) => !prev);
                    setShowForgotHelp(false);
                    setError('');
                  }}
                  className="inline-flex items-center gap-1 font-bold text-[#143628] hover:underline cursor-pointer"
                >
                  <span>{isRegister ? 'Sign In' : 'Register free'}</span>
                  {!isRegister && <UserPlus className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>
          </section>
        </div>
      </main>

      {/* Minimal Desktop Footer Bar */}
      <footer className="relative z-10 border-t border-[#E2EAE4] bg-white/75 backdrop-blur-sm px-5 py-2.5 flex items-center justify-between text-xs text-[#5E7066]">
        <div className="flex items-center gap-2 font-medium text-[#1E3327]">
          <span
            className={`w-2 h-2 rounded-full ${
              serverReady ? 'bg-emerald-500' : 'bg-amber-400 animate-pulse'
            }`}
          />
          <span>Ready to use</span>
        </div>
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5">
            <Wifi className={`w-3.5 h-3.5 ${serverReady ? 'text-emerald-600' : 'text-amber-500'}`} />
            <span>{serverReady ? 'Cloud Connected' : 'Connecting Cloud...'}</span>
          </span>
          <span className="text-[#CBD7CF]">|</span>
          <span className="font-semibold text-[#143628]">BitePass v1.0.0</span>
        </div>
      </footer>
    </div>
  );
}
