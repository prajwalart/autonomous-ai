import React, { memo, useEffect, useState } from 'react';
import {
  AlertTriangle,
  CloudRain,
  Clock,
  Flame,
  HeartPulse,
  Info,
  Play,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Square,
  Truck,
  Users,
  Waves,
  Zap,
} from 'lucide-react';

function TopControlBar({
  kpi,
  weather,
  wsConnected,
  onInjectEvent,
  injecting,
  demoAutoPlay,
  demoElapsed,
  onToggleDemoAutoPlay,
}) {
  const [showImpactBreakdown, setShowImpactBreakdown] = useState(false);

  useEffect(() => {
    if (!showImpactBreakdown) return;
    const onKey = (e) => {
      if (e.key === 'Escape') setShowImpactBreakdown(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showImpactBreakdown]);

  const kpis = [
    {
      label: 'Disasters',
      value: kpi?.active_disasters ?? 0,
      icon: Flame,
      color: (kpi?.active_disasters ?? 0) > 0 ? 'text-rose-400' : 'text-emerald-400',
      bg: (kpi?.active_disasters ?? 0) > 0 ? 'bg-rose-500/10 border-rose-500/30' : 'bg-slate-800/60 border-slate-700/60',
    },
    {
      label: 'Served',
      value: (kpi?.people_served ?? 1420).toLocaleString(),
      icon: Users,
      color: 'text-cyan-400',
      bg: 'bg-slate-800/60 border-slate-700/60',
    },
    {
      label: 'AI ETA',
      value: `${kpi?.avg_delivery_eta_min ?? 16.5}m`,
      icon: Clock,
      color: 'text-amber-400',
      bg: 'bg-slate-800/60 border-slate-700/60',
    },
    {
      label: 'Fleet',
      value: `${kpi?.fleet_utilization_pct ?? 0}%`,
      icon: Truck,
      color: 'text-emerald-400',
      bg: 'bg-slate-800/60 border-slate-700/60',
    },
  ];

  const etaDelta = Math.max(
    0,
    Math.round(((kpi?.static_baseline_eta_min ?? 26.8) - (kpi?.avg_delivery_eta_min ?? 16.5)) * 10) / 10
  );

  return (
    <header
      aria-label="AEGIS-FLOW Mission Control Header"
      className="relative z-[600] shrink-0 border-b border-cyan-500/20 bg-[#0A101E]/95 px-3.5 py-2 backdrop-blur-xl shadow-[0_4px_24px_rgba(0,0,0,0.4)]"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        {/* Brand + Live Weather + Connection */}
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-cyan-500/15 border border-cyan-500/40 shadow-[0_0_15px_rgba(6,182,212,0.2)]">
            <ShieldAlert className="h-4 w-4 text-cyan-400" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <h1 className="text-xs font-bold tracking-wider text-white">AEGIS-FLOW</h1>
              <span className="rounded bg-cyan-500/15 px-1.5 py-0.5 text-[9px] font-semibold tracking-wide text-cyan-300 border border-cyan-500/30">
                BENGALURU
              </span>
            </div>
            <div className="flex items-center gap-1.5 text-[10px] text-slate-400">
              <span className="flex items-center gap-1">
                <span className={`h-1.5 w-1.5 rounded-full ${wsConnected ? 'bg-emerald-400 animate-pulse' : 'bg-rose-400'}`} />
                {wsConnected ? 'LIVE' : 'RETRY'}
              </span>
              <span>•</span>
              <span className="flex items-center gap-1 text-sky-300">
                <CloudRain className="h-3 w-3" />
                {weather?.temperature_c ?? 24}°C | {weather?.precipitation_mm ?? 12}mm
              </span>
            </div>
          </div>
        </div>

        {/* Live KPI Counters + AI vs Manual Impact Pill */}
        <div className="flex flex-wrap items-center gap-1.5">
          {kpis.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.label}
                className={`flex items-center gap-1.5 rounded-lg border px-2 py-1 ${item.bg}`}
              >
                <Icon className={`h-3.5 w-3.5 ${item.color}`} />
                <div>
                  <div className="text-[9px] uppercase tracking-wider text-slate-400 leading-none">{item.label}</div>
                  <div className={`text-xs font-bold mt-0.5 leading-none ${item.color}`}>{item.value}</div>
                </div>
              </div>
            );
          })}

          {/* AI vs. Manual Dispatch Impact Comparison Pill */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowImpactBreakdown((v) => !v)}
              aria-expanded={showImpactBreakdown}
              aria-controls="impact-breakdown-popover"
              aria-label="Toggle AI versus Manual Dispatch Impact Breakdown"
              className="flex items-center gap-2 rounded-lg border border-violet-500/45 bg-gradient-to-r from-violet-500/15 to-cyan-500/15 px-2.5 py-1 text-left transition hover:border-violet-400/70 cursor-pointer"
              title="Click for AI vs Manual Dispatch breakdown"
            >
              <Zap className="h-3.5 w-3.5 text-violet-300 shrink-0" />
              <div className="flex items-center gap-2">
                <div>
                  <div className="text-[9px] uppercase tracking-wider text-violet-300 leading-none">
                    AI vs Manual Saved
                  </div>
                  <div className="text-xs font-bold text-white mt-0.5 leading-none">
                    {kpi?.hours_saved ?? 14.5}h <span className="text-slate-400 font-normal">|</span>{' '}
                    <span className="text-emerald-300">{kpi?.stockouts_prevented ?? 2} Stockouts Prevented</span>
                  </div>
                </div>
                <Info className="h-3.5 w-3.5 text-violet-300/80" />
              </div>
            </button>

            {showImpactBreakdown && (
              <div
                id="impact-breakdown-popover"
                role="region"
                aria-label="AI vs Static Dispatch Impact Breakdown"
                className="absolute right-0 top-11 z-[1100] w-80 rounded-xl border border-violet-500/40 bg-[#0D1322] p-3.5 shadow-2xl"
              >
                <div className="flex items-center justify-between border-b border-slate-800 pb-2 mb-2">
                  <span className="text-xs font-bold text-violet-300 flex items-center gap-1.5">
                    <ShieldCheck className="h-4 w-4 text-emerald-400" />
                    AI vs. Static Dispatch Impact
                  </span>
                  <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-mono text-emerald-300">
                    -{etaDelta}m / trip
                  </span>
                </div>
                <div className="space-y-2 text-[11px] text-slate-300">
                  <div className="rounded-lg bg-slate-900/80 p-2 border border-slate-800">
                    <span className="font-bold text-rose-300">Sentinel Agent:</span> Detects Bellandur/ORR flood polygons 12m before manual traffic reports.
                  </div>
                  <div className="rounded-lg bg-slate-900/80 p-2 border border-slate-800">
                    <span className="font-bold text-emerald-300">Route Agent:</span> Reroutes trucks around blocked edges &amp; deploys drones for aerial hospital bypass.
                  </div>
                  <div className="rounded-lg bg-slate-900/80 p-2 border border-slate-800">
                    <span className="font-bold text-violet-300">Commander Agent:</span> Prevents hoarding &amp; resolves hub conflicts, saving{' '}
                    <b className="text-white">{kpi?.hours_saved ?? 14.5}h</b> of relief delay.
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Disaster Chaos Simulator Controls + Demo Auto-Play */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            onClick={() => onInjectEvent('flash_flood_bellandur')}
            disabled={injecting}
            className="flex items-center gap-1 rounded-md border border-rose-500/40 bg-rose-500/15 px-2 py-1.5 text-[11px] font-semibold text-rose-200 transition hover:bg-rose-500/25 active:scale-95 disabled:opacity-50 cursor-pointer"
          >
            <Waves className="h-3.5 w-3.5 text-rose-400" />
            Inject Flash Flood
          </button>
          <button
            onClick={() => onInjectEvent('bridge_collapse_orr')}
            disabled={injecting}
            className="flex items-center gap-1 rounded-md border border-amber-500/40 bg-amber-500/15 px-2 py-1.5 text-[11px] font-semibold text-amber-200 transition hover:bg-amber-500/25 active:scale-95 disabled:opacity-50 cursor-pointer"
          >
            <AlertTriangle className="h-3.5 w-3.5 text-amber-400" />
            Block ORR
          </button>
          <button
            onClick={() => onInjectEvent('hospital_oxygen_sos')}
            disabled={injecting}
            className="flex items-center gap-1 rounded-md border border-purple-500/40 bg-purple-500/15 px-2 py-1.5 text-[11px] font-semibold text-purple-200 transition hover:bg-purple-500/25 active:scale-95 disabled:opacity-50 cursor-pointer"
          >
            <HeartPulse className="h-3.5 w-3.5 text-purple-400" />
            Oxygen SOS
          </button>
          <button
            onClick={() => onInjectEvent('reset')}
            disabled={injecting}
            className="flex items-center gap-1 rounded-md border border-slate-700 bg-slate-800/80 px-2 py-1.5 text-[11px] font-medium text-slate-300 transition hover:bg-slate-700 active:scale-95 disabled:opacity-50 cursor-pointer"
            title="Reset Simulation"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>
          <button
            type="button"
            onClick={onToggleDemoAutoPlay}
            aria-pressed={demoAutoPlay}
            aria-label={demoAutoPlay ? 'Stop Demo Auto-Play' : 'Start 45-second Demo Auto-Play'}
            className={`flex items-center gap-1 rounded-md border px-2 py-1.5 text-[11px] font-semibold transition active:scale-95 cursor-pointer ${
              demoAutoPlay
                ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200 shadow-[0_0_12px_rgba(16,185,129,0.25)]'
                : 'border-cyan-500/40 bg-cyan-500/15 text-cyan-200 hover:bg-cyan-500/25'
            }`}
            title="45-second hands-free pitch sequence"
          >
            {demoAutoPlay ? (
              <>
                <Square className="h-3 w-3 fill-emerald-300 text-emerald-300" aria-hidden="true" />
                Auto-Play ({45 - demoElapsed}s)
              </>
            ) : (
              <>
                <Play className="h-3 w-3 fill-cyan-300 text-cyan-300" aria-hidden="true" />
                Demo Auto-Play
              </>
            )}
          </button>
        </div>
      </div>
    </header>
  );
}

export default memo(TopControlBar);
