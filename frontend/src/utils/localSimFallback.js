// Client-side Bengaluru Emergency Simulation Fallback for standalone static hosting (e.g., Vercel)
const NODES = [
  { id: 'N01', name: 'Peenya Industrial', lat: 13.0285, lng: 77.5197, elevation_m: 912 },
  { id: 'N02', name: 'Yeshwanthpur', lat: 13.0238, lng: 77.5504, elevation_m: 918 },
  { id: 'N03', name: 'Yelahanka', lat: 13.1007, lng: 77.5963, elevation_m: 915 },
  { id: 'N04', name: 'Hebbal Flyover', lat: 13.0354, lng: 77.5988, elevation_m: 905 },
  { id: 'N05', name: 'Mekhri Circle', lat: 13.0125, lng: 77.5844, elevation_m: 916 },
  { id: 'N06', name: 'KR Puram', lat: 13.0012, lng: 77.696, elevation_m: 892 },
  { id: 'N07', name: 'Tin Factory', lat: 12.9963, lng: 77.6695, elevation_m: 898 },
  { id: 'N08', name: 'Whitefield', lat: 12.9698, lng: 77.75, elevation_m: 885 },
  { id: 'N09', name: 'Mahadevapura', lat: 12.9895, lng: 77.6968, elevation_m: 890 },
  { id: 'N10', name: 'Indiranagar 100ft', lat: 12.9784, lng: 77.6408, elevation_m: 910 },
  { id: 'N11', name: 'Ulsoor', lat: 12.9817, lng: 77.6285, elevation_m: 906 },
  { id: 'N12', name: 'MG Road', lat: 12.9756, lng: 77.6066, elevation_m: 920 },
  { id: 'N13', name: 'Domlur', lat: 12.9609, lng: 77.6387, elevation_m: 902 },
  { id: 'N14', name: 'Marathahalli', lat: 12.9592, lng: 77.6974, elevation_m: 888 },
  { id: 'N15', name: 'Bellandur Gate', lat: 12.9279, lng: 77.6762, elevation_m: 872 },
  { id: 'N16', name: 'Iblur Junction', lat: 12.9206, lng: 77.665, elevation_m: 875 },
  { id: 'N17', name: 'Agara Lake', lat: 12.9225, lng: 77.648, elevation_m: 879 },
  { id: 'N18', name: 'HSR Layout', lat: 12.9121, lng: 77.6446, elevation_m: 886 },
  { id: 'N19', name: 'Silk Board', lat: 12.9177, lng: 77.6238, elevation_m: 881 },
  { id: 'N20', name: 'Koramangala Sony', lat: 12.9352, lng: 77.6245, elevation_m: 894 },
  { id: 'N21', name: 'Ejipura', lat: 12.9426, lng: 77.6266, elevation_m: 896 },
  { id: 'N22', name: 'Madiwala', lat: 12.9226, lng: 77.6174, elevation_m: 890 },
  { id: 'N23', name: 'BTM Layout', lat: 12.9166, lng: 77.6101, elevation_m: 895 },
  { id: 'N24', name: 'Jayanagar 4th Block', lat: 12.925, lng: 77.5938, elevation_m: 914 },
  { id: 'N25', name: 'Bannerghatta Rd', lat: 12.8935, lng: 77.6007, elevation_m: 908 },
  { id: 'N26', name: 'Hosur Rd Kudlu', lat: 12.8891, lng: 77.6395, elevation_m: 890 },
  { id: 'N27', name: 'Electronic City', lat: 12.8452, lng: 77.6602, elevation_m: 898 },
  { id: 'N28', name: 'Sarjapur Rd', lat: 12.9102, lng: 77.6844, elevation_m: 880 },
];

