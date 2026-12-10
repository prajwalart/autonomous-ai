import React, { memo, useMemo } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polygon, Polyline } from 'react-leaflet';
import L from 'leaflet';

function createHubIcon() {
  return L.divIcon({
    className: 'custom-hub-icon',
    html: `<div style="width:18px;height:18px;border-radius:4px;background:#0284C7;border:2px solid #7DD3FC;box-shadow:0 0 12px rgba(56,189,248,0.85);display:flex;align-items:center;justify-content:center;color:white;font-size:10px;font-weight:bold;">H</div>`,
    iconSize: [18, 18],
    iconAnchor: [9, 9],
  });
}

function createCampIcon(urgency, campType) {
  if (campType === 'sos') {
    return L.divIcon({
      className: 'custom-sos-icon',
      html: `<div class="camp-pulse-critical" style="padding:2px 6px;border-radius:9999px;background:#E11D48;border:2px solid #FDA4AF;box-shadow:0 0 16px #E11D48;display:flex;align-items:center;justify-content:center;color:white;font-size:10px;font-weight:900;letter-spacing:0.5px;">SOS</div>`,
      iconSize: [34, 20],
      iconAnchor: [17, 10],
    });
  }
  const isCritical = urgency >= 75;
  const isMed = urgency >= 50;
  const bg = isCritical ? '#EF4444' : isMed ? '#F59E0B' : '#10B981';
  const border = isCritical ? '#FCA5A5' : isMed ? '#FDE68A' : '#6EE7B7';
  const pulseClass = isCritical ? 'camp-pulse-critical' : '';
  const label = campType === 'hospital' ? '+' : 'C';
  return L.divIcon({
    className: 'custom-camp-icon',
    html: `<div class="${pulseClass}" style="width:20px;height:20px;border-radius:9999px;background:${bg};border:2px solid ${border};box-shadow:0 0 12px ${bg};display:flex;align-items:center;justify-content:center;color:white;font-size:11px;font-weight:800;">${label}</div>`,
    iconSize: [20, 20],
    iconAnchor: [10, 10],
  });
}

function createVehicleIcon(vehicle) {
  const isRerouted = vehicle.status === 'REROUTED';
  const isDrone = vehicle.vehicle_type === 'drone';
  const color = isRerouted ? '#F59E0B' : isDrone ? '#A855F7' : '#22C55E';
  const badge = isDrone ? '✈' : vehicle.vehicle_type === 'heavy_truck' ? 'T' : 'V';
  return L.divIcon({
    className: 'custom-vehicle-icon',
    html: `<div style="width:22px;height:22px;border-radius:9999px;background:#0B0F19;border:2px solid ${color};box-shadow:0 0 14px ${color};display:flex;align-items:center;justify-content:center;color:${color};font-size:11px;font-weight:800;">${badge}</div>`,
    iconSize: [22, 22],
    iconAnchor: [11, 11],
  });
}

