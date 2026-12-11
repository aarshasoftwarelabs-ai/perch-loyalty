import React, { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  BellRing,
  CreditCard,
  Home,
  KeyRound,
  Lock,
  LogOut,
  MapPin,
  MessageSquare,
  Receipt,
  ShieldCheck,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { apiRequest, clearToken, getSupportWhatsAppUrl } from '../api';
import { BitePassLogo } from './BrandLogo';

const NAV_ITEMS = [
  { to: '/app/home', label: 'Home', icon: Home },
  { to: '/app/billing', label: 'Billing (POS)', icon: Receipt },
  { to: '/app/expenses', label: 'Kharcha & Profit', icon: Wallet },
  { to: '/app/cards', label: 'Cards', icon: CreditCard },
  { to: '/app/scan', label: 'Check-Ins', icon: BellRing },
  { to: '/app/customers', label: 'Customers', icon: Users },
  { to: '/app/messages', label: 'Messages', icon: MessageSquare },
  { to: '/app/shops', label: 'Shops', icon: MapPin },
  { to: '/app/reports', label: 'Reports', icon: BarChart3 },
];

const STAFF_PATHS = new Set(['/app/home', '/app/billing', '/app/scan', '/app/customers']);

export default function DashboardLayout({ merchant, onLogout }) {
  const navigate = useNavigate();
  const [pwOpen, setPwOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [pwSaving, setPwSaving] = useState(false);
  const [pwError, setPwError] = useState('');
  const [pwSuccess, setPwSuccess] = useState('');

  const isStaff = merchant?.role === 'staff';
  const baseNav = isStaff
    ? NAV_ITEMS.filter((item) => STAFF_PATHS.has(item.to))
    : NAV_ITEMS;
  const navItems = !isStaff && merchant?.is_super_admin
    ? [...baseNav, { to: '/app/admin', label: 'Super Admin', icon: ShieldCheck }]
    : baseNav;

  const isLocked = merchant && !merchant.subscription_active && !merchant.is_super_admin;

  function handleLogout() {
    clearToken();
    if (onLogout) onLogout();
    navigate('/login');
  }

  function openPasswordModal() {
    setPwError('');
    setPwSuccess('');
    setCurrentPassword('');
    setNewPassword('');
    setPwOpen(true);
  }

  async function handleChangePassword(e) {
    e.preventDefault();
    setPwError('');
    setPwSuccess('');
    setPwSaving(true);
    try {
      await apiRequest('/api/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({
          current_password: currentPassword,
          new_password: newPassword,
        }),
      });
      setPwSuccess('Password updated successfully.');
      setCurrentPassword('');
      setNewPassword('');
    } catch (err) {
      setPwError(err.message);
    } finally {
      setPwSaving(false);
    }
  }

  return (
    <div className="h-screen overflow-hidden bg-[#F4F7F4] flex flex-col md:flex-row">
      {/* Sidebar matching BitePass UI */}
      <aside className="w-full md:w-64 h-auto md:h-screen md:sticky md:top-0 bg-white border-b md:border-b-0 md:border-r border-[#E2EAE4] flex flex-col shrink-0 print:hidden">
        <div className="px-6 py-5 border-b border-[#EEF3EF] flex items-center justify-between md:justify-start gap-2.5">
          <div className="flex items-center gap-2 min-w-0">
            <BitePassLogo className="w-6 h-6 shrink-0" />
            <span className="font-extrabold text-base text-[#111C16] tracking-tight">BitePass</span>
            <span className="text-[#8CA094]">–</span>
            <span className="text-sm font-semibold text-[#3C5246] truncate">
              {merchant?.business_name || 'Your Shop'}
            </span>
          </div>
          <div className="md:hidden flex items-center gap-2">
            <button
              type="button"
              onClick={openPasswordModal}
              title="Change password"
              className="p-1.5 rounded-lg text-[#5E7066] hover:bg-[#EFF4F0] hover:text-[#143628]"
            >
              <KeyRound className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="text-xs font-semibold text-[#5E7066] hover:text-red-600 flex items-center gap-1"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>

        <nav className="p-3 flex md:flex-col gap-1 overflow-x-auto md:overflow-y-hidden md:overflow-x-hidden flex-1">
          {navItems.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-semibold transition whitespace-nowrap ${
                  isActive
                    ? 'bg-[#143628] text-white shadow-sm'
                    : 'text-[#4B6155] hover:bg-[#EFF4F0] hover:text-[#111C16]'
                }`
              }
            >
              <Icon className="w-4 h-4 shrink-0" />
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="hidden md:flex p-4 border-t border-[#EEF3EF] items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-xs font-bold text-[#111C16] truncate">
              {merchant?.business_name}
            </div>
            {isStaff ? (
              <div className="mt-0.5 inline-flex items-center px-2 py-0.5 rounded-full bg-[#E7F0EA] text-[#143628] text-[10px] font-bold">
                Staff: {merchant?.staff_name || 'Cashier'}
              </div>
            ) : (
              <div className="text-[11px] text-[#6B8074] truncate">{merchant?.email}</div>
            )}
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={openPasswordModal}
              title="Change password"
              className="p-2 rounded-lg text-[#5E7066] hover:bg-[#EFF4F0] hover:text-[#143628] transition cursor-pointer"
            >
              <KeyRound className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleLogout}
              title="Sign out"
              className="p-2 rounded-lg text-[#5E7066] hover:bg-red-50 hover:text-red-600 transition cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 h-screen overflow-y-auto [scrollbar-gutter:stable] p-5 md:p-8 lg:p-10 max-w-6xl w-full mx-auto print:p-0 print:max-w-none">
        {isLocked ? (
          <div className="max-w-lg mx-auto mt-10 bg-white rounded-3xl border border-[#E2EAE4] p-8 shadow-sm text-center space-y-5">
            <div className="w-14 h-14 rounded-2xl bg-red-50 text-red-600 flex items-center justify-center mx-auto">
              <Lock className="w-7 h-7" />
            </div>
            <div>
              <h1 className="text-2xl font-extrabold text-[#111C16]">
                BitePass Subscription Expired
              </h1>
              <p className="text-sm text-[#5E7066] mt-2">
                Your 14-day trial or plan for <strong>{merchant.business_name}</strong> has ended.
                Renew your plan to continue scanning cards and sending offers.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3 text-left">
              <div className="p-4 rounded-2xl bg-[#FAFBF9] border border-[#E2EAE4]">
                <div className="text-xs font-extrabold uppercase text-[#5E7066]">Starter</div>
                <div className="text-lg font-extrabold text-[#111C16] mt-0.5">₹799 / mo</div>
                <div className="text-xs text-[#6B8074] mt-1">Unlimited QR stamps & customers</div>
              </div>
              <div className="p-4 rounded-2xl bg-[#E7F0EA] border border-[#C6DBD0]">
                <div className="text-xs font-extrabold uppercase text-[#143628]">Pro Plan</div>
                <div className="text-lg font-extrabold text-[#143628] mt-0.5">₹1,499 / mo</div>
                <div className="text-xs text-[#3C5246] mt-1">Offers, Geopush, Points & VIP</div>
              </div>
            </div>
            <div className="flex flex-col sm:flex-row gap-2.5 justify-center pt-1">
              <a
                href={getSupportWhatsAppUrl(
                  `Hi BitePass Team, I want to renew subscription for ${merchant.business_name} (${merchant.email}).`,
                )}
                target="_blank"
                rel="noreferrer"
                className="px-5 py-2.5 rounded-xl bg-[#143628] hover:bg-[#1B4735] text-white text-sm font-bold"
              >
                Renew via WhatsApp
              </a>
              <button
                type="button"
                onClick={handleLogout}
                className="px-5 py-2.5 rounded-xl bg-[#F1F5F2] hover:bg-[#E2EAE4] text-[#111C16] text-sm font-bold cursor-pointer"
              >
                Sign Out
              </button>
            </div>
          </div>
        ) : (
          <>
            {!isStaff &&
              merchant?.plan_name === 'trial' &&
              merchant?.days_remaining != null &&
              !merchant?.is_super_admin && (
                <div className="mb-5 px-4 py-2.5 rounded-2xl bg-[#FEF3C7] border border-[#FDE68A] text-xs font-bold text-[#92400E] flex flex-wrap items-center justify-between gap-2 print:hidden">
                  <span>
                    14-Day Free Trial · {merchant.days_remaining}{' '}
                    {merchant.days_remaining === 1 ? 'day' : 'days'} remaining
                  </span>
                  <span className="font-semibold">Starter ₹799/mo · Pro ₹1,499/mo</span>
                </div>
              )}
            <Outlet />
          </>
        )}
      </main>

      {pwOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-white rounded-3xl border border-[#E2EAE4] shadow-xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-[#143628]" />
                <h2 className="text-base font-extrabold text-[#111C16]">Change Password</h2>
              </div>
              <button
                type="button"
                onClick={() => setPwOpen(false)}
                className="p-1 rounded-lg text-[#6B8074] hover:bg-[#F1F5F2] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleChangePassword} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-[#3C5246] mb-1">
                  Current Password
                </label>
                <input
                  type="password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="w-full rounded-xl border border-[#DCE6DF] bg-[#F7FAF7] px-3.5 py-2 text-sm focus:bg-white focus:border-[#143628] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#3C5246] mb-1">
                  New Password
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  placeholder="At least 6 characters"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full rounded-xl border border-[#DCE6DF] bg-[#F7FAF7] px-3.5 py-2 text-sm focus:bg-white focus:border-[#143628] focus:outline-none"
                />
              </div>

              {pwError && (
                <div className="rounded-xl bg-red-50 text-red-700 text-xs font-semibold px-3 py-2">
                  {pwError}
                </div>
              )}
              {pwSuccess && (
                <div className="rounded-xl bg-[#E7F0EA] text-[#143628] text-xs font-semibold px-3 py-2">
                  {pwSuccess}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setPwOpen(false)}
                  className="px-4 py-2 rounded-xl bg-[#F1F5F2] hover:bg-[#E2EAE4] text-xs font-bold text-[#111C16] cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="submit"
                  disabled={pwSaving}
                  className="px-4 py-2 rounded-xl bg-[#143628] hover:bg-[#1B4735] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                >
                  {pwSaving ? 'Saving...' : 'Update Password'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