const EDGE_DEFS = [
  ['E01', 'N01', 'N02', 'Tumkur Road'],
  ['E02', 'N02', 'N05', 'CV Raman Road'],
  ['E03', 'N03', 'N04', 'Bellary Road North'],
  ['E04', 'N04', 'N05', 'Bellary Road South'],
  ['E05', 'N04', 'N07', 'ORR North-East'],
  ['E06', 'N05', 'N12', 'Sankey-MG Link'],
  ['E08', 'N06', 'N07', 'Old Madras Rd West'],
  ['E09', 'N06', 'N09', 'ORR Mahadevapura'],
  ['E10', 'N06', 'N08', 'ITPL Main Road'],
  ['E11', 'N07', 'N10', '100ft Rd North'],
  ['E12', 'N09', 'N14', 'ORR Marathahalli'],
  ['E13', 'N08', 'N14', 'Varthur-Marathahalli Rd'],
  ['E14', 'N14', 'N15', 'ORR Bellandur Stretch'],
  ['E15', 'N15', 'N16', 'Bellandur-Iblur ORR'],
  ['E16', 'N16', 'N17', 'Iblur-Agara ORR'],
  ['E17', 'N17', 'N19', 'Agara-Silk Board ORR'],
  ['E18', 'N15', 'N28', 'Bellandur-Sarjapur Link'],
  ['E19', 'N16', 'N18', 'HSR 27th Main'],
  ['E20', 'N17', 'N20', 'Koramangala 1st Block'],
  ['E21', 'N10', 'N11', 'CMH Road'],
  ['E22', 'N11', 'N12', 'Trinity-MG Road'],
  ['E23', 'N10', 'N13', '100ft Rd Indiranagar'],
  ['E24', 'N13', 'N14', 'HAL Airport Road'],
  ['E25', 'N13', 'N21', 'Inner Ring Road North'],
  ['E26', 'N21', 'N20', 'Inner Ring Road South'],
  ['E27', 'N20', 'N22', 'Koramangala-Madiwala Rd'],
  ['E28', 'N19', 'N22', 'Silk Board-Madiwala'],
  ['E29', 'N19', 'N23', 'ORR Silk Board-BTM'],
  ['E32', 'N23', 'N24', 'Jayanagar-BTM Link'],
  ['E36', 'N19', 'N26', 'Hosur Elevated Expressway'],
  ['E38', 'N26', 'N27', 'Hosur Road South'],
  ['E41', 'N08', 'N28', 'Whitefield-Sarjapur Rd'],
];

function nowTime() {
  return new Date().toTimeString().slice(0, 8);
}

function makePolygon(lat, lng, radiusM = 1700) {
  const coords = [];
  const dLat = radiusM / 111320;
  const dLng = radiusM / (111320 * Math.cos((lat * Math.PI) / 180));
  for (let i = 0; i < 18; i++) {
    const a = (2 * Math.PI * i) / 18;
    coords.push([+(lat + dLat * Math.sin(a)).toFixed(6), +(lng + dLng * Math.cos(a)).toFixed(6)]);
  }
  return coords;
}

