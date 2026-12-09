import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import {
  Award,
  BellRing,
  Check,
  Copy,
  ExternalLink,
  Printer,
  Shield,
  Sparkles,
  Stamp,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import { apiRequest, getPublicUrl } from '../api';
import { MerchantAvatar, BitePassLogo } from '../components/BrandLogo';

export default function HomePage() {
  const [data, setData] = useState(null);
  const [copied, setCopied] = useState(false);
  const [staffList, setStaffList] = useState([]);
  const [staffName, setStaffName] = useState('');
  const [staffEmail, setStaffEmail] = useState('');
  const [staffPassword, setStaffPassword] = useState('');
  const [staffBusy, setStaffBusy] = useState(false);
  const [staffError, setStaffError] = useState('');

  useEffect(() => {
    apiRequest('/api/dashboard/home')
      .then((res) => {
        setData(res);
        if (res?.merchant?.role !== 'staff') {
          apiRequest('/api/staff').then(setStaffList).catch(() => {});
        }
      })
      .catch(console.error);
  }, []);

  if (!data) {
    return <div className="text-sm text-[#5E7066]">Loading dashboard...</div>;
  }

  async function handleAddStaff(e) {
    e.preventDefault();
    setStaffError('');
    setStaffBusy(true);
    try {
      const created = await apiRequest('/api/staff', {
        method: 'POST',
        body: JSON.stringify({
          name: staffName,
          email: staffEmail,
          password: staffPassword,
        }),
      });
      setStaffList((prev) => [created, ...prev]);
      setStaffName('');
      setStaffEmail('');
      setStaffPassword('');
    } catch (err) {
      setStaffError(err.message);
    } finally {
      setStaffBusy(false);
    }
  }

  async function handleDeleteStaff(staffId) {
    setStaffError('');
    try {
      await apiRequest(`/api/staff/${staffId}`, { method: 'DELETE' });
      setStaffList((prev) => prev.filter((s) => s.id !== staffId));
    } catch (err) {
      setStaffError(err.message);
    }
  }

  const { merchant, card, stats, recent_activity } = data;
  const joinUrl = getPublicUrl(`/join/${card?.join_code}`);

  function handleCopy() {
    navigator.clipboard.writeText(joinUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#111C16]">
            Welcome back, {merchant.business_name}
          </h1>
          <p className="text-sm text-[#5E7066] mt-1">
            Regular customers banane ka poora system — bas ek QR code mein.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <Link
            to="/app/scan"
            className="px-4 py-2.5 rounded-xl bg-[#143628] hover:bg-[#1B4735] text-white text-sm font-bold inline-flex items-center gap-2 transition shadow-sm"
          >
            <BellRing className="w-4 h-4" /> Live Check-Ins & Stamps
          </Link>
        </div>
      </div>

      {/* Quick KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-[#E2EAE4] p-5 flex items-center gap-4">
          <div className="w-11 h-11 rounded-xl bg-[#E7F0EA] text-[#143628] flex items-center justify-center">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-[#6B8074]">
              Cardholders
            </div>
            <div className="text-2xl font-extrabold text-[#111C16]">{stats.total_customers}</div>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-[#E2EAE4] p-5 flex items-center gap-4">
          <div className="w-11 h-11 rounded-xl bg-[#E7F0EA] text-[#143628] flex items-center justify-center">
            <Stamp className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-[#6B8074]">
              Total Stamps Given
            </div>
            <div className="text-2xl font-extrabold text-[#111C16]">{stats.total_stamps}</div>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-[#E2EAE4] p-5 flex items-center gap-4">
          <div className="w-11 h-11 rounded-xl bg-[#FEF3C7] text-[#92400E] flex items-center justify-center">
            <Award className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-[#6B8074]">
              Rewards Redeemed
            </div>
            <div className="text-2xl font-extrabold text-[#111C16]">{stats.total_rewards}</div>
          </div>
        </div>
      </div>

      {/* Counter QR Poster + Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Counter QR Standee Poster matching video opening frame */}
        <div className="lg:col-span-5 bg-white rounded-3xl border border-[#E2EAE4] p-6 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <span className="text-xs font-bold uppercase tracking-wider text-[#5E7066]">
              Counter QR Poster
            </span>
            <div className="flex items-center gap-2">
              <button
                onClick={handleCopy}
                className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-[#F1F5F2] hover:bg-[#E4ECE6] text-[#143628] inline-flex items-center gap-1 cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Copied' : 'Copy link'}
              </button>
              <button
                onClick={() => window.print()}
                className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-[#F1F5F2] hover:bg-[#E4ECE6] text-[#143628] inline-flex items-center gap-1 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" /> Print
              </button>
            </div>
          </div>

          <div className="rounded-3xl border border-[#E2EAE4] bg-white p-6 text-center shadow-lg max-w-[300px] mx-auto">
            <div className="flex items-center justify-center gap-2.5 mb-5">
              <MerchantAvatar
                logoUrl={card?.logo_url || merchant.logo_url}
                businessName={merchant.business_name}
                size="sm"
              />
              <div className="text-left">
                <div className="text-sm font-extrabold text-[#111C16] leading-tight">
                  {merchant.business_name}
                </div>
                <div className="text-[11px] text-[#6B8074]">Loyalty card</div>
              </div>
            </div>

            <div className="inline-block p-3 rounded-2xl bg-white border border-[#EEF3EF]">
              <QRCodeSVG value={joinUrl} size={156} level="M" />
            </div>

            <p className="mt-4 text-sm font-bold text-[#111C16]">
              Scan karke loyalty card paayein
            </p>
            <p className="text-xs text-[#6B8074] mt-0.5">
              {card?.card_type === 'stamps'
                ? `${card?.stamps_required} stamps pe ${card?.reward_title}`
                : card?.card_type === 'points'
                  ? `${card?.points_required} points pe ${card?.reward_title}`
                  : 'Exclusive Bronze to Gold perks'}
            </p>

            <div className="mt-5 pt-3 border-t border-[#F0F4F1] flex items-center justify-center gap-1.5 text-[11px] font-semibold text-[#5E7066]">
              <BitePassLogo className="w-3.5 h-3.5" />
              Powered by BitePass
            </div>
          </div>

          <div className="mt-5 flex justify-center">
            <a
              href={joinUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#143628] hover:underline"
            >
              Test Customer Join Flow <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>

        {/* Recent Activity */}
        <div className="lg:col-span-7 bg-white rounded-3xl border border-[#E2EAE4] p-6 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-extrabold text-[#111C16]">Recent Activity</h2>
            <Link to="/app/customers" className="text-xs font-bold text-[#143628] hover:underline">
              View all customers
            </Link>
          </div>

          {recent_activity.length === 0 ? (
            <div className="py-12 text-center text-sm text-[#6B8074]">
              <Sparkles className="w-6 h-6 mx-auto mb-2 opacity-60" />
              No scans yet. Share your Counter QR or scan a customer card!
            </div>
          ) : (
            <div className="divide-y divide-[#F0F4F1]">
              {recent_activity.map((item) => (
                <div key={item.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-full bg-[#E7F0EA] text-[#143628] font-bold text-xs flex items-center justify-center shrink-0">
                      {item.customer_name
                        .split(' ')
                        .map((w) => w[0])
                        .join('')
                        .slice(0, 2)
                        .toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-[#111C16] truncate">
                        {item.customer_name}
                      </div>
                      <div className="text-xs text-[#6B8074]">{item.note}</div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <span
                      className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                        item.type === 'reward_redeemed'
                          ? 'bg-[#FEF3C7] text-[#92400E]'
                          : 'bg-[#E7F0EA] text-[#143628]'
                      }`}
                    >
                      {item.type === 'reward_redeemed' ? 'Reward' : `+${item.delta}`}
                    </span>
                    <div className="text-[11px] text-[#8CA094] mt-0.5">
                      {new Date(item.created_at).toLocaleDateString()}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Cashier / Staff Logins (Owner Only) */}
      {merchant?.role !== 'staff' && (
        <div className="bg-white rounded-3xl border border-[#E2EAE4] p-6 shadow-sm space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <Shield className="w-4 h-4 text-[#143628]" />
                <h2 className="text-base font-extrabold text-[#111C16]">Cashier / Staff Logins</h2>
              </div>
              <p className="text-xs text-[#6B8074] mt-0.5">
                Cashiers can only open Home, Check-Ins (+1 Stamp / Give Reward), and Customers — never Card design, Messages, Shops, or Reports.
              </p>
            </div>
          </div>

          <form onSubmit={handleAddStaff} className="grid sm:grid-cols-4 gap-3 items-end">
            <div>
              <label className="block text-xs font-bold text-[#3C5246] mb-1">Cashier Name</label>
              <input
                type="text"
                required
                placeholder="e.g. Rahul Counter 1"
                value={staffName}
                onChange={(e) => setStaffName(e.target.value)}
                className="w-full rounded-xl border border-[#DCE6DF] bg-[#F7FAF7] px-3.5 py-2 text-sm focus:bg-white focus:border-[#143628] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#3C5246] mb-1">Staff Email</label>
              <input
                type="email"
                required
                placeholder="cashier@yourcafe.com"
                value={staffEmail}
                onChange={(e) => setStaffEmail(e.target.value)}
                className="w-full rounded-xl border border-[#DCE6DF] bg-[#F7FAF7] px-3.5 py-2 text-sm focus:bg-white focus:border-[#143628] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#3C5246] mb-1">Password</label>
              <input
                type="password"
                required
                minLength={6}
                placeholder="Min 6 characters"
                value={staffPassword}
                onChange={(e) => setStaffPassword(e.target.value)}
                className="w-full rounded-xl border border-[#DCE6DF] bg-[#F7FAF7] px-3.5 py-2 text-sm focus:bg-white focus:border-[#143628] focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={staffBusy}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#143628] hover:bg-[#1B4735] text-white text-sm font-bold cursor-pointer disabled:opacity-60"
            >
              <UserPlus className="w-4 h-4" />
              <span>{staffBusy ? 'Adding...' : 'Add Cashier'}</span>
            </button>
          </form>

          {staffError && (
            <div className="rounded-xl bg-red-50 text-red-700 text-xs font-semibold px-3.5 py-2">
              {staffError}
            </div>
          )}

          {staffList.length === 0 ? (
            <div className="text-xs text-[#6B8074] bg-[#FAFBF9] border border-[#EEF3EF] rounded-2xl px-4 py-3">
              No cashier logins created yet. Add one above so your counter staff can sign in safely.
            </div>
          ) : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {staffList.map((staff) => (
                <div
                  key={staff.id}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-[#E8EFEA] bg-[#FAFBF9] px-4 py-3"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-[#111C16] truncate">{staff.name}</div>
                    <div className="text-xs text-[#6B8074] truncate">{staff.email}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteStaff(staff.id)}
                    title="Remove cashier login"
                    className="p-2 rounded-lg text-[#6B8074] hover:bg-red-50 hover:text-red-600 transition cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
