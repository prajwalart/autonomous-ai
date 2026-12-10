import React, { useEffect, useRef } from 'react';
import { BrainCircuit, CheckCircle2, ShieldAlert, X } from 'lucide-react';

export default function DecisionAuditModal({ order, onClose, onApproveOrder }) {
  const closeBtnRef = useRef(null);

  useEffect(() => {
    if (!order) return;
    closeBtnRef.current?.focus();
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [order, onClose]);

  if (!order) return null;

  const t = order.tradeoff || {};
  const bars = [
    { label: 'Distance Efficiency', val: t.distance_score ?? 80, color: 'bg-sky-400' },
    { label: 'Flood Safety Margin', val: t.flood_risk_score ?? 85, color: 'bg-emerald-400' },
    { label: 'Camp Urgency Weight', val: t.urgency_score ?? 75, color: 'bg-rose-400' },
    { label: 'Composite Decision Score', val: t.composite_score ?? 81, color: 'bg-violet-400' },
  ];

  return (
    <div
      className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="audit-modal-title"
    >
      <div className="w-full max-w-xl rounded-2xl border border-slate-700 bg-[#0D1322] p-5 shadow-2xl">
        <div className="flex items-start justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-violet-500/20 border border-violet-500/40">
              <BrainCircuit className="h-5 w-5 text-violet-400" aria-hidden="true" />
            </div>
            <div>
              <h3 id="audit-modal-title" className="text-sm font-bold text-white">
                Commander Decision Audit — Order #{order.order_number}
              </h3>
              <p className="text-xs text-slate-400">
                {order.hub_name} → {order.camp_name} ({order.vehicle_name})
              </p>
            </div>
          </div>
          <button
            ref={closeBtnRef}
            onClick={onClose}
            aria-label="Close Decision Audit Modal"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Mathematical Tradeoff Scores */}
        <div className="mt-4 space-y-2.5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span className="font-semibold uppercase tracking-wider">Mathematical Trade-Off Matrix</span>
            <span className="font-mono text-cyan-300">
              {t.distance_km ?? 8.4} km • ETA {t.eta_minutes ?? order.eta_minutes}m • {t.alternatives_considered ?? 3} routes evaluated
            </span>
          </div>

          <div className="space-y-2 rounded-xl border border-slate-800 bg-slate-900/70 p-3">
            {bars.map((b) => {
              const clamped = Math.min(100, Math.round(b.val));
              return (
                <div key={b.label} className="text-xs">
                  <div className="mb-1 flex justify-between">
                    <span className="text-slate-300">{b.label}</span>
                    <span className="font-mono font-bold text-white">{b.val} / 100</span>
                  </div>
                  <div
                    className="h-2 w-full overflow-hidden rounded-full bg-slate-800"
                    role="progressbar"
                    aria-label={b.label}
                    aria-valuenow={clamped}
                    aria-valuemin={0}
                    aria-valuemax={100}
                  >
                    <div className={`h-full ${b.color}`} style={{ width: `${clamped}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Commander Plain-English Rationale */}
        <div className="mt-4 rounded-xl border border-violet-500/30 bg-violet-950/20 p-3">
          <div className="mb-1 flex items-center gap-1.5 text-xs font-bold text-violet-300">
            <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
            Commander Agent Rationale
          </div>
          <p className="text-xs leading-relaxed text-slate-200">{order.decision_rationale}</p>
        </div>

        {/* Footer Actions */}
        <div className="mt-5 flex items-center justify-end gap-2">
          {order.requires_human_approval && !order.human_approved && (
            <button
              onClick={() => {
                onApproveOrder(order.id, 'approve');
                onClose();
              }}
              className="flex items-center gap-1.5 rounded-lg bg-emerald-500/20 border border-emerald-500/40 px-3 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/30 cursor-pointer"
            >
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              Approve Dispatch
            </button>
          )}
          <button
            onClick={onClose}
            className="rounded-lg bg-slate-800 border border-slate-700 px-3.5 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-700 cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
