import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  Flame,
  IndianRupee,
  Plus,
  Trash2,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { apiRequest, formatINR, getTzOffsetMinutes } from '../api';

const EXPENSE_CATEGORIES = ['Vendor', 'Kitchen', 'Utilities', 'Rent', 'Salary', 'Other'];

const CATEGORY_COLORS = {
  Vendor: '#143628',
  Kitchen: '#D4962A',
  Utilities: '#2563EB',
  Rent: '#7C3AED',
  Salary: '#0D9488',
  Other: '#64748B',
};

export default function ExpensesPage({ merchant }) {
  const isStaff = merchant?.role === 'staff';
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Vendor');
  const [amount, setAmount] = useState('');
  const [expenseDate, setExpenseDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  const loadFinance = useCallback(async () => {
    if (isStaff) return;
    setError('');
    try {
      const res = await apiRequest(`/api/expenses?tz_offset_minutes=${getTzOffsetMinutes()}`);
      setData(res);
    } catch (err) {
      setError(err.message);
    }
  }, [isStaff]);

  useEffect(() => {
    loadFinance();
  }, [loadFinance]);

  if (isStaff) {
    return (
      <div className="bg-white rounded-3xl border border-[#E2EAE4] p-8 text-center text-sm text-red-600 font-semibold">
        Owner access required for Expenses & Profit.
      </div>
    );
  }

  async function handleAddExpense(e) {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      await apiRequest(`/api/expenses?tz_offset_minutes=${getTzOffsetMinutes()}`, {
        method: 'POST',
        body: JSON.stringify({
          title,
          category,
          amount: Number(amount),
          note: note.trim() || null,
          expense_date: expenseDate,
        }),
      });
      setTitle('');
      setAmount('');
      setNote('');
      await loadFinance();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteExpense(id) {
    setError('');
    try {
      await apiRequest(`/api/expenses/${id}`, { method: 'DELETE' });
      await loadFinance();
    } catch (err) {
      setError(err.message);
    }
  }

  if (!data) {
    return (
      <div className="text-sm text-[#5E7066]">
        {error ? <span className="text-red-600 font-semibold">{error}</span> : 'Loading Profit & Kharcha...'}
      </div>
    );
  }

  const { summary, expense_by_category, top_items, expenses } = data;
  const monthTotalExp = summary.month_expenses || 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-[#111C16] tracking-tight">
          Kharcha & Real Profit
        </h1>
        <p className="text-sm text-[#5E7066] mt-1">
          Aaj ka sale, daily kharcha, aur real net profit ek hi jagah par.
        </p>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-bold">
          {error}
        </div>
      )}

      {/* Top 4 Financial KPIs */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-3xl border border-[#E2EAE4] p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs font-bold text-[#6B8074] uppercase">
            <span>Aaj Ki Sale</span>
            <ArrowUpRight className="w-4 h-4 text-[#143628]" />
          </div>
          <div className="text-2xl font-extrabold text-[#111C16] mt-1.5">
            {formatINR(summary.today_sales)}
          </div>
          <div className="text-[11px] text-[#5E7066] mt-1">
            Cash {formatINR(summary.cash_today)} · UPI {formatINR(summary.upi_today)}
          </div>
        </div>

        <div className="bg-white rounded-3xl border border-[#E2EAE4] p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs font-bold text-[#6B8074] uppercase">
            <span>Aaj Ka Kharcha</span>
            <ArrowDownRight className="w-4 h-4 text-red-600" />
          </div>
          <div className="text-2xl font-extrabold text-red-600 mt-1.5">
            {formatINR(summary.today_expenses)}
          </div>
          <div className="text-[11px] text-[#5E7066] mt-1">Daily dairy, gas & supplies</div>
        </div>

        <div className="bg-[#143628] text-white rounded-3xl p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs font-bold text-[#B8CEC0] uppercase">
            <span>Aaj Ka Net Profit</span>
            <TrendingUp className="w-4 h-4 text-[#F7B955]" />
          </div>
          <div
            className={`text-2xl font-extrabold mt-1.5 ${
              summary.today_profit < 0 ? 'text-red-300' : 'text-white'
            }`}
          >
            {formatINR(summary.today_profit)}
          </div>
          <div className="text-[11px] text-[#D3E3D9] mt-1">Today Sale − Today Kharcha</div>
        </div>

        <div className="bg-white rounded-3xl border border-[#E2EAE4] p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs font-bold text-[#6B8074] uppercase">
            <span>This Month Profit</span>
            <Wallet className="w-4 h-4 text-[#143628]" />
          </div>
          <div
            className={`text-2xl font-extrabold mt-1.5 ${
              summary.month_profit < 0 ? 'text-red-600' : 'text-[#143628]'
            }`}
          >
            {formatINR(summary.month_profit)}
          </div>
          <div className="text-[11px] text-[#5E7066] mt-1">
            Sale {formatINR(summary.month_sales)} · Exp {formatINR(summary.month_expenses)}
          </div>
        </div>
      </div>

      {/* Add Kharcha Form */}
      <div className="bg-white rounded-3xl border border-[#E2EAE4] p-6 shadow-sm space-y-4">
        <div className="flex items-center gap-2">
          <IndianRupee className="w-4 h-4 text-[#143628]" />
          <h2 className="text-base font-extrabold text-[#111C16]">Add Daily Kharcha (Expense)</h2>
        </div>

        <form onSubmit={handleAddExpense} className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
          <div className="lg:col-span-2">
            <label className="block text-xs font-bold text-[#3C5246] mb-1">Kharcha Title</label>
            <input
              type="text"
              required
              placeholder="e.g. Milk & Paneer, Gas Cylinder, Shop Rent"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-xl border border-[#DCE6DF] bg-[#F7FAF7] px-3.5 py-2 text-sm focus:bg-white focus:border-[#143628] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-[#3C5246] mb-1">Category</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full rounded-xl border border-[#DCE6DF] bg-[#F7FAF7] px-3.5 py-2 text-sm focus:bg-white focus:border-[#143628] focus:outline-none"
            >
              {EXPENSE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-[#3C5246] mb-1">Amount (₹)</label>
            <input
              type="number"
              required
              min="1"
              step="1"
              placeholder="500"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full rounded-xl border border-[#DCE6DF] bg-[#F7FAF7] px-3.5 py-2 text-sm focus:bg-white focus:border-[#143628] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-[#3C5246] mb-1">Date</label>
            <input
              type="date"
              required
              value={expenseDate}
              onChange={(e) => setExpenseDate(e.target.value)}
              className="w-full rounded-xl border border-[#DCE6DF] bg-[#F7FAF7] px-3 py-2 text-sm focus:bg-white focus:border-[#143628] focus:outline-none"
            />
          </div>
          <div className="sm:col-span-2 lg:col-span-4">
            <input
              type="text"
              placeholder="Optional note (e.g. Sharma Dairy bill)"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="w-full rounded-xl border border-[#DCE6DF] bg-[#F7FAF7] px-3.5 py-2 text-xs focus:bg-white focus:border-[#143628] focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl bg-[#143628] hover:bg-[#1B4735] text-white text-sm font-bold cursor-pointer disabled:opacity-60"
          >
            <Plus className="w-4 h-4" />
            <span>{saving ? 'Saving...' : 'Add Kharcha'}</span>
          </button>
        </form>
      </div>

      {/* Category Breakdown + Top Items */}
      <div className="grid lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-3xl border border-[#E2EAE4] p-6 shadow-sm space-y-4">
          <h2 className="text-base font-extrabold text-[#111C16]">Kharcha Kahan Gaya (This Month)</h2>
          {expense_by_category.length === 0 ? (
            <div className="text-xs text-[#6B8074]">No expenses logged this month yet.</div>
          ) : (
            <div className="space-y-3">
              {expense_by_category.map((row) => {
                const pct = monthTotalExp > 0 ? Math.round((row.amount / monthTotalExp) * 100) : 0;
                const barColor = CATEGORY_COLORS[row.category] || '#143628';
                return (
                  <div key={row.category} className="space-y-1">
                    <div className="flex justify-between text-xs font-bold">
                      <span className="text-[#111C16]">{row.category}</span>
                      <span className="text-[#5E7066]">
                        {formatINR(row.amount)} ({pct}%)
                      </span>
                    </div>
                    <div className="h-2.5 rounded-full bg-[#EEF3EF] overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${pct}%`, backgroundColor: barColor }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="bg-white rounded-3xl border border-[#E2EAE4] p-6 shadow-sm space-y-4">
          <div className="flex items-center gap-2">
            <Flame className="w-4 h-4 text-[#D4962A]" />
            <h2 className="text-base font-extrabold text-[#111C16]">Top Selling Items (This Month)</h2>
          </div>
          {top_items.length === 0 ? (
            <div className="text-xs text-[#6B8074]">Create bills in Quick Billing to see bestsellers.</div>
          ) : (
            <div className="divide-y divide-[#F0F4F1]">
              {top_items.map((item) => (
                <div key={item.name} className="py-2.5 flex items-center justify-between text-sm">
                  <div>
                    <div className="font-bold text-[#111C16]">{item.name}</div>
                    <div className="text-xs text-[#6B8074]">{item.qty} sold</div>
                  </div>
                  <div className="font-extrabold text-[#143628]">{formatINR(item.revenue)}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Expenses Ledger */}
      <div className="bg-white rounded-3xl border border-[#E2EAE4] shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-[#EEF3EF] font-extrabold text-sm text-[#111C16]">
          Recent Expenses ({expenses.length})
        </div>
        {expenses.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#6B8074]">No expenses added yet.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[#EEF3EF] text-[11px] uppercase text-[#6B8074] bg-[#FAFBF9]">
                  <th className="py-3 px-5">Title</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Amount</th>
                  <th className="py-3 px-5 text-right">Delete</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0F4F1]">
                {expenses.map((exp) => (
                  <tr key={exp.id} className="hover:bg-[#FAFBF9]">
                    <td className="py-3 px-5">
                      <div className="font-bold text-[#111C16]">{exp.title}</div>
                      {exp.note && <div className="text-xs text-[#6B8074]">{exp.note}</div>}
                    </td>
                    <td className="py-3 px-4">
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#EEF3EF] text-[#143628]">
                        {exp.category}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-xs text-[#5E7066]">
                      {new Date(exp.expense_date).toLocaleDateString()}
                    </td>
                    <td className="py-3 px-4 font-extrabold text-red-600">
                      -{formatINR(exp.amount)}
                    </td>
                    <td className="py-3 px-5 text-right">
                      <button
                        type="button"
                        onClick={() => handleDeleteExpense(exp.id)}
                        className="p-1.5 rounded-lg text-[#6B8074] hover:bg-red-50 hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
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
