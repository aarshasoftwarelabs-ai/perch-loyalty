import React from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  CreditCard,
  Home,
  LogOut,
  MapPin,
  MessageSquare,
  QrCode,
  Users,
} from 'lucide-react';
import { clearToken } from '../api';
import { PerchBirdMark } from './BrandLogo';

const NAV_ITEMS = [
  { to: '/app/home', label: 'Home', icon: Home },
  { to: '/app/cards', label: 'Cards', icon: CreditCard },
  { to: '/app/scan', label: 'Scan', icon: QrCode },
  { to: '/app/customers', label: 'Customers', icon: Users },
  { to: '/app/messages', label: 'Messages', icon: MessageSquare },
  { to: '/app/shops', label: 'Shops', icon: MapPin },
  { to: '/app/reports', label: 'Reports', icon: BarChart3 },
];

export default function DashboardLayout({ merchant, onLogout }) {
  const navigate = useNavigate();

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
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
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
        <Outlet />
      </main>
    </div>
  );
}