function TacticalMap({ state }) {
  const nodesMap = useMemo(() => {
    const map = {};
    (state?.nodes || []).forEach((n) => {
      map[n.id] = n;
    });
    return map;
  }, [state?.nodes]);

  const hubIcon = useMemo(() => createHubIcon(), []);

  const activeFleetCount = (state?.fleet || []).filter((v) => v.status !== 'IDLE').length;
  const totalFleetCount = (state?.fleet || []).length;

  return (
    <div
      role="region"
      aria-label="Bengaluru Interactive Disaster Relief Map"
      className="relative h-full w-full overflow-hidden rounded-xl border border-slate-800 bg-[#090D16]"
    >
      {/* Map Legend Overlay */}
      <div className="pointer-events-none absolute left-14 top-3 z-[500] flex flex-wrap gap-2.5 rounded-xl border border-slate-700/60 bg-[#090F1E]/85 px-3 py-1.5 text-[11px] backdrop-blur-md shadow-lg">
        <span className="flex items-center gap-1.5 text-sky-300 font-medium">
          <span className="h-2.5 w-2.5 rounded-sm bg-sky-500 border border-sky-300 shadow-[0_0_8px_#38BDF8]" /> Hub
        </span>
        <span className="flex items-center gap-1.5 text-rose-300 font-medium">
          <span className="h-2.5 w-2.5 rounded-full bg-rose-500 border border-rose-300 shadow-[0_0_8px_#F43F5E]" /> Critical
        </span>
        <span className="flex items-center gap-1.5 text-emerald-300 font-medium">
          <span className="h-2.5 w-2.5 rounded-full bg-emerald-500 border border-emerald-300 shadow-[0_0_8px_#10B981]" /> Fleet
        </span>
        <span className="flex items-center gap-1.5 text-purple-300 font-medium">
          <span className="h-2.5 w-2.5 rounded-full bg-purple-500 border border-purple-300 shadow-[0_0_8px_#A855F7]" /> Drone
        </span>
        <span className="flex items-center gap-1.5 text-amber-300 font-medium">
          <span className="h-2.5 w-2.5 rounded-full bg-rose-500/40 border border-rose-500" /> Hazard
        </span>
      </div>

      {/* Top-Right Tactical HUD */}
      <div className="pointer-events-none absolute right-3 top-3 z-[500] hidden sm:flex items-center gap-2 rounded-xl border border-cyan-500/25 bg-[#090F1E]/85 px-3 py-1.5 text-[10px] font-mono text-slate-300 backdrop-blur-md shadow-lg">
        <span className="text-cyan-400 font-semibold">12.9716° N, 77.5946° E</span>
        <span className="text-slate-600">|</span>
        <span className="text-emerald-300 font-semibold">{activeFleetCount}/{totalFleetCount} UNITS ACTIVE</span>
      </div>

      <MapContainer
        center={[12.958, 77.625]}
        zoom={12}
        className="h-full w-full"
        zoomControl={true}
      >
        <TileLayer
          attribution="&copy; OpenStreetMap contributors"
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        {/* Road Network Edges */}
        {(state?.edges || []).map((edge) => {
          const u = nodesMap[edge.source];
          const v = nodesMap[edge.target];
          if (!u || !v) return null;
          const isBlocked = edge.status === 'BLOCKED';
          const isRisk = edge.status === 'HIGH_RISK';
          return (
            <Polyline
              key={edge.id}
              positions={[
                [u.lat, u.lng],
                [v.lat, v.lng],
              ]}
              pathOptions={{
                color: isBlocked ? '#EF4444' : isRisk ? '#F59E0B' : '#1E293B',
                weight: isBlocked ? 3.5 : isRisk ? 2.5 : 1.5,
                opacity: isBlocked ? 0.9 : isRisk ? 0.8 : 0.65,
                dashArray: isBlocked ? '6 6' : isRisk ? '4 4' : undefined,
              }}
            />
          );
        })}

        {/* Active Hazard Polygons */}
        {(state?.hazards || []).map((hz) => (
          <Polygon
            key={hz.id}
            positions={hz.polygon}
            pathOptions={{
              color: hz.hazard_type === 'INFRASTRUCTURE_COLLAPSE' ? '#F59E0B' : '#EF4444',
              fillColor: hz.hazard_type === 'INFRASTRUCTURE_COLLAPSE' ? '#F59E0B' : '#EF4444',
              fillOpacity: 0.24,
              weight: 2,
            }}
          >
            <Popup>
              <div className="text-xs space-y-1">
                <div className="font-bold text-rose-400">{hz.name}</div>
                <div>Type: {hz.hazard_type}</div>
                <div>Severity: <span className="font-semibold text-rose-300">{hz.severity}</span></div>
                <div>Radius: {hz.radius_m}m</div>
              </div>
            </Popup>
          </Polygon>
        ))}

        {/* Active Vehicle Route Polylines */}
        {(state?.fleet || [])
          .filter((v) => v.status !== 'IDLE' && v.route_coords && v.route_coords.length > 1)
          .map((v) => (
            <Polyline
              key={`route-${v.id}`}
              positions={v.route_coords}
              pathOptions={{
                color: v.status === 'REROUTED' ? '#F59E0B' : v.vehicle_type === 'drone' ? '#A855F7' : '#22C55E',
                weight: 3,
                opacity: 0.85,
                dashArray: v.vehicle_type === 'drone' ? '5 6' : undefined,
              }}
            />
          ))}

        {/* Supply Hubs */}
        {(state?.hubs || []).map((hub) => (
          <Marker key={hub.id} position={[hub.lat, hub.lng]} icon={hubIcon} title={hub.name}>
            <Popup>
              <div className="text-xs space-y-1 min-w-[180px]">
                <div className="font-bold text-sky-400">{hub.name}</div>
                <div className="text-slate-400">Status: {hub.dispatch_ready ? 'Dispatch Ready' : 'Reserve Locked'}</div>
                <div className="grid grid-cols-2 gap-1 pt-1 border-t border-slate-700">
                  <span>Water: <b>{hub.stock.water}L</b></span>
                  <span>Med-Kits: <b>{hub.stock.medical_kits}</b></span>
                  <span>Oxygen: <b>{hub.stock.oxygen}</b></span>
                  <span>Rations: <b>{hub.stock.rations}</b></span>
                </div>
              </div>
            </Popup>
          </Marker>
        ))}

        {/* Relief Camps & Hospitals */}
        {(state?.camps || []).map((camp) => (
          <Marker
            key={camp.id}
            position={[camp.lat, camp.lng]}
            icon={createCampIcon(camp.urgency_score, camp.camp_type)}
            title={camp.name}
          >
            <Popup>
              <div className="text-xs space-y-1 min-w-[195px]">
                <div className="font-bold text-white">{camp.name}</div>
                <div className="flex justify-between text-slate-300">
                  <span>Urgency: <b className="text-rose-400">{camp.urgency_score}/100</b></span>
                  <span>Stockout: <b>{camp.hours_until_stockout}h</b></span>
                </div>
                <div className="text-slate-400">Pop: {camp.population} ({camp.vulnerable_count} vulnerable)</div>
                <div className="grid grid-cols-2 gap-1 pt-1 border-t border-slate-700">
                  <span>Water: <b>{camp.stock.water}L</b></span>
                  <span>Med-Kits: <b>{camp.stock.medical_kits}</b></span>
                  <span>Oxygen: <b>{camp.stock.oxygen}</b></span>
                  <span>Rations: <b>{camp.stock.rations}</b></span>
                </div>
              </div>
            </Popup>
          </Marker>
        ))}

        {/* Fleet Units */}
        {(state?.fleet || []).map((v) => (
          <Marker key={v.id} position={[v.lat, v.lng]} icon={createVehicleIcon(v)} title={v.name}>
            <Popup>
              <div className="text-xs space-y-1 min-w-[190px]">
                <div className="font-bold text-emerald-400">{v.name}</div>
                <div>Status: <span className="font-semibold text-white">{v.status}</span></div>
                {v.assigned_order_id && (
                  <>
                    <div>Order: <b>{v.assigned_order_id}</b> | ETA: <b>{v.eta_minutes}m</b></div>
                    <div className="grid grid-cols-2 gap-1 pt-1 border-t border-slate-700">
                      <span>Water: <b>{v.cargo.water}L</b></span>
                      <span>Med-Kits: <b>{v.cargo.medical_kits}</b></span>
                      <span>Oxygen: <b>{v.cargo.oxygen}</b></span>
                      <span>Rations: <b>{v.cargo.rations}</b></span>
                    </div>
                  </>
                )}
              </div>
            </Popup>
          </Marker>
        ))}
      </MapContainer>
    </div>
  );
}

export default memo(TacticalMap);
