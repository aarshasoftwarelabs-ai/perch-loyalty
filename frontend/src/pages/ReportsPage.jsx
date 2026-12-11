import React, { useEffect, useState } from 'react';
import { apiRequest } from '../api';

export default function ReportsPage() {
  const [report, setReport] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    let active = true;
    apiRequest('/api/reports')
      .then((res) => {
        if (active) {
          setErrorMsg('');
          setReport(res);
        }
      })
      .catch((err) => {
        if (active) setErrorMsg(err.message);
      });
    return () => {
      active = false;
    };
  }, [reloadTick]);

  if (errorMsg && !report) {
    return (
      <div className="bg-white rounded-3xl border border-[#E2EAE4] p-8 text-center space-y-3">
        <div className="text-sm font-bold text-red-600">{errorMsg}</div>
        <button
          type="button"
          onClick={() => {
            setErrorMsg('');
            setReloadTick((t) => t + 1);
          }}
          className="px-4 py-2 rounded-xl bg-[#143628] text-white text-xs font-bold cursor-pointer"
        >
          Retry
        </button>
      </div>
    );
  }

  if (!report) {
    return <div className="text-sm text-[#5E7066]">Loading reports...</div>;
  }

  const maxVisits = Math.max(1, ...report.visits_per_week.map((w) => w.visits));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-[#111C16]">
          Reports · {report.period_label}
        </h1>
        <p className="text-sm text-[#5E7066] mt-1">
          Kitne naye customer jude, kitne stamp lage, kitne reward diye — sab saamne.
        </p>
      </div>

      {/* 3 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        {[
          { label: 'NEW CUSTOMERS', data: report.kpis.new_customers },
          { label: 'STAMPS GIVEN', data: report.kpis.stamps_given },
          { label: 'REWARDS', data: report.kpis.rewards },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="bg-white rounded-3xl border border-[#E2EAE4] p-6 shadow-sm"
          >
            <div className="text-xs font-extrabold uppercase tracking-wider text-[#6B8074]">
              {kpi.label}
            </div>
            <div className="text-4xl font-extrabold text-[#111C16] mt-2">
              {kpi.data.value.toLocaleString()}
            </div>
            <div
              className={`text-xs font-bold mt-2 ${
                kpi.data.change_pct >= 0 ? 'text-[#143628]' : 'text-red-600'
              }`}
            >
              {kpi.data.change_pct >= 0 ? `+${kpi.data.change_pct}%` : `${kpi.data.change_pct}%`} vs
              last 30d
            </div>
          </div>
        ))}
      </div>

      {/* Visits Per Week Bar Chart (W1 - W12) */}
      <div className="bg-white rounded-3xl border border-[#E2EAE4] p-6 md:p-8 shadow-sm">
        <div className="text-xs font-extrabold uppercase tracking-wider text-[#6B8074] mb-6">
          VISITS PER WEEK
        </div>

        <div className="h-60 flex items-end justify-between gap-2 sm:gap-3 pt-4">
          {report.visits_per_week.map((w) => {
            const heightPct = Math.max(8, Math.round((w.visits / maxVisits) * 100));
            return (
              <div key={w.label} className="flex-1 flex flex-col items-center gap-2 h-full justify-end group">
                <span className="text-[11px] font-bold text-[#5E7066] opacity-0 group-hover:opacity-100 transition">
                  {w.visits}
                </span>
                <div
                  className={`w-full rounded-t-xl transition-all duration-300 ${
                    w.is_current ? 'bg-[#F7B955]' : 'bg-[#143628]'
                  }`}
                  style={{ height: `${heightPct}%` }}
                  title={`${w.label}: ${w.visits} visits`}
                />
                <span className="text-[11px] font-bold text-[#6B8074]">{w.label}</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