export function createInitialLocalState() {
  return {
    nodes: NODES,
    edges: EDGE_DEFS.map(([id, source, target, road_name]) => ({
      id,
      source,
      target,
      road_name,
      distance_km: 3.4,
      elevation_m: 895,
      flood_vulnerability: 0.3,
      status: 'OPEN',
    })),
    hubs: [
      { id: 'HUB-01', name: 'Peenya Industrial Warehouse', lat: 13.0285, lng: 77.5197, node_id: 'N01', dispatch_ready: true, stock: { water: 13400, medical_kits: 580, oxygen: 115, rations: 8600 }, max_stock: { water: 16000, medical_kits: 800, oxygen: 150, rations: 10000 } },
      { id: 'HUB-02', name: 'Whitefield Logistics Park', lat: 12.9698, lng: 77.75, node_id: 'N08', dispatch_ready: true, stock: { water: 10600, medical_kits: 500, oxygen: 90, rations: 7100 }, max_stock: { water: 14000, medical_kits: 700, oxygen: 120, rations: 9000 } },
      { id: 'HUB-03', name: 'Electronic City Med-Depot', lat: 12.8452, lng: 77.6602, node_id: 'N27', dispatch_ready: true, stock: { water: 6200, medical_kits: 1150, oxygen: 245, rations: 3800 }, max_stock: { water: 8000, medical_kits: 1400, oxygen: 300, rations: 5000 } },
      { id: 'HUB-04', name: 'Yelahanka Cold Storage', lat: 13.1007, lng: 77.5963, node_id: 'N03', dispatch_ready: true, stock: { water: 9200, medical_kits: 440, oxygen: 105, rations: 6500 }, max_stock: { water: 12000, medical_kits: 600, oxygen: 140, rations: 8000 } },
      { id: 'HUB-05', name: 'Yeshwanthpur Grain Terminal', lat: 13.0238, lng: 77.5504, node_id: 'N02', dispatch_ready: true, stock: { water: 10100, medical_kits: 290, oxygen: 58, rations: 12100 }, max_stock: { water: 12000, medical_kits: 400, oxygen: 80, rations: 14000 } },
      { id: 'HUB-06', name: 'Hosur Road Supply Hub', lat: 12.8891, lng: 77.6395, node_id: 'N26', dispatch_ready: true, stock: { water: 8600, medical_kits: 710, oxygen: 155, rations: 5900 }, max_stock: { water: 11000, medical_kits: 900, oxygen: 200, rations: 8000 } },
    ],
    camps: [
      { id: 'CMP-01', name: 'Bellandur Relief Camp', camp_type: 'camp', lat: 12.9279, lng: 77.6762, node_id: 'N15', population: 1450, vulnerable_count: 410, urgency_score: 74, hours_until_stockout: 5.4, stock: { water: 820, medical_kits: 50, oxygen: 10, rations: 610 }, max_stock: { water: 3500, medical_kits: 200, oxygen: 40, rations: 2500 } },
      { id: 'CMP-02', name: 'Koramangala Flood Shelter', camp_type: 'camp', lat: 12.9352, lng: 77.6245, node_id: 'N20', population: 1120, vulnerable_count: 290, urgency_score: 48, hours_until_stockout: 11.2, stock: { water: 1540, medical_kits: 90, oxygen: 18, rations: 1040 }, max_stock: { water: 3000, medical_kits: 180, oxygen: 35, rations: 2200 } },
      { id: 'CMP-03', name: 'Silk Board Trauma Center', camp_type: 'hospital', lat: 12.9177, lng: 77.6238, node_id: 'N19', population: 620, vulnerable_count: 380, urgency_score: 79, hours_until_stockout: 4.3, stock: { water: 1100, medical_kits: 102, oxygen: 22, rations: 650 }, max_stock: { water: 2500, medical_kits: 300, oxygen: 100, rations: 1500 } },
      { id: 'CMP-04', name: 'Indiranagar Community Camp', camp_type: 'camp', lat: 12.9784, lng: 77.6408, node_id: 'N10', population: 840, vulnerable_count: 175, urgency_score: 32, hours_until_stockout: 16.0, stock: { water: 2050, medical_kits: 118, oxygen: 22, rations: 1400 }, max_stock: { water: 2800, medical_kits: 160, oxygen: 30, rations: 2000 } },
      { id: 'CMP-05', name: 'Hebbal Relief Hub', camp_type: 'camp', lat: 13.0354, lng: 77.5988, node_id: 'N04', population: 960, vulnerable_count: 230, urgency_score: 39, hours_until_stockout: 13.5, stock: { water: 1800, medical_kits: 102, oxygen: 20, rations: 1250 }, max_stock: { water: 2800, medical_kits: 170, oxygen: 35, rations: 2000 } },
      { id: 'CMP-06', name: 'Marathahalli Emergency Shelter', camp_type: 'camp', lat: 12.9592, lng: 77.6974, node_id: 'N14', population: 1310, vulnerable_count: 340, urgency_score: 61, hours_until_stockout: 7.8, stock: { water: 1100, medical_kits: 70, oxygen: 14, rations: 790 }, max_stock: { water: 3200, medical_kits: 190, oxygen: 40, rations: 2400 } },
      { id: 'CMP-07', name: 'KR Puram Hospital', camp_type: 'hospital', lat: 13.0012, lng: 77.696, node_id: 'N06', population: 540, vulnerable_count: 310, urgency_score: 58, hours_until_stockout: 7.1, stock: { water: 1260, medical_kits: 124, oxygen: 28, rations: 620 }, max_stock: { water: 2200, medical_kits: 280, oxygen: 90, rations: 1400 } },
      { id: 'CMP-08', name: 'Jayanagar Relief Center', camp_type: 'camp', lat: 12.925, lng: 77.5938, node_id: 'N24', population: 780, vulnerable_count: 160, urgency_score: 26, hours_until_stockout: 18.8, stock: { water: 2180, medical_kits: 138, oxygen: 25, rations: 1580 }, max_stock: { water: 2600, medical_kits: 160, oxygen: 35, rations: 2000 } },
    ],
    fleet: [
      { id: 'TRK-01', name: 'Heavy Flood Truck #01', vehicle_type: 'heavy_truck', lat: 13.0285, lng: 77.5197, status: 'IDLE', assigned_order_id: null, route_coords: [], route_progress: 0, eta_minutes: 0, cargo: { water: 0, medical_kits: 0, oxygen: 0, rations: 0 } },
      { id: 'TRK-02', name: 'Heavy Flood Truck #02', vehicle_type: 'heavy_truck', lat: 12.9698, lng: 77.75, status: 'IN_TRANSIT', assigned_order_id: 'ORD-101', route_coords: [[12.9698, 77.75], [12.9592, 77.6974], [12.9279, 77.6762]], route_progress: 0.25, eta_minutes: 11.4, cargo: { water: 720, medical_kits: 40, oxygen: 12, rations: 480 } },
      { id: 'TRK-03', name: 'Heavy Flood Truck #03', vehicle_type: 'heavy_truck', lat: 12.8891, lng: 77.6395, status: 'IN_TRANSIT', assigned_order_id: 'ORD-102', route_coords: [[12.8891, 77.6395], [12.9177, 77.6238]], route_progress: 0.35, eta_minutes: 8.2, cargo: { water: 540, medical_kits: 55, oxygen: 24, rations: 320 } },
      { id: 'VAN-01', name: 'Rapid Delivery Van #01', vehicle_type: 'rapid_van', lat: 12.8452, lng: 77.6602, status: 'IDLE', assigned_order_id: null, route_coords: [], route_progress: 0, eta_minutes: 0, cargo: { water: 0, medical_kits: 0, oxygen: 0, rations: 0 } },
      { id: 'DRN-01', name: 'Medical Drone #01', vehicle_type: 'drone', lat: 12.8452, lng: 77.6602, status: 'IDLE', assigned_order_id: null, route_coords: [], route_progress: 0, eta_minutes: 0, cargo: { water: 0, medical_kits: 0, oxygen: 0, rations: 0 } },
      { id: 'DRN-02', name: 'Medical Drone #02', vehicle_type: 'drone', lat: 13.1007, lng: 77.5963, status: 'IDLE', assigned_order_id: null, route_coords: [], route_progress: 0, eta_minutes: 0, cargo: { water: 0, medical_kits: 0, oxygen: 0, rations: 0 } },
    ],
    hazards: [],
    orders: [
      {
        id: 'ORD-101',
        order_number: 101,
        hub_id: 'HUB-02',
        hub_name: 'Whitefield Logistics Park',
        camp_id: 'CMP-01',
        camp_name: 'Bellandur Relief Camp',
        vehicle_id: 'TRK-02',
        vehicle_name: 'Heavy Flood Truck #02',
        cargo: { water: 720, medical_kits: 40, oxygen: 12, rations: 480 },
        status: 'IN_TRANSIT',
        priority_score: 82.4,
        requires_human_approval: false,
        human_approved: true,
        eta_minutes: 11.4,
        decision_rationale: 'Dispatched Heavy Flood Truck #02 from Whitefield Logistics Park to Bellandur Relief Camp (Urgency 74/100, 410 vulnerable).',
        tradeoff: { distance_score: 84, flood_risk_score: 88, urgency_score: 74, composite_score: 82.4, eta_minutes: 11.4, distance_km: 6.8, alternatives_considered: 4 },
      },
      {
        id: 'ORD-102',
        order_number: 102,
        hub_id: 'HUB-06',
        hub_name: 'Hosur Road Supply Hub',
        camp_id: 'CMP-03',
        camp_name: 'Silk Board Trauma Center',
        vehicle_id: 'TRK-03',
        vehicle_name: 'Heavy Flood Truck #03',
        cargo: { water: 540, medical_kits: 55, oxygen: 24, rations: 320 },
        status: 'IN_TRANSIT',
        priority_score: 86.1,
        requires_human_approval: false,
        human_approved: true,
        eta_minutes: 8.2,
        decision_rationale: 'Dispatched Heavy Flood Truck #03 from Hosur Road Supply Hub to Silk Board Trauma Center (Urgency 79/100, 380 vulnerable).',
        tradeoff: { distance_score: 91, flood_risk_score: 89, urgency_score: 79, composite_score: 86.1, eta_minutes: 8.2, distance_km: 4.1, alternatives_considered: 3 },
      },
    ],
    agent_feed: [
      { id: 'f1', agent: 'SENTINEL', message: 'Bengaluru telemetry online. Monitoring 28 intersections & Open-Meteo rainfall feed.', severity: 'INFO', timestamp: nowTime() },
      { id: 'f2', agent: 'INVENTORY', message: '6 regional hubs scanned. Reserve thresholds locked at 15%. Ready for dispatch.', severity: 'INFO', timestamp: nowTime() },
      { id: 'f3', agent: 'COMMANDER', message: 'AEGIS-FLOW Autonomous Orchestrator active (EDGE SIMULATION).', severity: 'SUCCESS', timestamp: nowTime() },
    ],
    weather: { location: 'Bengaluru, IN', temperature_c: 24.2, precipitation_mm: 13.8, wind_speed_kmh: 26.5, condition: 'Heavy Monsoon Showers' },
    kpi: {
      active_disasters: 0,
      people_served: 1420,
      avg_delivery_eta_min: 9.8,
      static_baseline_eta_min: 22.4,
      min_stock_runway_hrs: 4.3,
      stockouts_prevented: 2,
      fleet_utilization_pct: 33.3,
      hours_saved: 14.5,
      ai_mode: 'EDGE_SIMULATION',
    },
  };
}

