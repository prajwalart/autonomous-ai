import React, { useCallback, useEffect, useRef, useState } from 'react';
import TopControlBar from './components/TopControlBar.jsx';
import TacticalMap from './components/TacticalMap.jsx';
import AgentFeed from './components/AgentFeed.jsx';
import BottomDrawer from './components/BottomDrawer.jsx';
import DecisionAuditModal from './components/DecisionAuditModal.jsx';

const API_BASE = import.meta.env.VITE_API_URL || '';

function computeAvgCampResilience(camps) {
  if (!camps || camps.length === 0) return 60;
  let total = 0;
  camps.forEach((c) => {
    const w = c.stock.water / Math.max(1, c.max_stock.water);
    const o = c.stock.oxygen / Math.max(1, c.max_stock.oxygen);
    const m = c.stock.medical_kits / Math.max(1, c.max_stock.medical_kits);
    total += ((w + o + m) / 3) * 100;
  });
  return Math.round(total / camps.length);
}

export default function App() {
  const [state, setState] = useState(null);
  const [wsConnected, setWsConnected] = useState(false);
  const [injecting, setInjecting] = useState(false);
  const [auditOrder, setAuditOrder] = useState(null);
  const [sparkline, setSparkline] = useState([]);
  const [analyticsHistory, setAnalyticsHistory] = useState([]);
  const [demoAutoPlay, setDemoAutoPlay] = useState(false);
  const [demoElapsed, setDemoElapsed] = useState(0);
  const wsRef = useRef(null);

  const pushTelemetry = useCallback((data) => {
    if (!data?.camps) return;
    const avgPct = computeAvgCampResilience(data.camps);
    const time = new Date().toLocaleTimeString([], { hour12: false, minute: '2-digit', second: '2-digit' });
    setSparkline((prev) => [...prev.slice(-19), { time, avgPct }]);
    setAnalyticsHistory((prev) => [
      ...prev.slice(-24),
      {
        time,
        minRunway: data.kpi?.min_stock_runway_hrs ?? 5.0,
        aiEta: data.kpi?.avg_delivery_eta_min ?? 16.5,
        staticEta: data.kpi?.static_baseline_eta_min ?? 26.8,
      },
    ]);
  }, []);

  // Initial HTTP fetch fallback
  useEffect(() => {
    fetch(`${API_BASE}/api/state`)
      .then((r) => r.json())
      .then((data) => {
        setState(data);
        pushTelemetry(data);
      })
      .catch((err) => console.error('Initial state fetch failed:', err));
  }, [pushTelemetry]);

  // Live WebSocket stream
  useEffect(() => {
    let reconnectTimer = null;
    let unmounted = false;

    function connect() {
      const wsUrl =
        import.meta.env.VITE_WS_URL ||
        `${window.location.protocol === 'https:' ? 'wss:' : 'ws:'}//${window.location.host}/ws/live`;

      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        if (!unmounted) setWsConnected(true);
      };

      ws.onmessage = (evt) => {
        try {
          const msg = JSON.parse(evt.data);
          if (msg.state) {
            setState(msg.state);
            pushTelemetry(msg.state);
          }
        } catch (e) {
          console.error('WS parse error', e);
        }
      };

      ws.onclose = () => {
        if (!unmounted) {
          setWsConnected(false);
          reconnectTimer = setTimeout(connect, 2000);
        }
      };

      ws.onerror = () => {
        ws.close();
      };
    }

    connect();
    return () => {
      unmounted = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (wsRef.current) wsRef.current.close();
    };
  }, [pushTelemetry]);

  const handleInjectEvent = useCallback(async (eventType) => {
    setInjecting(true);
    try {
      await fetch(`${API_BASE}/api/inject-event`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ event_type: eventType }),
      });
    } catch (err) {
      console.error('Inject event error:', err);
    } finally {
      setInjecting(false);
    }
  }, []);

  const handleApproveOrder = useCallback(async (orderId, action) => {
    try {
      await fetch(`${API_BASE}/api/approve-order/${orderId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      });
    } catch (err) {
      console.error('Order override error:', err);
    }
  }, []);

  const handleBroadcastSOS = useCallback(async (message) => {
    try {
      await fetch(`${API_BASE}/api/sos-text`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message }),
      });
    } catch (err) {
      console.error('SOS broadcast error:', err);
    }
  }, []);

  // 45-Second Hands-Free Demo Auto-Play Mode
  useEffect(() => {
    if (!demoAutoPlay) {
      setDemoElapsed(0);
      return;
    }

    handleInjectEvent('reset');
    setDemoElapsed(0);

    const timer = setInterval(() => {
      setDemoElapsed((prev) => {
        const next = prev + 1;
        if (next === 3) handleInjectEvent('flash_flood_bellandur');
        if (next === 15) handleInjectEvent('bridge_collapse_orr');
        if (next === 27) {
          handleBroadcastSOS('URGENT: Victoria Hospital trauma ward low on O2 cylinders, ETA critical under 30 mins');
        }
        if (next === 36) handleInjectEvent('hospital_oxygen_sos');
        if (next >= 45) {
          setDemoAutoPlay(false);
          return 0;
        }
        return next;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [demoAutoPlay, handleInjectEvent, handleBroadcastSOS]);

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-[#0B0F19] text-slate-100">
      <a
        href="#main-command-center"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[2000] focus:rounded-lg focus:bg-cyan-500 focus:px-3 focus:py-1.5 focus:text-xs focus:font-bold focus:text-slate-950"
      >
        Skip to main command center
      </a>
      {/* 1. Top KPI & Chaos Control Bar */}
      <TopControlBar
        kpi={state?.kpi}
        weather={state?.weather}
        wsConnected={wsConnected}
        onInjectEvent={handleInjectEvent}
        injecting={injecting}
        demoAutoPlay={demoAutoPlay}
        demoElapsed={demoElapsed}
        onToggleDemoAutoPlay={() => setDemoAutoPlay((v) => !v)}
      />

      {/* Main Tactical Grid: Center Map + Right Agent Feed + Bottom Drawer */}
      <main
        id="main-command-center"
        aria-label="AEGIS-FLOW Command Center Workspace"
        className="flex flex-1 flex-col gap-2 overflow-hidden p-2"
      >
        <div className="grid flex-1 min-h-0 grid-cols-1 gap-2 lg:grid-cols-12">
          {/* 2. Center Interactive Tactical Map */}
          <div className="lg:col-span-8 xl:col-span-9 min-h-[260px]">
            <TacticalMap state={state} />
          </div>

          {/* 3. Right Panel: Live Multi-Agent Neural Feed */}
          <div className="lg:col-span-4 xl:col-span-3 min-h-[220px] overflow-hidden">
            <AgentFeed
              feed={state?.agent_feed}
              sparklineData={sparkline}
              onBroadcastSOS={handleBroadcastSOS}
            />
          </div>
        </div>

        {/* 4. Bottom Drawer: Active Dispatches, Live Analytics & Inventory */}
        <div className="h-[220px] shrink-0">
          <BottomDrawer
            orders={state?.orders}
            hubs={state?.hubs}
            camps={state?.camps}
            analyticsHistory={analyticsHistory}
            onApproveOrder={handleApproveOrder}
            onOpenAudit={setAuditOrder}
          />
        </div>
      </main>

      {/* Decision Audit Modal */}
      <DecisionAuditModal
        order={auditOrder}
        onClose={() => setAuditOrder(null)}
        onApproveOrder={handleApproveOrder}
      />
    </div>
  );
}
