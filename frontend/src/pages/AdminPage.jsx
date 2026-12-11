import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, KeyRound, Lock, Search, ShieldCheck, Store, Users, X } from 'lucide-react';
import { apiRequest } from '../api';

export default function AdminPage({ merchant }) {
  const [data, setData] = useState(null);
  const [query, setQuery] = useState('');
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [resetTarget, setResetTarget] = useState(null);
  const [resetPassword, setResetPassword] = useState('');

  const loadMerchants = useCallback(async () => {
    try {
      const res = await apiRequest('/api/admin/merchants');
      setError('');
      setData(res);
    } catch (err) {
      setError(err.message);
    }
  }, []);

  useEffect(() => {
    if (!merchant?.is_super_admin) return;
    let active = true;
    apiRequest('/api/admin/merchants')
      .then((res) => {
        if (active) {
          setError('');
          setData(res);
        }
      })
      .catch((err) => {
        if (active) setError(err.message);
      });
    return () => {
      active = false;
    };
  }, [merchant]);

  async function updateMerchant(id, payload, label) {
    setBusyId(id);
    setStatusMsg('');
    setError('');
    try {
      await apiRequest(`/api/admin/merchants/${id}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      await loadMerchants();
      setStatusMsg(label);
      setTimeout(() => setStatusMsg(''), 2500);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  }

  if (!merchant?.is_super_admin) {
    return (
      <div className="bg-white rounded-3xl border border-[#E2EAE4] p-8 text-center text-sm text-red-600 font-semibold">
        Super Admin access only.
      </div>
    );
  }

  if (error && !data) {
    return <div className="text-sm text-red-600 font-semibold">{error}</div>;
  }

  if (!data) {
    return <div className="text-sm text-[#5E7066]">Loading Super Admin panel...</div>;
  }

  const { summary, merchants } = data;
  const filtered = merchants.filter((m) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      m.business_name.toLowerCase().includes(q) ||
      m.email.toLowerCase().includes(q) ||
      m.plan_name.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#143628] bg-[#E7F0EA] px-3 py-1 rounded-full mb-2">
            <ShieldCheck className="w-3.5 h-3.5" /> BitePass Super Admin
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#111C16]">
            Shops & Subscriptions
          </h1>
          <p className="text-sm text-[#5E7066] mt-1">
            Activate plans, extend trials, or suspend shops in one click.
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-[#6B8074] absolute left-3.5 top-3" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search shop name or email..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[#D4DFD8] bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#143628]"
          />
        </div>
      </div>

      {/* KPI Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-[#E2EAE4] p-4">
          <div className="text-xs font-bold uppercase tracking-wider text-[#6B8074] flex items-center gap-1.5">
            <Store className="w-3.5 h-3.5" /> Total Shops
          </div>
          <div className="text-2xl font-extrabold text-[#111C16] mt-1">{summary.total_shops}</div>
        </div>
        <div className="bg-white rounded-2xl border border-[#E2EAE4] p-4">
          <div className="text-xs font-bold uppercase tracking-wider text-[#143628]">
            Active Paid
          </div>
          <div className="text-2xl font-extrabold text-[#143628] mt-1">{summary.active_paid}</div>
        </div>
        <div className="bg-white rounded-2xl border border-[#E2EAE4] p-4">
          <div className="text-xs font-bold uppercase tracking-wider text-[#92400E]">
            On Free Trial
          </div>
          <div className="text-2xl font-extrabold text-[#92400E] mt-1">{summary.on_trial}</div>
        </div>
        <div className="bg-white rounded-2xl border border-[#E2EAE4] p-4">
          <div className="text-xs font-bold uppercase tracking-wider text-[#6B8074] flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5" /> Total Cardholders
          </div>
          <div className="text-2xl font-extrabold text-[#111C16] mt-1">
            {summary.total_customers}
          </div>
        </div>
      </div>

      {statusMsg && (
        <div className="p-3 rounded-xl bg-[#E7F0EA] text-[#143628] text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" /> {statusMsg}
        </div>
      )}
      {error && (
        <div className="p-3 rounded-xl bg-red-50 text-red-700 text-xs font-bold">{error}</div>
      )}

      {/* Shops Table */}
      <div className="bg-white rounded-3xl border border-[#E2EAE4] shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#EEF3EF] text-[11px] uppercase tracking-wider text-[#6B8074] bg-[#FAFBF9]">
                <th className="py-3.5 px-5 font-bold">Café / Shop</th>
                <th className="py-3.5 px-4 font-bold">Plan</th>
                <th className="py-3.5 px-4 font-bold">Status</th>
                <th className="py-3.5 px-4 font-bold">Customers</th>
                <th className="py-3.5 px-4 font-bold">Stamps</th>
                <th className="py-3.5 px-5 font-bold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0F4F1] text-sm">
              {filtered.map((m) => {
                const isProtected = m.is_super_admin || m.email === 'demo@nexuscafe.com';
                return (
                  <tr key={m.id} className="hover:bg-[#FAFBF9]">
                    <td className="py-3.5 px-5">
                      <div className="font-bold text-[#111C16]">{m.business_name}</div>
                      <div className="text-xs text-[#6B8074]">{m.email}</div>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-bold uppercase bg-[#EEF3EF] text-[#143628]">
                        {m.plan_name}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      {m.subscription_active ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#E7F0EA] text-[#143628]">
                          Active{m.days_remaining != null ? ` · ${m.days_remaining}d left` : ''}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-red-50 text-red-700">
                          <Lock className="w-3 h-3" /> Locked
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 font-semibold">{m.customers_count}</td>
                    <td className="py-3.5 px-4 font-semibold">{m.stamps_count}</td>
                    <td className="py-3.5 px-5 text-right">
                      {isProtected ? (
                        <span className="text-xs text-[#6B8074] font-semibold">Protected</span>
                      ) : (
                        <div className="inline-flex flex-wrap justify-end gap-1.5">
                          <button
                            type="button"
                            disabled={busyId === m.id}
                            onClick={() =>
                              updateMerchant(
                                m.id,
                                { plan_name: 'starter', extend_days: 30, subscription_status: 'active' },
                                `${m.business_name}: +30 days Starter activated`
                              )
                            }
                            className="px-2.5 py-1 rounded-lg bg-[#EEF3EF] hover:bg-[#DCE7DF] text-[#143628] text-xs font-bold cursor-pointer disabled:opacity-50"
                          >
                            +30d Starter
                          </button>
                          <button
                            type="button"
                            disabled={busyId === m.id}
                            onClick={() =>
                              updateMerchant(
                                m.id,
                                { plan_name: 'pro', extend_days: 30, subscription_status: 'active' },
                                `${m.business_name}: +30 days Pro activated`
                              )
                            }
                            className="px-2.5 py-1 rounded-lg bg-[#143628] hover:bg-[#1B4735] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                          >
                            +30d Pro
                          </button>
                          <button
                            type="button"
                            disabled={busyId === m.id}
                            onClick={() =>
                              updateMerchant(
                                m.id,
                                { plan_name: 'pro', extend_days: 365, subscription_status: 'active' },
                                `${m.business_name}: +1 year Pro activated`
                              )
                            }
                            className="px-2.5 py-1 rounded-lg bg-[#FEF3C7] hover:bg-[#FDE68A] text-[#92400E] text-xs font-bold cursor-pointer disabled:opacity-50"
                          >
                            +1 Year
                          </button>
                          <button
                            type="button"
                            disabled={busyId === m.id}
                            onClick={() =>
                              updateMerchant(
                                m.id,
                                {
                                  subscription_status:
                                    m.subscription_status === 'suspended' ? 'active' : 'suspended',
                                },
                                m.subscription_status === 'suspended'
                                  ? `${m.business_name} unsuspended`
                                  : `${m.business_name} locked`
                              )
                            }
                            className={`px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer disabled:opacity-50 ${
                              m.subscription_status === 'suspended'
                                ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                                : 'bg-red-50 text-red-700 hover:bg-red-100'
                            }`}
                          >
                            {m.subscription_status === 'suspended' ? 'Unlock' : 'Lock'}
                          </button>
                          <button
                            type="button"
                            disabled={busyId === m.id}
                            onClick={() => {
                              setResetTarget(m);
                              setResetPassword('');
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#F1F5F2] hover:bg-[#DCE7DF] text-[#111C16] text-xs font-bold cursor-pointer disabled:opacity-50"
                          >
                            <KeyRound className="w-3 h-3" />
                            Reset Password
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {resetTarget && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-white rounded-3xl border border-[#E2EAE4] shadow-xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-[#143628]" />
                <h2 className="text-base font-extrabold text-[#111C16]">Reset Café Password</h2>
              </div>
              <button
                type="button"
                onClick={() => setResetTarget(null)}
                className="p-1 rounded-lg text-[#6B8074] hover:bg-[#F1F5F2] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-[#5E7066]">
              Set a new temporary password for <strong>{resetTarget.business_name}</strong> ({resetTarget.email}).
            </p>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const target = resetTarget;
                const pwd = resetPassword;
                setResetTarget(null);
                setResetPassword('');
                await updateMerchant(
                  target.id,
                  { new_password: pwd },
                  `${target.business_name}: password reset`
                );
              }}
              className="space-y-3"
            >
              <input
                type="password"
                required
                minLength={6}
                placeholder="New password (min 6 characters)"
                value={resetPassword}
                onChange={(e) => setResetPassword(e.target.value)}
                className="w-full rounded-xl border border-[#DCE6DF] bg-[#F7FAF7] px-3.5 py-2.5 text-sm focus:bg-white focus:border-[#143628] focus:outline-none"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setResetTarget(null)}
                  className="px-4 py-2 rounded-xl bg-[#F1F5F2] hover:bg-[#E2EAE4] text-xs font-bold text-[#111C16] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#143628] hover:bg-[#1B4735] text-white text-xs font-bold cursor-pointer"
                >
                  Save Password
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
