import React, { useEffect, useState } from 'react';
import { ExternalLink, MessageCircle, Search, Users } from 'lucide-react';
import { apiRequest, formatWhatsAppUrl, getPublicUrl } from '../api';

export default function CustomersPage() {
  const [customers, setCustomers] = useState([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      apiRequest(`/api/customers?q=${encodeURIComponent(query)}`)
        .then((rows) => {
          if (!active) return;
          setErrorMsg('');
          setCustomers(rows);
        })
        .catch((err) => {
          if (active) setErrorMsg(err.message);
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }, 180);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#111C16]">Customers</h1>
          <p className="text-sm text-[#5E7066] mt-1">
            All cardholders who scanned your Counter QR and joined your loyalty card.
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-[#6B8074] absolute left-3.5 top-3" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search name, phone, or email..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[#D4DFD8] bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#143628]"
          />
        </div>
      </div>

      <div className="bg-white rounded-3xl border border-[#E2EAE4] shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-8 text-sm text-[#6B8074]">Loading customers...</div>
        ) : errorMsg ? (
          <div className="p-8 text-center text-sm text-red-600 font-semibold">{errorMsg}</div>
        ) : customers.length === 0 ? (
          <div className="p-12 text-center text-sm text-[#6B8074]">
            <Users className="w-6 h-6 mx-auto mb-2 opacity-60" />
            No customers found.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#EEF3EF] text-[11px] uppercase tracking-wider text-[#6B8074] bg-[#FAFBF9]">
                  <th className="py-3.5 px-5 font-bold">Cardholder</th>
                  <th className="py-3.5 px-4 font-bold">Stamps</th>
                  <th className="py-3.5 px-4 font-bold">Points</th>
                  <th className="py-3.5 px-4 font-bold">Tier</th>
                  <th className="py-3.5 px-4 font-bold">Rewards</th>
                  <th className="py-3.5 px-5 font-bold text-right">Wallet Pass</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0F4F1] text-sm">
                {customers.map((c) => (
                  <tr key={c.id} className="hover:bg-[#FAFBF9]">
                    <td className="py-3.5 px-5">
                      <div className="font-bold text-[#111C16]">{c.name}</div>
                      <div className="text-xs text-[#6B8074]">
                        {[c.phone, c.email].filter(Boolean).join(' · ') || '—'}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 font-bold text-[#143628]">{c.stamps_count}</td>
                    <td className="py-3.5 px-4 font-semibold">{c.points_balance}</td>
                    <td className="py-3.5 px-4">
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#E7F0EA] text-[#143628]">
                        {c.tier_level}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 font-semibold">{c.rewards_redeemed}</td>
                    <td className="py-3.5 px-5 text-right">
                      <div className="inline-flex items-center justify-end gap-3">
                        {c.phone && (
                          <a
                            href={formatWhatsAppUrl(
                              c.phone,
                              `Hi ${c.name}! Your BitePass loyalty card currently has ${c.stamps_count} stamps (${c.points_balance} pts). View your pass: ${getPublicUrl(
                                `/pass/${c.pass_token}`
                              )}`
                            )}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 hover:underline"
                          >
                            <MessageCircle className="w-3.5 h-3.5" /> WhatsApp
                          </a>
                        )}
                        <a
                          href={getPublicUrl(`/pass/${c.pass_token}`)}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-bold text-[#143628] hover:underline"
                        >
                          View Pass <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
