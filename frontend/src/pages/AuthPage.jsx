import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Sparkles } from 'lucide-react';
import { apiRequest, setToken } from '../api';
import { PerchBirdMark } from '../components/BrandLogo';

export default function AuthPage({ mode = 'login', onAuthSuccess }) {
  const navigate = useNavigate();
  const [isRegister, setIsRegister] = useState(mode === 'register');
  const [businessName, setBusinessName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const endpoint = isRegister ? '/api/auth/register' : '/api/auth/login';
      const body = isRegister ? { business_name: businessName, email, password } : { email, password };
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

  async function handleDemoLogin() {
    setError('');
    setLoading(true);
    try {
      const data = await apiRequest('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: 'demo@nexuscafe.com', password: 'demo1234' }),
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

  return (
    <div className="min-h-screen bg-[#F4F7F4] flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-3xl shadow-xl border border-[#E2EAE4] p-8">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-[#E7F0EA] flex items-center justify-center">
              <PerchBirdMark className="w-6 h-6 text-[#143628]" />
            </div>
            <div>
              <div className="text-xl font-extrabold tracking-tight text-[#111C16]">BitePass</div>
              <div className="text-xs text-[#5E7066]">Digital Loyalty Cards</div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleDemoLogin}
            disabled={loading}
            className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-full bg-[#FEF3C7] text-[#92400E] hover:bg-[#FDE68A] transition cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Demo: Nexus Café
          </button>
        </div>

        <h1 className="text-2xl font-extrabold text-[#111C16]">
          {isRegister ? 'Create your shop account' : 'Sign in to your dashboard'}
        </h1>
        <p className="text-sm text-[#5E7066] mt-1">
          {isRegister
            ? 'Launch a QR loyalty card for your café or store in 30 seconds.'
            : 'Manage cards, scan customers, send offers, and view reports.'}
        </p>

        {error && (
          <div className="mt-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm font-medium">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          {isRegister && (
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#5E7066] mb-1.5">
                Café / Business Name
              </label>
              <input
                type="text"
                required
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                placeholder="e.g. Nexus Café"
                className="w-full px-4 py-2.5 rounded-xl border border-[#D4DFD8] bg-[#FAFBF9] focus:outline-none focus:ring-2 focus:ring-[#143628] text-sm"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-[#5E7066] mb-1.5">
              Email
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="owner@yourcafe.com"
              className="w-full px-4 py-2.5 rounded-xl border border-[#D4DFD8] bg-[#FAFBF9] focus:outline-none focus:ring-2 focus:ring-[#143628] text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-[#5E7066] mb-1.5">
              Password
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full px-4 py-2.5 rounded-xl border border-[#D4DFD8] bg-[#FAFBF9] focus:outline-none focus:ring-2 focus:ring-[#143628] text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-xl bg-[#143628] hover:bg-[#1B4735] text-white font-bold text-sm flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-60"
          >
            {loading ? 'Please wait...' : isRegister ? 'Create Shop Account' : 'Sign In'}
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        <div className="mt-6 pt-5 border-t border-[#E8EFEA] text-center text-sm text-[#5E7066]">
          {isRegister ? 'Already have a merchant account?' : 'New café or retail store?'}{' '}
          <button
            type="button"
            onClick={() => {
              setIsRegister(!isRegister);
              setError('');
            }}
            className="font-bold text-[#143628] hover:underline cursor-pointer"
          >
            {isRegister ? 'Sign in' : 'Register free'}
          </button>
        </div>
      </div>
    </div>
  );
}
