from __future__ import annotations

import asyncio
import logging
import math
import uuid
from typing import Any, Callable, Coroutine, Dict, List, Optional, Tuple

from models import (
    AgentMessage,
    AgentName,
    AgentThoughtDB,
    DispatchOrder,
    FleetUnit,
    HazardZone,
    KPIMetrics,
    OrderLogDB,
    OrderStatus,
    ReliefCamp,
    RoadEdge,
    RoadNode,
    StockLevels,
    SupplyHub,
    VehicleStatus,
    VehicleType,
    WeatherSnapshot,
    init_db,
)
from seed_data import (
    build_road_network,
    build_seed_camps,
    build_seed_fleet,
    build_seed_hubs,
)
from graph_engine import GraphEngine, fetch_bengaluru_weather
from agents import MultiAgentOrchestrator, now_iso


logger = logging.getLogger("aegis_flow.simulation")


def make_circle_polygon(lat: float, lng: float, radius_m: float, points: int = 20) -> List[List[float]]:
    coords: List[List[float]] = []
    d_lat = radius_m / 111320.0
    d_lng = radius_m / (111320.0 * math.cos(math.radians(lat)))
    for i in range(points):
        angle = 2 * math.pi * i / points
        coords.append([round(lat + d_lat * math.sin(angle), 6), round(lng + d_lng * math.cos(angle), 6)])
    return coords


def interpolate_along_polyline(coords: List[List[float]], progress: float) -> Tuple[float, float]:
    if not coords:
        return 12.9716, 77.5946
    if len(coords) == 1 or progress <= 0.0:
        return coords[0][0], coords[0][1]
    if progress >= 1.0:
        return coords[-1][0], coords[-1][1]

    seg_count = len(coords) - 1
    scaled = progress * seg_count
    idx = min(seg_count - 1, int(scaled))
    local_t = scaled - idx
    lat = coords[idx][0] + (coords[idx + 1][0] - coords[idx][0]) * local_t
    lng = coords[idx][1] + (coords[idx + 1][1] - coords[idx][1]) * local_t
    return round(lat, 6), round(lng, 6)