export function stepLocalState(prev) {
  let peopleDelta = 0;
  let hoursDelta = 0;
  let stockoutsDelta = 0;

  const fleet = prev.fleet.map((v) => {
    if ((v.status !== 'IN_TRANSIT' && v.status !== 'REROUTED') || v.route_coords.length <= 1) {
      return v;
    }
    let route_progress = v.route_progress + 0.08;
    if (route_progress >= 1) {
      route_progress = 0.05;
      peopleDelta += 120;
      hoursDelta += 0.6;
      stockoutsDelta += 1;
    } else {
      route_progress = +route_progress.toFixed(2);
    }
    const segs = v.route_coords.length - 1;
    const scaled = route_progress * segs;
    const idx = Math.min(segs - 1, Math.floor(scaled));
    const t = scaled - idx;
    const lat = +(v.route_coords[idx][0] + (v.route_coords[idx + 1][0] - v.route_coords[idx][0]) * t).toFixed(6);
    const lng = +(v.route_coords[idx][1] + (v.route_coords[idx + 1][1] - v.route_coords[idx][1]) * t).toFixed(6);
    return { ...v, route_progress, lat, lng };
  });

  if (peopleDelta === 0) {
    return { ...prev, fleet };
  }
  return {
    ...prev,
    fleet,
    kpi: {
      ...prev.kpi,
      people_served: prev.kpi.people_served + peopleDelta,
      hours_saved: +(prev.kpi.hours_saved + hoursDelta).toFixed(1),
      stockouts_prevented: prev.kpi.stockouts_prevented + stockoutsDelta,
    },
  };
}

