import React from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  BellRing,
  CreditCard,
  Home,
  Lock,
  LogOut,
  MapPin,
  MessageSquare,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { clearToken } from '../api';
import { PerchBirdMark } from './BrandLogo';

const NAV_ITEMS = [
  { to: '/app/home', label: 'Home', icon: Home },
  { to: '/app/cards', label: 'Cards', icon: CreditCard },
  { to: '/app/scan', label: 'Check-Ins', icon: BellRing },
  { to: '/app/customers', label: 'Customers', icon: Users },
  { to: '/app/messages', label: 'Messages', icon: MessageSquare },
  { to: '/app/shops', label: 'Shops', icon: MapPin },
  { to: '/app/reports', label: 'Reports', icon: BarChart3 },
];

export default function DashboardLayout({ merchant, onLogout }) {
  const navigate = useNavigate();

  const navItems = merchant?.is_super_admin
    ? [...NAV_ITEMS, { to: '/app/admin', label: 'Super Admin', icon: ShieldCheck }]
    : NAV_ITEMS;

  const isLocked = merchant && !merchant.subscription_active && !merchant.is_super_admin;

  function handleLogout() {
    clearToken();
    if (onLogout) onLogout();
    navigate('/login');
  }

  return (
    <div className="min-h-screen bg-[#F4F7F4] flex flex-col md:flex-row">
      {/* Sidebar matching Perch UI */}
      <aside className="w-full md:w-64 bg-white border-b md:border-b-0 md:border-r border-[#E2EAE4] flex flex-col shrink-0">
        <div className="px-6 py-5 border-b border-[#EEF3EF] flex items-center justify-between md:justify-start gap-2.5">
          <div className="flex items-center gap-2 min-w-0">
            <PerchBirdMark className="w-6 h-6 text-[#143628] shrink-0" />
            <span className="font-extrabold text-base text-[#111C16] tracking-tight">BitePass</span>
            <span className="text-[#8CA094]">–</span>
            <span className="text-sm font-semibold text-[#3C5246] truncate">
              {merchant?.business_name || 'Your Shop'}
            </span>
          </div>
          <button
            onClick={handleLogout}
            className="md:hidden text-xs font-semibold text-[#5E7066] hover:text-red-600 flex items-center gap-1"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>

        <nav className="p-3 flex md:flex-col gap-1 overflow-x-auto flex-1">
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

        <div className="hidden md:flex p-4 border-t border-[#EEF3EF] items-center justify-between">
          <div className="min-w-0">
            <div className="text-xs font-bold text-[#111C16] truncate">
              {merchant?.business_name}
            </div>
            <div className="text-[11px] text-[#6B8074] truncate">{merchant?.email}</div>
          </div>
          <button
            onClick={handleLogout}
            title="Sign out"
            className="p-2 rounded-lg text-[#5E7066] hover:bg-red-50 hover:text-red-600 transition cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 p-5 md:p-8 lg:p-10 max-w-6xl w-full mx-auto">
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
                href={`https://wa.me/?text=${encodeURIComponent(
                  `Hi BitePass Team, I want to renew subscription for ${merchant.business_name} (${merchant.email}).`
                )}`}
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
            {merchant?.plan_name === 'trial' &&
              merchant?.days_remaining != null &&
              !merchant?.is_super_admin && (
                <div className="mb-5 px-4 py-2.5 rounded-2xl bg-[#FEF3C7] border border-[#FDE68A] text-xs font-bold text-[#92400E] flex flex-wrap items-center justify-between gap-2">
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
    </div>
  );
}
