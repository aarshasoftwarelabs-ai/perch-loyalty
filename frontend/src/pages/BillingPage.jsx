import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Banknote,
  CheckCircle2,
  CreditCard,
  Minus,
  Plus,
  Printer,
  Receipt,
  Search,
  ShoppingBag,
  Smartphone,
  Sparkles,
  Trash2,
  UserCheck,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { apiRequest, formatINR, getTzOffsetMinutes } from '../api';

const PAYMENT_MODES = [
  { id: 'cash', label: 'Cash', icon: Banknote },
  { id: 'upi', label: 'UPI', icon: Smartphone },
  { id: 'card', label: 'Card', icon: CreditCard },
];

const MENU_CATEGORIES = ['Beverages', 'Snacks', 'Meals', 'Desserts', 'Bakery', 'Other'];

export default function BillingPage({ merchant }) {
  const isOwner = merchant?.role !== 'staff';
  const [tab, setTab] = useState('pos');
  const [menuItems, setMenuItems] = useState([]);
  const [cart, setCart] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [tableLabel, setTableLabel] = useState('');
  const [discount, setDiscount] = useState('');
  const [paymentMode, setPaymentMode] = useState('cash');
  const [customerLookup, setCustomerLookup] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [awardLoyalty, setAwardLoyalty] = useState(true);
  const [billSaving, setBillSaving] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', text: '' });
  const [receiptModal, setReceiptModal] = useState(null);

  const [closingDate, setClosingDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [closingData, setClosingData] = useState(null);

  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState('Beverages');
  const [newPrice, setNewPrice] = useState('');
  const [menuBusy, setMenuBusy] = useState(false);

  const loadMenu = useCallback(async () => {
    try {
      const rows = await apiRequest('/api/menu');
      setMenuItems(rows);
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    }
  }, []);

  const loadClosing = useCallback(async (dateStr = closingDate) => {
    try {
      const tz = getTzOffsetMinutes();
      const res = await apiRequest(
        `/api/billing/day-closing?date=${encodeURIComponent(dateStr)}&tz_offset_minutes=${tz}`,
      );
      setClosingData(res);
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    }
  }, [closingDate]);

  useEffect(() => {
    loadMenu();
  }, [loadMenu]);

  useEffect(() => {
    if (tab === 'closing') {
      loadClosing(closingDate);
    }
  }, [tab, closingDate, loadClosing]);

  const categories = useMemo(() => {
    const unique = Array.from(new Set(menuItems.map((m) => m.category)));
    return ['All', ...unique];
  }, [menuItems]);

  const filteredMenu = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return menuItems.filter((item) => {
      if (!item.is_available && tab === 'pos') return false;
      if (selectedCategory !== 'All' && item.category !== selectedCategory) return false;
      if (q && !item.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [menuItems, selectedCategory, searchQuery, tab]);

  const subtotal = useMemo(
    () => cart.reduce((sum, line) => sum + line.price * line.qty, 0),
    [cart],
  );
  const discountVal = Math.max(0, Number(discount || 0));
  const grandTotal = Math.max(0, subtotal - discountVal);

  function addToCart(item) {
    setCart((prev) => {
      const existing = prev.find((p) => p.id === item.id);
      if (existing) {
        return prev.map((p) => (p.id === item.id ? { ...p, qty: p.qty + 1 } : p));
      }
      return [...prev, { id: item.id, name: item.name, price: item.price, qty: 1 }];
    });
  }

  function updateCartQty(itemId, delta) {
    setCart((prev) =>
      prev
        .map((p) => (p.id === itemId ? { ...p, qty: p.qty + delta } : p))
        .filter((p) => p.qty > 0),
    );
  }

  async function handleCompleteBill(e) {
    e.preventDefault();
    if (cart.length === 0) return;
    setFeedback({ type: '', text: '' });
    if (discountVal > subtotal) {
      setFeedback({ type: 'error', text: 'Discount cannot exceed bill subtotal.' });
      return;
    }

    setBillSaving(true);
    try {
      const res = await apiRequest('/api/bills', {
        method: 'POST',
        body: JSON.stringify({
          items: cart.map((c) => ({ menu_item_id: c.id, qty: c.qty })),
          payment_mode: paymentMode,
          discount: discountVal,
          table_label: tableLabel.trim() || 'Counter',
          customer_lookup: customerLookup.trim() || null,
          customer_name: customerName.trim() || null,
          award_loyalty: awardLoyalty,
        }),
      });
      setCart([]);
      setDiscount('');
      setTableLabel('');
      setCustomerLookup('');
      setCustomerName('');
      setReceiptModal(res.bill);
      const msg = res.loyalty_note
        ? `Bill ${res.bill.bill_number} saved · ${res.loyalty_note}`
        : `Bill ${res.bill.bill_number} paid (${res.bill.payment_mode.toUpperCase()})`;
      setFeedback({ type: 'success', text: msg });
      if (tab === 'closing') loadClosing(closingDate);
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setBillSaving(false);
    }
  }

  async function handleAddMenuItem(e) {
    e.preventDefault();
    setMenuBusy(true);
    setFeedback({ type: '', text: '' });
    try {
      await apiRequest('/api/menu', {
        method: 'POST',
        body: JSON.stringify({
          name: newName,
          category: newCategory,
          price: Number(newPrice),
          is_available: true,
        }),
      });
      setNewName('');
      setNewPrice('');
      await loadMenu();
      setFeedback({ type: 'success', text: 'Menu item added.' });
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setMenuBusy(false);
    }
  }

  async function handleSeedSampleMenu() {
    setMenuBusy(true);
    setFeedback({ type: '', text: '' });
    try {
      const res = await apiRequest('/api/menu/seed-sample', { method: 'POST' });
      await loadMenu();
      setFeedback({
        type: 'success',
        text: res.added > 0 ? `Added ${res.added} sample café items.` : 'Sample items already loaded.',
      });
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setMenuBusy(false);
    }
  }

  async function handleToggleAvailability(item) {
    try {
      await apiRequest(`/api/menu/${item.id}`, {
        method: 'PUT',
        body: JSON.stringify({ is_available: !item.is_available }),
      });
      await loadMenu();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    }
  }

  async function handleDeleteMenuItem(itemId) {
    try {
      await apiRequest(`/api/menu/${itemId}`, { method: 'DELETE' });
      setMenuItems((prev) => prev.filter((m) => m.id !== itemId));
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    }
  }

  const cartQtyMap = useMemo(() => {
    const map = {};
    for (const item of cart) map[item.id] = item.qty;
    return map;
  }, [cart]);

  return (
    <div className="space-y-6">
      {/* Header + Sub-tabs */}
      <div className="flex flex-wrap items-center justify-between gap-4 print:hidden">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#111C16] tracking-tight">
            Quick Billing & Day Closing
          </h1>
          <p className="text-sm text-[#5E7066] mt-1">
            Tap items, accept Cash / UPI / Card, and reward customers with 1 click.
          </p>
        </div>

        <div className="inline-flex rounded-2xl bg-white border border-[#DCE6DF] p-1 shadow-xs">
          <button
            type="button"
            onClick={() => setTab('pos')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
              tab === 'pos' ? 'bg-[#143628] text-white' : 'text-[#4B6155] hover:bg-[#EFF4F0]'
            }`}
          >
            Quick Bill
          </button>
          <button
            type="button"
            onClick={() => setTab('closing')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
              tab === 'closing' ? 'bg-[#143628] text-white' : 'text-[#4B6155] hover:bg-[#EFF4F0]'
            }`}
          >
            Day Closing & Bills
          </button>
          {isOwner && (
            <button
              type="button"
              onClick={() => setTab('menu')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                tab === 'menu' ? 'bg-[#143628] text-white' : 'text-[#4B6155] hover:bg-[#EFF4F0]'
              }`}
            >
              Manage Menu ({menuItems.length})
            </button>
          )}
        </div>
      </div>

      {feedback.text && (
        <div
          className={`rounded-2xl px-4 py-3 text-xs font-bold flex items-center justify-between gap-2 print:hidden ${
            feedback.type === 'error'
              ? 'bg-red-50 border border-red-200 text-red-700'
              : 'bg-[#E7F0EA] border border-[#C6DBD0] text-[#143628]'
          }`}
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{feedback.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback({ type: '', text: '' })}
            className="p-0.5 hover:opacity-70 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* TAB 1: QUICK BILLING POS */}
      {tab === 'pos' && (
        <div className="grid lg:grid-cols-12 gap-6 items-start print:hidden">
          {/* Left: Menu Picker */}
          <div className="lg:col-span-7 bg-white rounded-3xl border border-[#E2EAE4] p-5 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center gap-3">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-4 h-4 text-[#6B8074] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search coffee, chai, sandwich..."
                  className="w-full rounded-xl border border-[#DCE6DF] bg-[#F7FAF7] pl-10 pr-4 py-2 text-sm focus:bg-white focus:border-[#143628] focus:outline-none"
                />
              </div>
              {isOwner && menuItems.length === 0 && (
                <button
                  type="button"
                  onClick={handleSeedSampleMenu}
                  disabled={menuBusy}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#FEF3C7] hover:bg-[#FDE68A] text-[#92400E] text-xs font-bold cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Load Sample Menu
                </button>
              )}
            </div>

            <div className="flex gap-1.5 overflow-x-auto pb-1">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition cursor-pointer ${
                    selectedCategory === cat
                      ? 'bg-[#143628] text-white'
                      : 'bg-[#F2F6F3] text-[#4B6155] hover:bg-[#E2EAE4]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            {filteredMenu.length === 0 ? (
              <div className="py-14 text-center text-sm text-[#6B8074] space-y-2">
                <UtensilsCrossed className="w-8 h-8 mx-auto opacity-50" />
                <p>No menu items found.</p>
                {isOwner && (
                  <button
                    type="button"
                    onClick={() => setTab('menu')}
                    className="text-xs font-bold text-[#143628] hover:underline cursor-pointer"
                  >
                    + Add items in Manage Menu
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {filteredMenu.map((item) => {
                  const inCartQty = cartQtyMap[item.id] || 0;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => addToCart(item)}
                      className={`relative text-left p-3.5 rounded-2xl border transition cursor-pointer ${
                        inCartQty > 0
                          ? 'bg-[#E7F0EA]/70 border-[#143628]'
                          : 'bg-[#FAFBF9] hover:bg-[#F1F6F2] border-[#E2EAE4]'
                      }`}
                    >
                      {inCartQty > 0 && (
                        <span className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-[#143628] text-white text-xs font-extrabold flex items-center justify-center shadow-sm">
                          {inCartQty}
                        </span>
                      )}
                      <div className="text-[11px] font-bold uppercase tracking-wider text-[#6B8074]">
                        {item.category}
                      </div>
                      <div className="text-sm font-extrabold text-[#111C16] mt-0.5 line-clamp-2">
                        {item.name}
                      </div>
                      <div className="text-sm font-extrabold text-[#143628] mt-2">
                        {formatINR(item.price)}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right: Current Bill Cart */}
          <form
            onSubmit={handleCompleteBill}
            className="lg:col-span-5 bg-white rounded-3xl border border-[#E2EAE4] p-5 shadow-sm space-y-4"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShoppingBag className="w-4 h-4 text-[#143628]" />
                <h2 className="text-base font-extrabold text-[#111C16]">Current Bill</h2>
              </div>
              <input
                type="text"
                value={tableLabel}
                onChange={(e) => setTableLabel(e.target.value)}
                placeholder="Counter / Table #"
                className="w-36 rounded-xl border border-[#DCE6DF] bg-[#F7FAF7] px-3 py-1.5 text-xs font-semibold focus:bg-white focus:border-[#143628] focus:outline-none"
              />
            </div>

            {cart.length === 0 ? (
              <div className="py-10 text-center text-xs text-[#6B8074] border border-dashed border-[#DCE6DF] rounded-2xl">
                Tap items on the left to build a bill.
              </div>
            ) : (
              <div className="divide-y divide-[#F0F4F1] max-h-60 overflow-y-auto pr-1">
                {cart.map((line) => (
                  <div key={line.id} className="py-2.5 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-[#111C16] truncate">{line.name}</div>
                      <div className="text-xs text-[#6B8074]">
                        {formatINR(line.price)} × {line.qty}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <div className="inline-flex items-center rounded-xl border border-[#DCE6DF] bg-[#F7FAF7]">
                        <button
                          type="button"
                          onClick={() => updateCartQty(line.id, -1)}
                          className="p-1.5 hover:text-[#143628] cursor-pointer"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="px-2 text-xs font-extrabold">{line.qty}</span>
                        <button
                          type="button"
                          onClick={() => updateCartQty(line.id, 1)}
                          className="p-1.5 hover:text-[#143628] cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="w-16 text-right text-sm font-extrabold text-[#111C16]">
                        {formatINR(line.price * line.qty)}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Loyalty Customer Auto-Stamp */}
            <div className="rounded-2xl bg-[#F7FAF7] border border-[#E2EAE4] p-3.5 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#143628]">
                  <UserCheck className="w-3.5 h-3.5" />
                  Customer Loyalty (Optional)
                </span>
                <label className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#3C5246] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={awardLoyalty}
                    onChange={(e) => setAwardLoyalty(e.target.checked)}
                    className="accent-[#143628]"
                  />
                  Auto +1 Stamp
                </label>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={customerLookup}
                  onChange={(e) => setCustomerLookup(e.target.value)}
                  placeholder="Mobile # / Pass ID"
                  className="rounded-xl border border-[#DCE6DF] bg-white px-3 py-1.5 text-xs focus:border-[#143628] focus:outline-none"
                />
                <input
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Guest name (if new)"
                  className="rounded-xl border border-[#DCE6DF] bg-white px-3 py-1.5 text-xs focus:border-[#143628] focus:outline-none"
                />
              </div>
            </div>

            {/* Discount + Totals */}
            <div className="space-y-2 pt-1 border-t border-[#EEF3EF] text-sm">
              <div className="flex items-center justify-between text-[#5E7066]">
                <span>Subtotal</span>
                <span className="font-bold text-[#111C16]">{formatINR(subtotal)}</span>
              </div>
              <div className="flex items-center justify-between text-[#5E7066]">
                <span>Discount (₹)</span>
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={discount}
                  onChange={(e) => setDiscount(e.target.value)}
                  placeholder="0"
                  className="w-24 text-right rounded-lg border border-[#DCE6DF] bg-[#F7FAF7] px-2.5 py-1 text-xs font-bold focus:bg-white focus:border-[#143628] focus:outline-none"
                />
              </div>
              <div className="flex items-center justify-between text-base font-extrabold text-[#111C16] pt-1">
                <span>Payable Total</span>
                <span className="text-xl text-[#143628]">{formatINR(grandTotal)}</span>
              </div>
            </div>

            {/* Payment Mode */}
            <div className="grid grid-cols-3 gap-2">
              {PAYMENT_MODES.map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setPaymentMode(id)}
                  className={`py-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                    paymentMode === id
                      ? 'bg-[#143628] border-[#143628] text-white shadow-xs'
                      : 'bg-[#FAFBF9] border-[#DCE6DF] text-[#3C5246] hover:bg-[#EFF4F0]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{label}</span>
                </button>
              ))}
            </div>

            <button
              type="submit"
              disabled={cart.length === 0 || billSaving}
              className="w-full py-3 rounded-2xl bg-[#143628] hover:bg-[#1B4735] text-white text-sm font-extrabold flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-50"
            >
              <Receipt className="w-4 h-4" />
              <span>{billSaving ? 'Saving Bill...' : `Complete Bill · ${formatINR(grandTotal)}`}</span>
            </button>
          </form>
        </div>
      )}

      {/* TAB 2: DAY CLOSING & RECENT BILLS */}
      {tab === 'closing' && (
        <div className="space-y-6 print:hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white rounded-3xl border border-[#E2EAE4] p-5 shadow-sm">
            <div>
              <h2 className="text-base font-extrabold text-[#111C16]">Daily Payment Closing</h2>
              <p className="text-xs text-[#6B8074]">
                Cash, UPI & Card tally for counter reconciliation.
              </p>
            </div>
            <input
              type="date"
              value={closingDate}
              onChange={(e) => setClosingDate(e.target.value)}
              className="rounded-xl border border-[#DCE6DF] bg-[#F7FAF7] px-3.5 py-2 text-xs font-bold focus:bg-white focus:border-[#143628] focus:outline-none"
            />
          </div>

          {!closingData ? (
            <div className="text-sm text-[#5E7066]">Loading day closing summary...</div>
          ) : (
            <>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-[#143628] text-white rounded-3xl p-5 shadow-sm">
                  <div className="text-xs font-bold text-[#B8CEC0] uppercase">Total Sale</div>
                  <div className="text-2xl font-extrabold mt-1">
                    {formatINR(closingData.total_sales)}
                  </div>
                  <div className="text-xs text-[#D3E3D9] mt-1">
                    {closingData.bills_count} bills · Avg {formatINR(closingData.average_bill)}
                  </div>
                </div>
                {[
                  { label: 'Cash Collected', val: closingData.cash_total, color: '#D4962A' },
                  { label: 'UPI / QR', val: closingData.upi_total, color: '#143628' },
                  { label: 'Card', val: closingData.card_total, color: '#3B82F6' },
                ].map((box) => {
                  const pct =
                    closingData.total_sales > 0
                      ? Math.round((box.val / closingData.total_sales) * 100)
                      : 0;
                  return (
                    <div
                      key={box.label}
                      className="bg-white rounded-3xl border border-[#E2EAE4] p-5 shadow-sm space-y-2"
                    >
                      <div className="text-xs font-bold text-[#6B8074] uppercase">{box.label}</div>
                      <div className="text-2xl font-extrabold text-[#111C16]">
                        {formatINR(box.val)}
                      </div>
                      <div className="h-2 rounded-full bg-[#EEF3EF] overflow-hidden">
                        <div
                          className="h-full rounded-full"
                          style={{ width: `${pct}%`, backgroundColor: box.color }}
                        />
                      </div>
                      <div className="text-[11px] font-bold text-[#5E7066]">{pct}% of day</div>
                    </div>
                  );
                })}
              </div>

              {closingData.top_items.length > 0 && (
                <div className="bg-white rounded-3xl border border-[#E2EAE4] p-5 shadow-sm">
                  <h3 className="text-sm font-extrabold text-[#111C16] mb-3">
                    Top Selling Items ({closingData.date})
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {closingData.top_items.map((item) => (
                      <div
                        key={item.name}
                        className="px-3.5 py-2 rounded-2xl bg-[#FAFBF9] border border-[#E2EAE4] text-xs font-bold text-[#111C16]"
                      >
                        {item.name} · <span className="text-[#143628]">{item.qty} sold</span> (
                        {formatINR(item.revenue)})
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="bg-white rounded-3xl border border-[#E2EAE4] shadow-sm overflow-hidden">
                <div className="px-5 py-4 border-b border-[#EEF3EF] font-extrabold text-sm text-[#111C16]">
                  Bills ({closingData.bills.length})
                </div>
                {closingData.bills.length === 0 ? (
                  <div className="p-8 text-center text-sm text-[#6B8074]">
                    No bills recorded on {closingData.date}.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-sm">
                      <thead>
                        <tr className="border-b border-[#EEF3EF] text-[11px] uppercase text-[#6B8074] bg-[#FAFBF9]">
                          <th className="py-3 px-5">Bill #</th>
                          <th className="py-3 px-4">Items</th>
                          <th className="py-3 px-4">Customer / Table</th>
                          <th className="py-3 px-4">Mode</th>
                          <th className="py-3 px-4">Total</th>
                          <th className="py-3 px-5 text-right">Receipt</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F0F4F1]">
                        {closingData.bills.map((b) => (
                          <tr key={b.id} className="hover:bg-[#FAFBF9]">
                            <td className="py-3 px-5 font-extrabold text-[#143628]">
                              {b.bill_number}
                              <div className="text-[11px] font-normal text-[#6B8074]">
                                {new Date(b.created_at).toLocaleTimeString([], {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </div>
                            </td>
                            <td className="py-3 px-4 text-xs text-[#3C5246]">
                              {b.items.map((i) => `${i.name} ×${i.qty}`).join(', ')}
                            </td>
                            <td className="py-3 px-4 text-xs">
                              <div className="font-bold text-[#111C16]">
                                {b.customer_name || b.table_label || 'Counter'}
                              </div>
                              {b.loyalty_awarded && (
                                <span className="inline-block mt-0.5 px-2 py-0.5 rounded-full bg-[#E7F0EA] text-[#143628] text-[10px] font-bold">
                                  +1 Stamp
                                </span>
                              )}
                            </td>
                            <td className="py-3 px-4">
                              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase bg-[#EEF3EF] text-[#143628]">
                                {b.payment_mode}
                              </span>
                            </td>
                            <td className="py-3 px-4 font-extrabold text-[#111C16]">
                              {formatINR(b.total_amount)}
                            </td>
                            <td className="py-3 px-5 text-right">
                              <button
                                type="button"
                                onClick={() => setReceiptModal(b)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#F1F5F2] hover:bg-[#DCE7DF] text-xs font-bold text-[#111C16] cursor-pointer"
                              >
                                <Printer className="w-3.5 h-3.5" />
                                View
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      )}

      {/* TAB 3: MANAGE MENU (OWNER ONLY) */}
      {tab === 'menu' && isOwner && (
        <div className="space-y-6 print:hidden">
          <div className="bg-white rounded-3xl border border-[#E2EAE4] p-6 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-extrabold text-[#111C16]">Add Café Menu Item</h2>
              <button
                type="button"
                onClick={handleSeedSampleMenu}
                disabled={menuBusy}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FEF3C7] hover:bg-[#FDE68A] text-[#92400E] text-xs font-bold cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Load Sample Café Items
              </button>
            </div>
            <form onSubmit={handleAddMenuItem} className="grid sm:grid-cols-4 gap-3 items-end">
              <div>
                <label className="block text-xs font-bold text-[#3C5246] mb-1">Item Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Cold Coffee"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="w-full rounded-xl border border-[#DCE6DF] bg-[#F7FAF7] px-3.5 py-2 text-sm focus:bg-white focus:border-[#143628] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#3C5246] mb-1">Category</label>
                <select
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value)}
                  className="w-full rounded-xl border border-[#DCE6DF] bg-[#F7FAF7] px-3.5 py-2 text-sm focus:bg-white focus:border-[#143628] focus:outline-none"
                >
                  {MENU_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-[#3C5246] mb-1">Price (₹)</label>
                <input
                  type="number"
                  required
                  min="1"
                  step="1"
                  placeholder="140"
                  value={newPrice}
                  onChange={(e) => setNewPrice(e.target.value)}
                  className="w-full rounded-xl border border-[#DCE6DF] bg-[#F7FAF7] px-3.5 py-2 text-sm focus:bg-white focus:border-[#143628] focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={menuBusy}
                className="py-2.5 px-4 rounded-xl bg-[#143628] hover:bg-[#1B4735] text-white text-sm font-bold cursor-pointer disabled:opacity-60"
              >
                + Add Item
              </button>
            </form>
          </div>

          <div className="bg-white rounded-3xl border border-[#E2EAE4] shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-[#EEF3EF] text-[11px] uppercase text-[#6B8074] bg-[#FAFBF9]">
                    <th className="py-3 px-5">Item</th>
                    <th className="py-3 px-4">Category</th>
                    <th className="py-3 px-4">Price</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0F4F1]">
                  {menuItems.map((item) => (
                    <tr key={item.id} className="hover:bg-[#FAFBF9]">
                      <td className="py-3 px-5 font-bold text-[#111C16]">{item.name}</td>
                      <td className="py-3 px-4 text-xs text-[#5E7066]">{item.category}</td>
                      <td className="py-3 px-4 font-extrabold text-[#143628]">
                        {formatINR(item.price)}
                      </td>
                      <td className="py-3 px-4">
                        <button
                          type="button"
                          onClick={() => handleToggleAvailability(item)}
                          className={`px-2.5 py-0.5 rounded-full text-xs font-bold cursor-pointer ${
                            item.is_available
                              ? 'bg-[#E7F0EA] text-[#143628]'
                              : 'bg-red-50 text-red-700'
                          }`}
                        >
                          {item.is_available ? 'In Stock' : 'Hidden'}
                        </button>
                      </td>
                      <td className="py-3 px-5 text-right">
                        <button
                          type="button"
                          onClick={() => handleDeleteMenuItem(item.id)}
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
          </div>
        </div>
      )}

      {/* Printable Receipt Modal */}
      {receiptModal && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4 print:static print:bg-transparent print:p-0">
          <div className="w-full max-w-sm bg-white rounded-3xl border border-[#E2EAE4] shadow-xl p-6 space-y-4 print:shadow-none print:border-0">
            <div className="flex items-center justify-between print:hidden">
              <span className="text-xs font-extrabold uppercase text-[#143628]">Bill Receipt</span>
              <button
                type="button"
                onClick={() => setReceiptModal(null)}
                className="p-1 rounded-lg text-[#6B8074] hover:bg-[#F1F5F2] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="text-center border-b border-dashed border-[#DCE6DF] pb-3">
              <div className="text-lg font-extrabold text-[#111C16]">
                {merchant?.business_name || 'BitePass Café'}
              </div>
              <div className="text-xs text-[#6B8074]">
                {receiptModal.bill_number} · {receiptModal.table_label || 'Counter'} ·{' '}
                {new Date(receiptModal.created_at).toLocaleString()}
              </div>
              {receiptModal.customer_name && (
                <div className="text-xs font-bold text-[#143628] mt-1">
                  Customer: {receiptModal.customer_name}
                  {receiptModal.loyalty_awarded ? ' (+1 Stamp)' : ''}
                </div>
              )}
            </div>

            <div className="space-y-1.5 text-xs border-b border-dashed border-[#DCE6DF] pb-3">
              {receiptModal.items.map((line, idx) => (
                <div key={idx} className="flex justify-between">
                  <span>
                    {line.name} × {line.qty}
                  </span>
                  <span className="font-bold">{formatINR(line.line_total)}</span>
                </div>
              ))}
            </div>

            <div className="space-y-1 text-xs">
              <div className="flex justify-between text-[#5E7066]">
                <span>Subtotal</span>
                <span>{formatINR(receiptModal.subtotal)}</span>
              </div>
              {receiptModal.discount > 0 && (
                <div className="flex justify-between text-[#5E7066]">
                  <span>Discount</span>
                  <span>-{formatINR(receiptModal.discount)}</span>
                </div>
              )}
              <div className="flex justify-between text-base font-extrabold text-[#111C16] pt-1">
                <span>Total ({receiptModal.payment_mode.toUpperCase()})</span>
                <span className="text-[#143628]">{formatINR(receiptModal.total_amount)}</span>
              </div>
            </div>

            <div className="flex gap-2 pt-2 print:hidden">
              <button
                type="button"
                onClick={() => window.print()}
                className="flex-1 py-2.5 rounded-xl bg-[#143628] hover:bg-[#1B4735] text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                Print Receipt
              </button>
              <button
                type="button"
                onClick={() => setReceiptModal(null)}
                className="px-4 py-2.5 rounded-xl bg-[#F1F5F2] hover:bg-[#E2EAE4] text-xs font-bold text-[#111C16] cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