export function applyLocalEvent(prev, eventType) {
  if (eventType === 'reset') return createInitialLocalState();
  const next = structuredClone(prev);
  const ts = nowTime();

  if (eventType === 'flash_flood_bellandur') {
    next.hazards.push({
      id: `HZ-${next.hazards.length + 1}`,
      name: 'Bellandur / Silk Board Flood Basin',
      hazard_type: 'FLASH_FLOOD',
      severity: 'CRITICAL',
      center_lat: 12.9245,
      center_lng: 77.6705,
      radius_m: 1750,
      polygon: makePolygon(12.9245, 77.6705, 1750),
    });
    next.edges.forEach((e) => {
      if (['E14', 'E15', 'E18'].includes(e.id)) e.status = 'BLOCKED';
    });
    const trk = next.fleet.find((v) => v.id === 'TRK-02');
    if (trk) {
      trk.status = 'REROUTED';
      trk.route_coords = [[12.9698, 77.75], [12.9102, 77.6844], [12.9279, 77.6762]];
      trk.route_progress = 0.2;
      trk.eta_minutes = 15.2;
    }
    next.agent_feed.push(
      { id: `${Date.now()}1`, agent: 'SENTINEL', message: 'Flash Flood detected at Bellandur Basin. Marking E14, E15, E18 BLOCKED.', severity: 'CRITICAL', timestamp: ts },
      { id: `${Date.now()}2`, agent: 'ROUTE', message: 'Rerouting Heavy Flood Truck #02 via Sarjapur Rd safe detour (+3.8m ETA).', severity: 'WARNING', timestamp: ts }
    );
  } else if (eventType === 'bridge_collapse_orr') {
    next.hazards.push({
      id: `HZ-${next.hazards.length + 1}`,
      name: 'Outer Ring Road Flyover Collapse',
      hazard_type: 'INFRASTRUCTURE_COLLAPSE',
      severity: 'CRITICAL',
      center_lat: 12.942,
      center_lng: 77.686,
      radius_m: 1500,
      polygon: makePolygon(12.942, 77.686, 1500),
    });
    next.edges.forEach((e) => {
      if (['E12', 'E16'].includes(e.id)) e.status = 'BLOCKED';
    });
    next.agent_feed.push({ id: `${Date.now()}3`, agent: 'SENTINEL', message: 'Infrastructure Collapse on ORR (Iblur–Marathahalli). Marking E12, E16 BLOCKED.', severity: 'CRITICAL', timestamp: ts });
  } else if (eventType === 'hospital_oxygen_sos') {
    const drn = next.fleet.find((v) => v.id === 'DRN-01');
    if (drn) {
      drn.status = 'IN_TRANSIT';
      drn.assigned_order_id = 'ORD-103';
      drn.route_coords = [[12.8452, 77.6602], [12.885, 77.642], [12.9177, 77.6238]];
      drn.route_progress = 0.15;
      drn.eta_minutes = 6.5;
      drn.cargo = { water: 0, medical_kits: 20, oxygen: 20, rations: 0 };
    }
    next.orders.unshift({
      id: 'ORD-103',
      order_number: 103,
      hub_id: 'HUB-03',
      hub_name: 'Electronic City Med-Depot',
      camp_id: 'CMP-03',
      camp_name: 'Silk Board Trauma Center',
      vehicle_id: 'DRN-01',
      vehicle_name: 'Medical Drone #01',
      cargo: { water: 0, medical_kits: 20, oxygen: 20, rations: 0 },
      status: 'PENDING_APPROVAL',
      priority_score: 94.5,
      requires_human_approval: true,
      human_approved: false,
      eta_minutes: 6.5,
      decision_rationale: 'Aerial Medical Drone #01 authorized for Silk Board Trauma Center O2 SOS (Urgency 94/100).',
      tradeoff: { distance_score: 95, flood_risk_score: 96, urgency_score: 94, composite_score: 94.5, eta_minutes: 6.5, distance_km: 8.9, alternatives_considered: 3 },
    });
    next.agent_feed.push(
      { id: `${Date.now()}4`, agent: 'TRIAGE', message: 'SOS SPIKE: Silk Board Trauma Center Oxygen dropped below 15%!', severity: 'CRITICAL', timestamp: ts },
      { id: `${Date.now()}5`, agent: 'COMMANDER', message: 'Order #103 flagged for Human Approval: Medical Drone #01 aerial bypass.', severity: 'WARNING', timestamp: ts }
    );
  }

  next.kpi.active_disasters = next.hazards.length;
  next.kpi.static_baseline_eta_min = +(next.kpi.avg_delivery_eta_min + 11.5 + next.hazards.length * 14).toFixed(1);
  next.kpi.fleet_utilization_pct = +((next.fleet.filter((v) => v.status !== 'IDLE').length / next.fleet.length) * 100).toFixed(1);
  return next;
}

