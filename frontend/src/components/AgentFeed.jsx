import React, { memo, useEffect, useRef, useState } from 'react';
import { Bot, Cpu, Radio, Send, Siren } from 'lucide-react';
import { Area, AreaChart, ResponsiveContainer, Tooltip } from 'recharts';

const AGENT_BADGE = {
  SENTINEL: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
  INVENTORY: 'bg-sky-500/20 text-sky-300 border-sky-500/40',
  TRIAGE: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
  ROUTE: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
  COMMANDER: 'bg-violet-500/20 text-violet-300 border-violet-500/40',
};

const SOS_PRESETS = [
  {
    label: 'Bellandur Stranded (450)',
    text: 'SOS: 450 stranded near Bellandur Lake, need 200 water cases & 15 first-aid kits, road submerged',
  },
  {
    label: 'Victoria Hospital O2',
    text: 'URGENT: Victoria Hospital trauma ward low on O2 cylinders, ETA critical under 30 mins',
  },
];

function AgentFeed({ feed, sparklineData, onBroadcastSOS }) {
  const endRef = useRef(null);
  const [sosInput, setSosInput] = useState('');
  const [sending, setSending] = useState(false);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [feed?.length]);

  const handleSend = async (e) => {
    e?.preventDefault();
    if (!sosInput.trim() || sending) return;
    setSending(true);
    try {
      await onBroadcastSOS(sosInput.trim());
      setSosInput('');
    } finally {
      setSending(false);
    }
  };

  return (
    <aside
      aria-label="Multi-Agent Neural Feed and Field SOS Dispatch"
      className="flex h-full flex-col overflow-hidden rounded-xl border border-slate-800 bg-[#0F1623]"
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-800 px-3 py-2">
        <div className="flex items-center gap-2">
          <Cpu className="h-4 w-4 text-cyan-400" />
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-100">
            Multi-Agent Neural Feed
          </h2>
        </div>
        <span className="flex items-center gap-1 text-[10px] font-semibold text-emerald-400">
          <Radio className="h-3 w-3 animate-pulse" />
          5 AGENTS SYNCED
        </span>
      </div>

      {/* Live Field Responder SOS Intake */}
      <div className="border-b border-slate-800/90 bg-[#0A101E] p-2.5 space-y-1.5">
        <div className="flex items-center justify-between text-[10px]">
          <span className="flex items-center gap-1 font-bold uppercase tracking-wider text-rose-400">
            <Siren className="h-3 w-3" />
            Field SOS Dispatch Input
          </span>
          <span className="text-slate-300">NLP Triage</span>
        </div>
        <form onSubmit={handleSend} className="flex gap-1.5" aria-label="Broadcast Field SOS Form">
          <label htmlFor="sos-dispatch-input" className="sr-only">
            Field responder SOS message
          </label>
          <input
            id="sos-dispatch-input"
            type="text"
            value={sosInput}
            onChange={(e) => setSosInput(e.target.value)}
            placeholder="Paste field responder SOS message..."
            className="flex-1 min-w-0 rounded-md border border-slate-700 bg-slate-900/90 px-2 py-1 text-[11px] text-slate-100 placeholder:text-slate-400 focus:border-cyan-500 focus:outline-none"
          />
          <button
            type="submit"
            disabled={!sosInput.trim() || sending}
            aria-label="Broadcast SOS Message"
            className="flex shrink-0 items-center gap-1 rounded-md bg-rose-500/20 border border-rose-500/45 px-2 py-1 text-[11px] font-semibold text-rose-200 hover:bg-rose-500/30 disabled:opacity-40 cursor-pointer"
          >
            <Send className="h-3 w-3" aria-hidden="true" />
            Broadcast SOS
          </button>
        </form>
        <div className="flex flex-wrap gap-1">
          {SOS_PRESETS.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => setSosInput(p.text)}
              className="rounded border border-slate-700/80 bg-slate-800/70 px-1.5 py-0.5 text-[10px] text-cyan-300 hover:bg-slate-700 cursor-pointer"
              title={p.text}
            >
              + {p.label}
            </button>
          ))}
        </div>
      </div>

      {/* Supply Depletion Sparkline */}
      <div className="border-b border-slate-800/80 bg-[#090D18] px-3 py-1.5">
        <div className="mb-0.5 flex items-center justify-between text-[10px] text-slate-400">
          <span className="uppercase tracking-wider font-semibold">Camp Supply Resilience (%)</span>
          <span className="text-cyan-400 font-mono">
            {sparklineData?.length ? `${sparklineData[sparklineData.length - 1].avgPct}%` : '—'}
          </span>
        </div>
        <div className="h-11 w-full" role="img" aria-label="Camp supply resilience percentage sparkline">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={sparklineData || []}>
              <defs>
                <linearGradient id="supplyGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#06B6D4" stopOpacity={0.45} />
                  <stop offset="95%" stopColor="#06B6D4" stopOpacity={0.0} />
                </linearGradient>
              </defs>
              <Tooltip
                contentStyle={{
                  backgroundColor: '#0F172A',
                  border: '1px solid #334155',
                  fontSize: '11px',
                  borderRadius: '6px',
                }}
              />
              <Area
                type="monotone"
                dataKey="avgPct"
                stroke="#06B6D4"
                strokeWidth={2}
                fillOpacity={1}
                fill="url(#supplyGrad)"
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Live Terminal Feed */}
      <div
        role="log"
        aria-live="polite"
        aria-label="Live Multi-Agent Reasoning Log"
        className="flex-1 space-y-2 overflow-y-auto p-2.5 font-mono text-[11px]"
      >
        {(feed || []).map((item) => (
          <div
            key={item.id}
            className={`rounded-xl border border-l-2 p-2.5 transition-all ${
              item.severity === 'CRITICAL'
                ? 'border-rose-500/35 border-l-rose-500 bg-rose-950/25'
                : item.severity === 'WARNING'
                ? 'border-amber-500/30 border-l-amber-400 bg-amber-950/20'
                : item.severity === 'SUCCESS'
                ? 'border-emerald-500/30 border-l-emerald-400 bg-emerald-950/15'
                : 'border-slate-800/90 border-l-cyan-500/60 bg-slate-900/55'
            }`}
          >
            <div className="mb-1 flex items-center justify-between gap-2">
              <span
                className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-bold tracking-wider ${
                  AGENT_BADGE[item.agent] || 'bg-slate-800 text-slate-300 border-slate-700'
                }`}
              >
                <Bot className="h-2.5 w-2.5" />
                {item.agent}
              </span>
              <span className="text-[10px] text-slate-400">{item.timestamp}</span>
            </div>
            <p className="leading-relaxed text-slate-200">{item.message}</p>
          </div>
        ))}
        <div ref={endRef} />
      </div>
    </aside>
  );
}

export default memo(AgentFeed);
