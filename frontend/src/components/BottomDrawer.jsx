import React, { memo, useState } from 'react';
import {
  BarChart3,
  CheckCircle2,
  ClipboardList,
  Eye,
  Package,
  ShieldCheck,
  Siren,
  XCircle,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

const STATUS_PILL = {
  PENDING_APPROVAL: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
  LOADING: 'bg-sky-500/20 text-sky-300 border-sky-500/40',
  IN_TRANSIT: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
  REROUTED: 'bg-orange-500/20 text-orange-300 border-orange-500/40',
  DELIVERED: 'bg-slate-700/50 text-slate-300 border-slate-600',
  OVERRIDDEN: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
};

function BottomDrawer({
  orders,
  hubs,
  camps,
  analyticsHistory,
  onApproveOrder,
  onOpenAudit,
}) {
  const [tab, setTab] = useState('orders');

  return (
    <section
      aria-label="Operations and Telemetry Drawer"
      className="flex h-full flex-col overflow-hidden rounded-xl border border-slate-800 bg-[#0F1623]"
    >
      <h2 className="sr-only">Operations and Telemetry</h2>
      {/* Tabs Header */}
      <div className="flex items-center justify-between border-b border-slate-800 px-3 py-1.5">
        <div role="tablist" aria-label="Operations Drawer Views" className="flex items-center gap-1.5">
          <button
            id="tab-orders"
            role="tab"
            aria-selected={tab === 'orders'}
            aria-controls="panel-orders"
            onClick={() => setTab('orders')}
            className={`flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold transition cursor-pointer ${
              tab === 'orders'
                ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <ClipboardList className="h-3.5 w-3.5" aria-hidden="true" />
            Active Dispatches ({orders?.length || 0})
          </button>
          <button
            id="tab-analytics"
            role="tab"
            aria-selected={tab === 'analytics'}
            aria-controls="panel-analytics"
            onClick={() => setTab('analytics')}
            className={`flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold transition cursor-pointer ${
              tab === 'analytics'
                ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" />
            Live Analytics
          </button>
          <button
            id="tab-inventory"
            role="tab"
            aria-selected={tab === 'inventory'}
            aria-controls="panel-inventory"
            onClick={() => setTab('inventory')}
            className={`flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold transition cursor-pointer ${
              tab === 'inventory'
                ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Package className="h-3.5 w-3.5" aria-hidden="true" />
            Warehouse Inventory ({hubs?.length || 0})
          </button>
          <button
            id="tab-camps"
            role="tab"
            aria-selected={tab === 'camps'}
            aria-controls="panel-camps"
            onClick={() => setTab('camps')}
            className={`flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold transition cursor-pointer ${
              tab === 'camps'
                ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Siren className="h-3.5 w-3.5" aria-hidden="true" />
            Camp Triage ({camps?.length || 0})
          </button>
        </div>
        <span className="hidden md:inline text-[11px] text-slate-400">
          Human-in-the-Loop Override &amp; Decision Audit Enabled
        </span>
      </div>

      {/* Tab Body */}
      <div
        id={`panel-${tab}`}
        role="tabpanel"
        aria-labelledby={`tab-${tab}`}
        className="flex-1 overflow-auto p-2.5"
      >
        {tab === 'orders' && (
          <table aria-label="Active Emergency Dispatches" className="w-full text-left text-xs">
            <thead className="sticky top-0 bg-[#0D1322] text-[10px] uppercase tracking-wider text-slate-400">
              <tr className="border-b border-slate-800">
                <th scope="col" className="py-1.5 px-2">Order</th>
                <th scope="col" className="py-1.5 px-2">Route (Hub → Camp)</th>
                <th scope="col" className="py-1.5 px-2">Vehicle</th>
                <th scope="col" className="py-1.5 px-2">Cargo</th>
                <th scope="col" className="py-1.5 px-2">ETA</th>
                <th scope="col" className="py-1.5 px-2">Status</th>
                <th scope="col" className="py-1.5 px-2 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {(orders || []).map((ord) => (
                <tr key={ord.id} className="hover:bg-slate-800/35">
                  <td className="py-1.5 px-2 font-mono font-bold text-cyan-300">#{ord.order_number}</td>
                  <td className="py-1.5 px-2">
                    <div className="font-medium text-slate-200">
                      {ord.hub_name.split(' ')[0]} → <span className="text-white">{ord.camp_name}</span>
                    </div>
                  </td>
                  <td className="py-1.5 px-2 text-slate-300">{ord.vehicle_name}</td>
                  <td className="py-1.5 px-2 text-slate-400 font-mono text-[11px]">
                    W:{ord.cargo.water} M:{ord.cargo.medical_kits} O2:{ord.cargo.oxygen} R:{ord.cargo.rations}
                  </td>
                  <td className="py-1.5 px-2 font-mono text-amber-300">{ord.eta_minutes}m</td>
                  <td className="py-1.5 px-2">
                    <span
                      className={`inline-block rounded border px-1.5 py-0.5 text-[10px] font-bold ${
                        STATUS_PILL[ord.status] || 'bg-slate-800 text-slate-300 border-slate-700'
                      }`}
                    >
                      {ord.status}
                    </span>
                  </td>
                  <td className="py-1.5 px-2 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      {ord.requires_human_approval && !ord.human_approved && (
                        <button
                          onClick={() => onApproveOrder(ord.id, 'approve')}
                          className="flex items-center gap-1 rounded bg-emerald-500/20 border border-emerald-500/40 px-2 py-0.5 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/30 cursor-pointer"
                        >
                          <CheckCircle2 className="h-3 w-3" /> Approve
                        </button>
                      )}
                      {['IN_TRANSIT', 'REROUTED', 'PENDING_APPROVAL', 'LOADING'].includes(ord.status) && (
                        <button
                          onClick={() => onApproveOrder(ord.id, 'override')}
                          className="flex items-center gap-1 rounded bg-rose-500/15 border border-rose-500/35 px-2 py-0.5 text-[11px] font-semibold text-rose-300 hover:bg-rose-500/25 cursor-pointer"
                        >
                          <XCircle className="h-3 w-3" /> Override
                        </button>
                      )}
                      <button
                        onClick={() => onOpenAudit(ord)}
                        className="flex items-center gap-1 rounded bg-slate-800 border border-slate-700 px-2 py-0.5 text-[11px] font-semibold text-cyan-300 hover:bg-slate-700 cursor-pointer"
                      >
                        <Eye className="h-3 w-3" /> Decision Audit
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {tab === 'analytics' && (
          <div className="grid h-full grid-cols-1 gap-3 md:grid-cols-2 overflow-hidden">
            {/* Chart 1: Critical Stock Runway */}
            <div className="flex flex-col rounded-lg border border-slate-800 bg-[#090D18] p-2.5 overflow-hidden">
              <div className="mb-1 flex items-center justify-between text-[11px]">
                <span className="font-bold text-slate-200">
                  Critical Stock Runway (Hours Remaining)
                </span>
                <span className="font-mono text-rose-400 text-[10px]">
                  Red Line = 0h Stockout
                </span>
              </div>
              <div className="flex-1 min-h-0" role="img" aria-label="Critical stock runway hours remaining chart">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={analyticsHistory || []} margin={{ top: 4, right: 8, left: -22, bottom: 0 }}>
                    <defs>
                      <linearGradient id="runwayGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#F59E0B" stopOpacity={0.4} />
                        <stop offset="95%" stopColor="#F59E0B" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
                    <XAxis dataKey="time" tick={{ fill: '#64748B', fontSize: 10 }} />
                    <YAxis domain={[0, 'auto']} tick={{ fill: '#64748B', fontSize: 10 }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0F172A',
                        border: '1px solid #334155',
                        fontSize: '11px',
                        borderRadius: '6px',
                      }}
                    />
                    <ReferenceLine y={0.5} stroke="#EF4444" strokeDasharray="4 4" label={{ value: '0h', fill: '#EF4444', fontSize: 9 }} />
                    <Area
                      type="monotone"
                      dataKey="minRunway"
                      name="Min Runway (hrs)"
                      stroke="#F59E0B"
                      strokeWidth={2}
                      fill="url(#runwayGrad)"
                      isAnimationActive={false}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Chart 2: AI Dynamic Routing vs Static Baseline ETA */}
            <div className="flex flex-col rounded-lg border border-slate-800 bg-[#090D18] p-2.5 overflow-hidden">
              <div className="mb-1 flex items-center justify-between text-[11px]">
                <span className="font-bold text-slate-200">
                  AI Dynamic Routing vs. Static Baseline ETA (Min)
                </span>
                <span className="font-mono text-emerald-400 text-[10px]">
                  Lower = Faster Relief
                </span>
              </div>
              <div className="flex-1 min-h-0" role="img" aria-label="AI dynamic routing versus static baseline ETA chart">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={analyticsHistory || []} margin={{ top: 4, right: 8, left: -22, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
                    <XAxis dataKey="time" tick={{ fill: '#64748B', fontSize: 10 }} />
                    <YAxis domain={[0, 'auto']} tick={{ fill: '#64748B', fontSize: 10 }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0F172A',
                        border: '1px solid #334155',
                        fontSize: '11px',
                        borderRadius: '6px',
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '10px', paddingTop: '2px' }} />
                    <Line
                      type="monotone"
                      dataKey="aiEta"
                      name="AI Dynamic ETA (m)"
                      stroke="#10B981"
                      strokeWidth={2.5}
                      dot={false}
                      isAnimationActive={false}
                    />
                    <Line
                      type="monotone"
                      dataKey="staticEta"
                      name="Static Baseline ETA (m)"
                      stroke="#F43F5E"
                      strokeWidth={2}
                      strokeDasharray="5 5"
                      dot={false}
                      isAnimationActive={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        )}

        {tab === 'inventory' && (
          <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2 lg:grid-cols-3">
            {(hubs || []).map((hub) => {
              const items = [
                { label: 'Water', val: hub.stock.water, max: hub.max_stock.water, bar: 'bg-sky-400' },
                { label: 'Med-Kits', val: hub.stock.medical_kits, max: hub.max_stock.medical_kits, bar: 'bg-rose-400' },
                { label: 'Oxygen', val: hub.stock.oxygen, max: hub.max_stock.oxygen, bar: 'bg-emerald-400' },
                { label: 'Rations', val: hub.stock.rations, max: hub.max_stock.rations, bar: 'bg-amber-400' },
              ];
              return (
                <div key={hub.id} className="rounded-lg border border-slate-800 bg-slate-900/60 p-2.5">
                  <div className="mb-1.5 flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-100">{hub.name}</span>
                    <span className="flex items-center gap-1 text-[10px] text-emerald-400">
                      <ShieldCheck className="h-3 w-3" /> Ready
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    {items.map((it) => {
                      const pct = Math.min(100, Math.round((it.val / Math.max(1, it.max)) * 100));
                      return (
                        <div key={it.label} className="text-[10px]">
                          <div className="flex justify-between text-slate-400 mb-0.5">
                            <span>{it.label}</span>
                            <span className="font-mono text-slate-200">{it.val} / {it.max} ({pct}%)</span>
                          </div>
                          <div
                            className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800"
                            role="progressbar"
                            aria-label={`${hub.name} ${it.label} stock`}
                            aria-valuenow={pct}
                            aria-valuemin={0}
                            aria-valuemax={100}
                          >
                            <div className={`h-full ${it.bar}`} style={{ width: `${pct}%` }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {tab === 'camps' && (
          <div className="grid grid-cols-1 gap-2 md:grid-cols-2 lg:grid-cols-4">
            {[...(camps || [])]
              .sort((a, b) => b.urgency_score - a.urgency_score)
              .map((c) => {
                const isCrit = c.urgency_score >= 75;
                return (
                  <div
                    key={c.id}
                    className={`rounded-lg border p-2.5 ${
                      isCrit ? 'border-rose-500/45 bg-rose-950/20' : 'border-slate-800 bg-slate-900/60'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-white truncate">{c.name}</span>
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                          isCrit ? 'bg-rose-500/25 text-rose-300' : 'bg-amber-500/20 text-amber-300'
                        }`}
                      >
                        {c.urgency_score}/100
                      </span>
                    </div>
                    <div className="mt-1 flex justify-between text-[10px] text-slate-400">
                      <span>Pop: {c.population} ({c.vulnerable_count} vuln)</span>
                      <span className="text-amber-300 font-semibold">Stockout: {c.hours_until_stockout}h</span>
                    </div>
                    <div className="mt-1.5 grid grid-cols-4 gap-1 text-center text-[10px] font-mono">
                      <div className="rounded bg-slate-800/80 py-0.5 text-sky-300">W:{c.stock.water}</div>
                      <div className="rounded bg-slate-800/80 py-0.5 text-rose-300">M:{c.stock.medical_kits}</div>
                      <div className="rounded bg-slate-800/80 py-0.5 text-emerald-300">O2:{c.stock.oxygen}</div>
                      <div className="rounded bg-slate-800/80 py-0.5 text-amber-300">R:{c.stock.rations}</div>
                    </div>
                  </div>
                );
              })}
          </div>
        )}
      </div>
    </section>
  );
}

export default memo(BottomDrawer);