export function applyLocalSOS(prev, message) {
  const next = structuredClone(prev);
  const ts = nowTime();
  const isHospital = /o2|oxygen|hospital|victoria|trauma/i.test(message);
  const sosName = isHospital ? 'Victoria Hospital Trauma Ward' : 'Bellandur Lake SOS Sector';
  const lat = isHospital ? 12.9635 : 12.931;
  const lng = isHospital ? 77.5739 : 77.6745;

  next.camps.push({
    id: `SOS-${next.camps.length + 1}`,
    name: sosName,
    camp_type: isHospital ? 'hospital' : 'sos',
    lat,
    lng,
    population: 450,
    vulnerable_count: 160,
    urgency_score: 94,
    hours_until_stockout: 0.8,
    stock: { water: 40, medical_kits: 4, oxygen: 2, rations: 30 },
    max_stock: { water: 1000, medical_kits: 100, oxygen: 50, rations: 600 },
  });

  const van = next.fleet.find((v) => v.status === 'IDLE');
  if (van) {
    van.status = 'IN_TRANSIT';
    van.assigned_order_id = `ORD-${104 + next.orders.length}`;
    van.route_coords = [[van.lat, van.lng], [lat, lng]];
    van.route_progress = 0.1;
    van.eta_minutes = 9.4;
    van.cargo = { water: 400, medical_kits: 25, oxygen: 15, rations: 200 };
    next.orders.unshift({
      id: van.assigned_order_id,
      order_number: 104 + next.orders.length,
      hub_id: 'HUB-01',
      hub_name: 'Peenya Industrial Warehouse',
      camp_id: `SOS-${next.camps.length}`,
      camp_name: sosName,
      vehicle_id: van.id,
      vehicle_name: van.name,
      cargo: van.cargo,
      status: 'IN_TRANSIT',
      priority_score: 94,
      requires_human_approval: false,
      human_approved: true,
      eta_minutes: 9.4,
      decision_rationale: `Immediate SOS dispatch of ${van.name} to ${sosName}.`,
      tradeoff: { distance_score: 88, flood_risk_score: 90, urgency_score: 94, composite_score: 90.8, eta_minutes: 9.4, distance_km: 7.2, alternatives_considered: 3 },
    });
  }

  next.agent_feed.push(
    { id: `${Date.now()}s1`, agent: 'TRIAGE', message: `LIVE FIELD SOS: ${sosName} (Urgency 94/100). Dispatching nearest unit!`, severity: 'CRITICAL', timestamp: ts },
    { id: `${Date.now()}s2`, agent: 'COMMANDER', message: `Autonomous SOS dispatch approved for ${sosName}.`, severity: 'SUCCESS', timestamp: ts }
  );
  return next;
}