class SimulationEngine:
    """Manages EmergencyState, 2s background loop, scenario injection, and WebSocket broadcasts."""

    def __init__(self, database_url: str = "sqlite:///./aegis_flow.db") -> None:
        self.SessionLocal = init_db(database_url)
        self.orchestrator = MultiAgentOrchestrator()
        self.nodes: Dict[str, RoadNode] = {}
        self.edges: List[RoadEdge] = []
        self.graph_engine: Optional[GraphEngine] = None
        self.hubs: List[SupplyHub] = []
        self.camps: List[ReliefCamp] = []
        self.fleet: List[FleetUnit] = []
        self.hazards: List[HazardZone] = []
        self.orders: List[DispatchOrder] = []
        self.agent_feed: List[AgentMessage] = []
        self.weather: WeatherSnapshot = WeatherSnapshot()
        self.kpi: KPIMetrics = KPIMetrics(ai_mode=self.orchestrator.ai_mode)
        self.order_counter: int = 100
        self.tick_count: int = 0
        self._running: bool = False
        self._task: Optional[asyncio.Task] = None
        self._ws_listeners: List[Callable[[Dict[str, Any]], Coroutine[Any, Any, None]]] = []
        self.reset_state()

    def register_ws_callback(self, cb: Callable[[Dict[str, Any]], Coroutine[Any, Any, None]]) -> None:
        self._ws_listeners.append(cb)

    def unregister_ws_callback(self, cb: Callable[[Dict[str, Any]], Coroutine[Any, Any, None]]) -> None:
        if cb in self._ws_listeners:
            self._ws_listeners.remove(cb)

    async def broadcast(self, event_name: str = "state_update", extra: Optional[Dict[str, Any]] = None) -> None:
        if not self._ws_listeners:
            return
        payload = {
            "type": event_name,
            "state": self.get_state_dict(),
        }
        if extra:
            payload.update(extra)
        dead: List[Any] = []
        for cb in list(self._ws_listeners):
            try:
                await cb(payload)
            except Exception:
                dead.append(cb)
        for cb in dead:
            self.unregister_ws_callback(cb)

    def reset_state(self) -> None:
        self.nodes, self.edges = build_road_network()
        self.graph_engine = GraphEngine(self.nodes, self.edges)
        self.hubs = build_seed_hubs()
        self.camps = build_seed_camps()
        self.fleet = build_seed_fleet()
        self.hazards = []
        self.orders = []
        self.order_counter = 100
        self.tick_count = 0
        self.kpi = KPIMetrics(
            active_disasters=0,
            people_served=1420,
            avg_delivery_eta_min=16.5,
            static_baseline_eta_min=26.8,
            min_stock_runway_hrs=5.2,
            stockouts_prevented=2,
            fleet_utilization_pct=0.0,
            hours_saved=14.5,
            orders_completed=0,
            ai_mode=self.orchestrator.ai_mode,
        )
        self.agent_feed = [
            AgentMessage(
                id=str(uuid.uuid4())[:8],
                agent=AgentName.SENTINEL,
                message="Bengaluru telemetry online. Monitoring 28 intersections & Open-Meteo rainfall feed.",
                severity="INFO",
                timestamp=now_iso(),
            ),
            AgentMessage(
                id=str(uuid.uuid4())[:8],
                agent=AgentName.INVENTORY,
                message="6 regional hubs scanned. Reserve thresholds locked at 15%. Ready for dispatch.",
                severity="INFO",
                timestamp=now_iso(),
            ),
            AgentMessage(
                id=str(uuid.uuid4())[:8],
                agent=AgentName.COMMANDER,
                message=f"AEGIS-FLOW Autonomous Orchestrator active ({self.orchestrator.ai_mode}).",
                severity="SUCCESS",
                timestamp=now_iso(),
            ),
        ]

    def _append_messages(self, msgs: List[AgentMessage]) -> None:
        if not msgs:
            return
        self.agent_feed.extend(msgs)
        if len(self.agent_feed) > 80:
            self.agent_feed = self.agent_feed[-80:]
        try:
            db = self.SessionLocal()
            for m in msgs:
                db.add(AgentThoughtDB(id=m.id, agent=m.agent.value, message=m.message, severity=m.severity))
            db.commit()
            db.close()
        except Exception as exc:
            logger.warning("Failed to persist agent thoughts: %s", exc)

    def _persist_order(self, order: DispatchOrder) -> None:
        try:
            db = self.SessionLocal()
            existing = db.query(OrderLogDB).filter(OrderLogDB.id == order.id).first()
            if existing:
                existing.status = order.status.value
                existing.human_approved = order.human_approved
                existing.decision_rationale = order.decision_rationale
            else:
                db.add(
                    OrderLogDB(
                        id=order.id,
                        order_number=order.order_number,
                        hub_id=order.hub_id,
                        camp_id=order.camp_id,
                        vehicle_id=order.vehicle_id,
                        status=order.status.value,
                        priority_score=order.priority_score,
                        requires_human_approval=order.requires_human_approval,
                        human_approved=order.human_approved,
                        decision_rationale=order.decision_rationale,
                        cargo_json=order.cargo.model_dump_json(),
                    )
                )
            db.commit()
            db.close()
        except Exception as exc:
            logger.warning("Failed to persist dispatch order: %s", exc)

    def get_state_dict(self) -> Dict[str, Any]:
        return {
            "nodes": [n.model_dump() for n in self.nodes.values()],
            "edges": [e.model_dump() for e in self.edges],
            "hubs": [h.model_dump() for h in self.hubs],
            "camps": [c.model_dump() for c in self.camps],
            "fleet": [f.model_dump() for f in self.fleet],
            "hazards": [hz.model_dump() for hz in self.hazards],
            "orders": [o.model_dump() for o in reversed(self.orders[-30:])],
            "agent_feed": [m.model_dump() for m in self.agent_feed[-45:]],
            "weather": self.weather.model_dump(),
            "kpi": self.kpi.model_dump(),
        }

    async def start(self) -> None:
        if self._running:
            return
        self._running = True
        self.weather = await fetch_bengaluru_weather()
        await self._dispatch_cycle(max_dispatches=2)
        self._task = asyncio.create_task(self._loop())

    async def stop(self) -> None:
        self._running = False
        if self._task:
            self._task.cancel()
            try:
                await self._task
            except asyncio.CancelledError:
                pass

    async def _loop(self) -> None:
        while self._running:
            try:
                await asyncio.sleep(2.0)
                await self.step_simulation()
            except asyncio.CancelledError:
                break
            except Exception as exc:
                logger.exception("Simulation loop tick error: %s", exc)

    async def step_simulation(self) -> None:
        self.tick_count += 1
        assert self.graph_engine is not None

        # 1. Deplete camp supplies slightly every tick
        for camp in self.camps:
            camp.stock.water = max(0, camp.stock.water - camp.burn_rate_per_tick.water)
            camp.stock.medical_kits = max(0, camp.stock.medical_kits - camp.burn_rate_per_tick.medical_kits)
            camp.stock.oxygen = max(0, camp.stock.oxygen - camp.burn_rate_per_tick.oxygen)
            camp.stock.rations = max(0, camp.stock.rations - camp.burn_rate_per_tick.rations)

        # 2. Advance moving vehicles along their route polylines
        for vehicle in self.fleet:
            if vehicle.status in (VehicleStatus.IN_TRANSIT, VehicleStatus.REROUTED) and vehicle.route_coords:
                # Advance based on speed (tuned for crisp live visual movement)
                step_delta = 0.085 if vehicle.vehicle_type == VehicleType.MEDICAL_DRONE else (
                    0.065 if vehicle.vehicle_type == VehicleType.RAPID_VAN else 0.05
                )
                vehicle.route_progress = min(1.0, round(vehicle.route_progress + step_delta, 3))
                lat, lng = interpolate_along_polyline(vehicle.route_coords, vehicle.route_progress)
                vehicle.lat = lat
                vehicle.lng = lng
                vehicle.eta_minutes = max(0.0, round(vehicle.eta_minutes * (1.0 - step_delta), 1))

                if vehicle.route_progress >= 1.0:
                    await self._complete_delivery(vehicle)

        # 3. Every 3 ticks (~6s), refresh triage & dispatch idle units to urgent camps
        if self.tick_count % 3 == 0:
            await self._dispatch_cycle(max_dispatches=1)
        else:
            _, triage_msgs = self.orchestrator.run_triage(self.camps, self.orders)
            # Only log periodic critical triage alerts sparingly
            if self.tick_count % 6 == 0 and triage_msgs:
                self._append_messages(triage_msgs)

        # 4. Refresh KPIs
        self._update_kpis()
        await self.broadcast("state_update")

    async def _complete_delivery(self, vehicle: FleetUnit) -> None:
        order = next((o for o in self.orders if o.id == vehicle.assigned_order_id), None)
        if order:
            camp = next((c for c in self.camps if c.id == order.camp_id), None)
            if camp:
                camp.stock.water = min(camp.max_stock.water, camp.stock.water + order.cargo.water)
                camp.stock.medical_kits = min(camp.max_stock.medical_kits, camp.stock.medical_kits + order.cargo.medical_kits)
                camp.stock.oxygen = min(camp.max_stock.oxygen, camp.stock.oxygen + order.cargo.oxygen)
                camp.stock.rations = min(camp.max_stock.rations, camp.stock.rations + order.cargo.rations)
                served_add = min(camp.population, max(45, (order.cargo.water + order.cargo.rations) // 6 + order.cargo.oxygen * 8))
                camp.served_total += served_add
                self.kpi.people_served += served_add
                self.kpi.hours_saved = round(self.kpi.hours_saved + 1.4, 1)
                self.kpi.orders_completed += 1
                vehicle.current_node_id = camp.node_id

            order.status = OrderStatus.DELIVERED
            order.updated_at = now_iso()
            self._persist_order(order)
            self._append_messages([
                AgentMessage(
                    id=str(uuid.uuid4())[:8],
                    agent=AgentName.COMMANDER,
                    message=f"Order #{order.order_number} DELIVERED to {order.camp_name} by {vehicle.name}.",
                    severity="SUCCESS",
                    timestamp=now_iso(),
                )
            ])

        # Reset vehicle to IDLE at current location (ready for next assignment or return)
        vehicle.status = VehicleStatus.IDLE
        vehicle.assigned_order_id = None
        vehicle.route_coords = []
        vehicle.route_progress = 0.0
        vehicle.eta_minutes = 0.0
        vehicle.cargo = StockLevels()

    async def _dispatch_cycle(self, max_dispatches: int = 1) -> None:
        assert self.graph_engine is not None
        ready_hubs, inv_msgs = self.orchestrator.run_inventory(self.hubs)
        self._append_messages(inv_msgs)

        ranked_camps, triage_msgs = self.orchestrator.run_triage(self.camps, self.orders)
        self._append_messages(triage_msgs)

        idle_fleet = [v for v in self.fleet if v.status == VehicleStatus.IDLE]
        dispatched = 0

        for camp in ranked_camps:
            if dispatched >= max_dispatches or not idle_fleet:
                break
            if camp.urgency_score < 32.0:
                continue
            # Avoid duplicate active order for same camp unless critical
            already_served = any(
                o.camp_id == camp.id and o.status in (OrderStatus.IN_TRANSIT, OrderStatus.REROUTED, OrderStatus.PENDING_APPROVAL)
                for o in self.orders
            )
            if already_served and camp.urgency_score < 85.0:
                continue

            match = self.orchestrator.run_route_and_match(self.graph_engine, camp, ready_hubs, idle_fleet)
            if not match:
                continue

            hub, vehicle, route, cargo, tradeoff = match
            self.order_counter += 1
            order, cmd_msgs = await self.orchestrator.run_commander_dispatch(
                self.graph_engine,
                camp,
                hub,
                vehicle,
                route,
                cargo,
                tradeoff,
                self.order_counter,
                self.hazards,
            )

            # Deduct from hub stock
            hub.stock.water = max(0, hub.stock.water - cargo.water)
            hub.stock.medical_kits = max(0, hub.stock.medical_kits - cargo.medical_kits)
            hub.stock.oxygen = max(0, hub.stock.oxygen - cargo.oxygen)
            hub.stock.rations = max(0, hub.stock.rations - cargo.rations)

            # Assign to vehicle
            vehicle.assigned_order_id = order.id
            vehicle.route_coords = route["coords"]
            vehicle.route_progress = 0.0
            vehicle.eta_minutes = route["eta_minutes"]
            vehicle.cargo = cargo
            vehicle.status = VehicleStatus.LOADING if order.requires_human_approval else VehicleStatus.IN_TRANSIT

            self.orders.append(order)
            self._persist_order(order)
            self._append_messages(cmd_msgs)
            idle_fleet.remove(vehicle)
            dispatched += 1

    async def _reroute_affected_vehicles(self) -> None:
        assert self.graph_engine is not None
        for vehicle in self.fleet:
            if vehicle.status not in (VehicleStatus.IN_TRANSIT, VehicleStatus.REROUTED) or not vehicle.assigned_order_id:
                continue
            if self.graph_engine.is_route_blocked(vehicle.route_coords, self.hazards, vehicle):
                order = next((o for o in self.orders if o.id == vehicle.assigned_order_id), None)
                if not order:
                    continue
                camp = next((c for c in self.camps if c.id == order.camp_id), None)
                if not camp:
                    continue

                # Find nearest node to vehicle's current coordinates
                nearest_node = min(
                    self.nodes.values(),
                    key=lambda n: (n.lat - vehicle.lat) ** 2 + (n.lng - vehicle.lng) ** 2,
                )
                new_route = self.graph_engine.find_safe_route(
                    nearest_node.id,
                    camp.node_id,
                    vehicle,
                    start_coords=(vehicle.lat, vehicle.lng),
                )
                if new_route:
                    old_eta = vehicle.eta_minutes
                    vehicle.route_coords = new_route["coords"]
                    vehicle.route_progress = 0.0
                    vehicle.eta_minutes = new_route["eta_minutes"]
                    vehicle.status = VehicleStatus.REROUTED
                    order.status = OrderStatus.REROUTED
                    order.reroute_count += 1
                    order.eta_minutes = new_route["eta_minutes"]
                    order.updated_at = now_iso()
                    self._persist_order(order)
                    delta = max(2.0, round(new_route["eta_minutes"] - old_eta, 1))
                    self._append_messages([
                        AgentMessage(
                            id=str(uuid.uuid4())[:8],
                            agent=AgentName.ROUTE,
                            message=f"Rerouting {vehicle.name} around hazard zone via safe detour (+{delta} mins ETA).",
                            severity="WARNING",
                            timestamp=now_iso(),
                        )
                    ])

    async def inject_event(self, event_type: str) -> Dict[str, Any]:
        assert self.graph_engine is not None

        if event_type == "reset":
            self.reset_state()
            await self._dispatch_cycle(max_dispatches=2)
            self._update_kpis()
            await self.broadcast("state_update")
            return {"status": "reset", "message": "Simulation reset to baseline Bengaluru state."}

        if event_type == "flash_flood_bellandur":
            hz = HazardZone(
                id=f"HZ-{len(self.hazards)+1}",
                name="Bellandur / Silk Board Flood Basin",
                hazard_type="FLASH_FLOOD",
                severity="CRITICAL",
                center_lat=12.9245,
                center_lng=77.6705,
                radius_m=1750,
                polygon=make_circle_polygon(12.9245, 77.6705, 1750),
                affected_edges=["E14", "E15", "E18"],
                created_at=now_iso(),
            )
            self.hazards.append(hz)
            _, sentinel_msgs = self.orchestrator.run_sentinel(self.graph_engine, self.hazards, trigger_label="Bellandur")
            self._append_messages(sentinel_msgs)
            # Boost Bellandur camp urgency
            for c in self.camps:
                if c.id in ("CMP-01", "CMP-03"):
                    c.stock.water = max(120, int(c.stock.water * 0.55))
            await self._reroute_affected_vehicles()
            await self._dispatch_cycle(max_dispatches=2)

        elif event_type == "bridge_collapse_orr":
            hz = HazardZone(
                id=f"HZ-{len(self.hazards)+1}",
                name="Outer Ring Road Flyover (Iblur–Marathahalli)",
                hazard_type="INFRASTRUCTURE_COLLAPSE",
                severity="CRITICAL",
                center_lat=12.9420,
                center_lng=77.6860,
                radius_m=1500,
                polygon=make_circle_polygon(12.9420, 77.6860, 1500),
                affected_edges=["E12", "E14", "E16"],
                created_at=now_iso(),
            )
            self.hazards.append(hz)
            _, sentinel_msgs = self.orchestrator.run_sentinel(self.graph_engine, self.hazards, trigger_label="ORR")
            self._append_messages(sentinel_msgs)
            await self._reroute_affected_vehicles()
            await self._dispatch_cycle(max_dispatches=2)

        elif event_type == "hospital_oxygen_sos":
            for c in self.camps:
                if c.camp_type == "hospital":
                    c.stock.oxygen = max(4, int(c.max_stock.oxygen * 0.14))
                    c.stock.medical_kits = max(15, int(c.max_stock.medical_kits * 0.22))
            self._append_messages([
                AgentMessage(
                    id=str(uuid.uuid4())[:8],
                    agent=AgentName.TRIAGE,
                    message="SOS SPIKE: Silk Board Trauma Center & KR Puram Hospital Oxygen dropped below 15%!",
                    severity="CRITICAL",
                    timestamp=now_iso(),
                )
            ])
            await self._dispatch_cycle(max_dispatches=2)

        self._update_kpis()
        await self.broadcast("state_update")
        return {"status": "injected", "event_type": event_type}

    async def handle_sos_text(self, message: str) -> Dict[str, Any]:
        parsed = await self.orchestrator.parse_sos_text(message, self.nodes)
        sos_id = f"SOS-{len([c for c in self.camps if c.id.startswith('SOS-')])+1}"
        new_camp = ReliefCamp(
            id=sos_id,
            name=parsed["name"],
            camp_type=parsed["camp_type"],
            lat=parsed["lat"],
            lng=parsed["lng"],
            node_id=parsed["node_id"],
            population=parsed["population"],
            vulnerable_count=max(40, int(parsed["population"] * 0.35)),
            stock=StockLevels(water=40, medical_kits=4, oxygen=2, rations=30),
            max_stock=StockLevels(
                water=max(800, parsed["water_need"] * 2),
                medical_kits=max(120, parsed["med_need"] * 2),
                oxygen=max(60, parsed["oxy_need"] * 2),
                rations=max(600, parsed["rat_need"] * 2),
            ),
            burn_rate_per_tick=StockLevels(water=12, medical_kits=2, oxygen=1, rations=8),
            urgency_score=parsed["urgency_score"],
            hours_until_stockout=0.8,
        )
        self.camps.append(new_camp)
        self._append_messages([
            AgentMessage(
                id=str(uuid.uuid4())[:8],
                agent=AgentName.TRIAGE,
                message=(
                    f"LIVE FIELD SOS [{sos_id}]: {new_camp.name} ({new_camp.population} affected, "
                    f"Urgency {int(new_camp.urgency_score)}/100). Initiating immediate multi-agent dispatch!"
                ),
                severity="CRITICAL",
                timestamp=now_iso(),
                metadata={"camp_id": sos_id},
            )
        ])
        await self._dispatch_cycle(max_dispatches=2)
        self._update_kpis()
        await self.broadcast("state_update")
        return {"status": "dispatched", "sos_camp": new_camp.model_dump()}

    async def handle_order_override(self, order_id: str, action: str, notes: Optional[str] = None) -> Optional[DispatchOrder]:
        order = next((o for o in self.orders if o.id == order_id), None)
        if not order:
            return None
        vehicle = next((v for v in self.fleet if v.id == order.vehicle_id), None)

        if action == "approve":
            order.human_approved = True
            order.requires_human_approval = False
            if order.status == OrderStatus.PENDING_APPROVAL:
                order.status = OrderStatus.IN_TRANSIT
            if vehicle and vehicle.status == VehicleStatus.LOADING:
                vehicle.status = VehicleStatus.IN_TRANSIT
            msg = f"Human Operator APPROVED Order #{order.order_number} ({order.vehicle_name} -> {order.camp_name})."
        else:
            order.status = OrderStatus.OVERRIDDEN
            order.requires_human_approval = False
            if vehicle:
                vehicle.status = VehicleStatus.IDLE
                vehicle.assigned_order_id = None
                vehicle.route_coords = []
                vehicle.route_progress = 0.0
            msg = f"Human Operator OVERRODE Order #{order.order_number}. {notes or 'Vehicle recalled to standby.'}"

        order.updated_at = now_iso()
        self._persist_order(order)
        self._append_messages([
            AgentMessage(
                id=str(uuid.uuid4())[:8],
                agent=AgentName.COMMANDER,
                message=msg,
                severity="SUCCESS" if action == "approve" else "WARNING",
                timestamp=now_iso(),
            )
        ])
        self._update_kpis()
        await self.broadcast("state_update")
        return order

    def _update_kpis(self) -> None:
        active_vehicles = [
            v for v in self.fleet if v.status in (VehicleStatus.IN_TRANSIT, VehicleStatus.REROUTED, VehicleStatus.LOADING)
        ]
        util = round((len(active_vehicles) / max(1, len(self.fleet))) * 100.0, 1)
        etas = [v.eta_minutes for v in active_vehicles if v.eta_minutes > 0]
        avg_eta = round(sum(etas) / len(etas), 1) if etas else 14.2

        # Static baseline suffers heavy penalties from active disasters (no dynamic rerouting / no drone bypass)
        disaster_penalty = len(self.hazards) * 14.5
        rerouted_bonus = sum(1 for v in active_vehicles if v.status == VehicleStatus.REROUTED) * 4.2
        static_eta = round(avg_eta + 9.5 + disaster_penalty + rerouted_bonus, 1)

        min_runway = min((c.hours_until_stockout for c in self.camps), default=5.0)
        critical_saved = sum(1 for o in self.orders if o.status == OrderStatus.DELIVERED) + (
            1 if any(v.vehicle_type == VehicleType.MEDICAL_DRONE and v.status != VehicleStatus.IDLE for v in self.fleet) else 0
        )

        self.kpi.active_disasters = len(self.hazards)
        self.kpi.fleet_utilization_pct = util
        self.kpi.avg_delivery_eta_min = avg_eta
        self.kpi.static_baseline_eta_min = static_eta
        self.kpi.min_stock_runway_hrs = round(min_runway, 1)
        self.kpi.stockouts_prevented = 2 + critical_saved
        self.kpi.ai_mode = self.orchestrator.ai_mode
