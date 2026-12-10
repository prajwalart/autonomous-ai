from __future__ import annotations

import json
import logging
import os
import re
import uuid
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Tuple

from models import (
    AgentMessage,
    AgentName,
    DispatchOrder,
    FleetUnit,
    HazardZone,
    OrderStatus,
    ReliefCamp,
    StockLevels,
    SupplyHub,
    TradeoffScore,
    VehicleType,
)
from graph_engine import GraphEngine


logger = logging.getLogger("aegis_flow.agents")


def now_iso() -> str:
    return datetime.now(timezone.utc).strftime("%H:%M:%S")


class MultiAgentOrchestrator:
    """Event-driven 5-agent pipeline with optional Gemini 2.5 Flash reasoning + deterministic fallback."""

    def __init__(self) -> None:
        self.api_key = os.getenv("GEMINI_API_KEY", "").strip()
        self.gemini_client = None
        self.ai_mode = "DETERMINISTIC_FALLBACK"
        if self.api_key:
            try:
                from google import genai
                self.gemini_client = genai.Client(api_key=self.api_key)
                self.ai_mode = "GEMINI_2.5_FLASH"
            except Exception:
                self.gemini_client = None
                self.ai_mode = "DETERMINISTIC_FALLBACK"

    async def _gemini_rationale(self, prompt: str) -> Optional[Dict[str, Any]]:
        if not self.gemini_client:
            return None
        try:
            response = await self.gemini_client.aio.models.generate_content(
                model="gemini-2.5-flash",
                contents=prompt,
                config={"response_mime_type": "application/json"},
            )
            if response and response.text:
                return json.loads(response.text)
        except Exception as exc:
            logger.warning("Gemini API call failed, using deterministic fallback: %s", exc)
            return None
        return None

    async def parse_sos_text(self, message: str, nodes: Dict[str, Any]) -> Dict[str, Any]:
        """Parse free-text field responder SOS using Gemini 2.5 Flash or deterministic landmark/SKU fallback."""
        sanitized = re.sub(r"[<>\x00-\x1f\x7f]", "", message).strip()
        text_lower = sanitized.lower()

        # Deterministic landmark lookup around Bengaluru
        landmarks = [
            ("victoria hospital", "Victoria Hospital Trauma Ward", 12.9635, 77.5739, "N12", "hospital", 96.0),
            ("bellandur", "Bellandur Lake SOS Sector", 12.9310, 77.6745, "N15", "sos", 92.0),
            ("silk board", "Silk Board Stranded Zone", 12.9177, 77.6238, "N19", "sos", 90.0),
            ("koramangala", "Koramangala SOS Sector", 12.9352, 77.6245, "N20", "sos", 86.0),
            ("marathahalli", "Marathahalli SOS Sector", 12.9592, 77.6974, "N14", "sos", 88.0),
            ("whitefield", "Whitefield SOS Sector", 12.9698, 77.7500, "N08", "sos", 84.0),
            ("kr puram", "KR Puram SOS Sector", 13.0012, 77.6960, "N06", "hospital", 89.0),
            ("hebbal", "Hebbal SOS Sector", 13.0354, 77.5988, "N04", "sos", 82.0),
            ("indiranagar", "Indiranagar SOS Sector", 12.9784, 77.6408, "N10", "sos", 83.0),
            ("jayanagar", "Jayanagar SOS Sector", 12.9250, 77.5938, "N24", "sos", 80.0),
        ]

        nums = [int(n) for n in re.findall(r"\b(\d+)\b", sanitized)]
        pop = next((n for n in nums if 50 <= n <= 5000), 320)

        name = "Bengaluru Field SOS"
        lat, lng, node_id, camp_type, urgency = 12.9480, 77.6380, "N20", "sos", 88.0
        for kw, lname, llat, llng, lnode, ltype, lurg in landmarks:
            if kw in text_lower:
                name, lat, lng, node_id, camp_type, urgency = lname, llat, llng, lnode, ltype, lurg
                break

        if any(w in text_lower for w in ("o2", "oxygen", "trauma", "hospital", "icu")):
            camp_type = "hospital"
            urgency = max(urgency, 94.0)

        water_req = 400 if "water" in text_lower else 200
        med_req = 40 if ("kit" in text_lower or "first-aid" in text_lower or "medical" in text_lower) else 20
        oxy_req = 30 if ("o2" in text_lower or "oxygen" in text_lower) else 5
        rat_req = 250 if ("food" in text_lower or "ration" in text_lower or "stranded" in text_lower) else 100

        # Optional Gemini 2.5 Flash structured extraction
        if self.gemini_client:
            prompt = (
                "Extract emergency SOS fields from this message in Bengaluru as JSON: "
                "{\"name\": str, \"population\": int, \"camp_type\": \"sos\"|\"hospital\", "
                "\"urgency_score\": float, \"water\": int, \"medical_kits\": int, \"oxygen\": int, \"rations\": int}.\n"
                f"Message: {message}"
            )
            ai_json = await self._gemini_rationale(prompt)
            if ai_json and isinstance(ai_json.get("name"), str):
                name = ai_json.get("name", name)
                pop = int(ai_json.get("population", pop))
                urgency = float(ai_json.get("urgency_score", urgency))
                water_req = int(ai_json.get("water", water_req))
                med_req = int(ai_json.get("medical_kits", med_req))
                oxy_req = int(ai_json.get("oxygen", oxy_req))
                rat_req = int(ai_json.get("rations", rat_req))

        return {
            "name": name,
            "lat": lat,
            "lng": lng,
            "node_id": node_id,
            "camp_type": camp_type,
            "population": pop,
            "urgency_score": min(99.0, max(75.0, urgency)),
            "water_need": water_req,
            "med_need": med_req,
            "oxy_need": oxy_req,
            "rat_need": rat_req,
        }

    def run_sentinel(
        self,
        graph_engine: GraphEngine,
        hazards: List[HazardZone],
        trigger_label: Optional[str] = None,
    ) -> Tuple[List[str], List[AgentMessage]]:
        affected = graph_engine.apply_hazard_zones(hazards)
        msgs: List[AgentMessage] = []
        if trigger_label and hazards:
            hz = hazards[-1]
            edge_names = [
                f"{graph_engine.edges[e].id} ({graph_engine.edges[e].road_name})"
                for e in affected[:3]
                if e in graph_engine.edges
            ]
            edge_str = ", ".join(edge_names) if edge_names else "adjacent corridors"
            msgs.append(
                AgentMessage(
                    id=str(uuid.uuid4())[:8],
                    agent=AgentName.SENTINEL,
                    message=f"{hz.hazard_type.replace('_', ' ').title()} detected at {hz.name}. Marking {edge_str} BLOCKED/HIGH_RISK.",
                    severity="CRITICAL" if hz.severity == "CRITICAL" else "WARNING",
                    timestamp=now_iso(),
                    metadata={"affected_edges": affected, "hazard_id": hz.id},
                )
            )
        elif affected:
            msgs.append(
                AgentMessage(
                    id=str(uuid.uuid4())[:8],
                    agent=AgentName.SENTINEL,
                    message=f"Telemetry sweep updated {len(affected)} road segment(s) to BLOCKED/HIGH_RISK.",
                    severity="WARNING",
                    timestamp=now_iso(),
                )
            )
        return affected, msgs

    def run_inventory(self, hubs: List[SupplyHub]) -> Tuple[Dict[str, SupplyHub], List[AgentMessage]]:
        msgs: List[AgentMessage] = []
        ready_hubs: Dict[str, SupplyHub] = {}
        low_stock_hubs: List[str] = []

        for hub in hubs:
            oxy_pct = hub.stock.oxygen / max(1, hub.max_stock.oxygen)
            water_pct = hub.stock.water / max(1, hub.max_stock.water)
            if oxy_pct > hub.reserve_threshold_pct or water_pct > hub.reserve_threshold_pct:
                hub.dispatch_ready = True
                ready_hubs[hub.id] = hub
            else:
                hub.dispatch_ready = False
                low_stock_hubs.append(hub.name)

        if low_stock_hubs:
            msgs.append(
                AgentMessage(
                    id=str(uuid.uuid4())[:8],
                    agent=AgentName.INVENTORY,
                    message=f"Reserve threshold reached at {', '.join(low_stock_hubs)}. Protecting emergency buffer.",
                    severity="WARNING",
                    timestamp=now_iso(),
                )
            )
        return ready_hubs, msgs

    def run_triage(self, camps: List[ReliefCamp], active_orders: List[DispatchOrder]) -> Tuple[List[ReliefCamp], List[AgentMessage]]:
        msgs: List[AgentMessage] = []
        in_flight_camps = {
            o.camp_id
            for o in active_orders
            if o.status in (OrderStatus.LOADING, OrderStatus.IN_TRANSIT, OrderStatus.REROUTED, OrderStatus.PENDING_APPROVAL)
        }

        for camp in camps:
            water_ratio = camp.stock.water / max(1, camp.max_stock.water)
            oxy_ratio = camp.stock.oxygen / max(1, camp.max_stock.oxygen)
            med_ratio = camp.stock.medical_kits / max(1, camp.max_stock.medical_kits)

            # Calculate hours until stockout based on bottleneck resource
            water_hrs = camp.stock.water / max(1, camp.burn_rate_per_tick.water * 12)
            oxy_hrs = camp.stock.oxygen / max(0.5, camp.burn_rate_per_tick.oxygen * 12) if camp.burn_rate_per_tick.oxygen > 0 else 24.0
            min_hrs = round(max(0.4, min(water_hrs, oxy_hrs, 24.0)), 1)
            camp.hours_until_stockout = min_hrs

            vuln_ratio = camp.vulnerable_count / max(1, camp.population)
            hosp_bonus = 14.0 if camp.camp_type == "hospital" else 0.0
            scarcity = (1.0 - min(water_ratio, oxy_ratio, med_ratio)) * 55.0
            time_pressure = max(0.0, (12.0 - min_hrs) / 12.0) * 28.0
            equity_bonus = vuln_ratio * 18.0
            # Anti-hoarding dampening if already being served
            in_flight_penalty = -18.0 if camp.id in in_flight_camps else 0.0

            score = max(5.0, min(99.0, round(scarcity + time_pressure + equity_bonus + hosp_bonus + in_flight_penalty, 1)))
            camp.urgency_score = score

        ranked = sorted(camps, key=lambda c: c.urgency_score, reverse=True)
        top = ranked[0]
        if top.urgency_score >= 70:
            oxy_pct = int((top.stock.oxygen / max(1, top.max_stock.oxygen)) * 100)
            msgs.append(
                AgentMessage(
                    id=str(uuid.uuid4())[:8],
                    agent=AgentName.TRIAGE,
                    message=f"{top.name} critical! Oxygen at {oxy_pct}%, stockout in {top.hours_until_stockout}h (Urgency: {int(top.urgency_score)}/100).",
                    severity="CRITICAL" if top.urgency_score >= 85 else "WARNING",
                    timestamp=now_iso(),
                    metadata={"camp_id": top.id, "urgency": top.urgency_score},
                )
            )
        return ranked, msgs

    def run_route_and_match(
        self,
        graph_engine: GraphEngine,
        camp: ReliefCamp,
        ready_hubs: Dict[str, SupplyHub],
        idle_fleet: List[FleetUnit],
    ) -> Optional[Tuple[SupplyHub, FleetUnit, Dict, StockLevels]]:
        best_candidate = None
        best_composite = -1.0

        for vehicle in idle_fleet:
            # Prefer drones for hospitals with critical oxygen shortage
            if vehicle.vehicle_type == VehicleType.MEDICAL_DRONE and camp.urgency_score < 65:
                continue

            for hub in ready_hubs.values():
                # Check if hub has meaningful stock for this camp
                cargo = graph_engine.allocate_cargo_knapsack(camp, hub, vehicle)
                cargo_total = cargo.water + cargo.medical_kits * 2 + cargo.oxygen * 4 + cargo.rations
                if cargo_total < 20:
                    continue

                route = graph_engine.find_safe_route(
                    hub.node_id,
                    camp.node_id,
                    vehicle,
                    start_coords=(hub.lat, hub.lng),
                )
                if not route:
                    continue

                dist_score = max(10.0, 100.0 - route["distance_km"] * 2.4)
                flood_risk_score = max(5.0, 100.0 - route["risk_score"])
                urgency_score = camp.urgency_score
                drone_bonus = 12.0 if (vehicle.vehicle_type == VehicleType.MEDICAL_DRONE and camp.camp_type == "hospital") else 0.0
                composite = round(0.32 * dist_score + 0.33 * flood_risk_score + 0.35 * urgency_score + drone_bonus, 1)

                if composite > best_composite:
                    best_composite = composite
                    best_candidate = (
                        hub,
                        vehicle,
                        route,
                        cargo,
                        TradeoffScore(
                            distance_score=round(dist_score, 1),
                            flood_risk_score=round(flood_risk_score, 1),
                            urgency_score=round(urgency_score, 1),
                            composite_score=composite,
                            eta_minutes=route["eta_minutes"],
                            distance_km=route["distance_km"],
                            alternatives_considered=max(2, len(ready_hubs)),
                        ),
                    )
        return best_candidate

    async def run_commander_dispatch(
        self,
        graph_engine: GraphEngine,
        camp: ReliefCamp,
        hub: SupplyHub,
        vehicle: FleetUnit,
        route: Dict,
        cargo: StockLevels,
        tradeoff: TradeoffScore,
        order_number: int,
        hazards: List[HazardZone],
    ) -> Tuple[DispatchOrder, List[AgentMessage]]:
        msgs: List[AgentMessage] = []
        requires_hitl = camp.urgency_score >= 86 or route["risk_score"] >= 30.0
        is_split = False

        # Conflict check: if route has elevated risk or partial fill, note negotiation
        conflict_note = ""
        if hazards and vehicle.vehicle_type == VehicleType.MEDICAL_DRONE:
            conflict_note = "Ground corridors obstructed; Commander authorized aerial drone corridor bypass."
        elif hazards:
            conflict_note = f"Commander negotiated safe detour around active hazard zone ({route['distance_km']} km, risk {route['risk_score']}%)."
        else:
            conflict_note = f"Optimal hub-to-camp corridor verified with {tradeoff.flood_risk_score}% safety margin."

        rationale = (
            f"Dispatched {vehicle.name} from {hub.name} to {camp.name} "
            f"(Urgency {int(camp.urgency_score)}/100, {camp.vulnerable_count} vulnerable). "
            f"{conflict_note} Cargo: {cargo.water}L water, {cargo.medical_kits} med-kits, "
            f"{cargo.oxygen} O2 cylinders, {cargo.rations} rations."
        )

        # Optional Gemini 2.5 Flash enrichment when API key is present
        if self.gemini_client:
            prompt = (
                f"You are the Commander AI in AEGIS-FLOW emergency logistics. "
                f"Summarize this dispatch decision in 2 concise tactical sentences as JSON {{\"rationale\": \"...\"}}.\n"
                f"Hub: {hub.name}, Camp: {camp.name} (urgency {camp.urgency_score}/100, vulnerable {camp.vulnerable_count}), "
                f"Vehicle: {vehicle.name}, Distance: {route['distance_km']} km, ETA: {route['eta_minutes']} min, "
                f"Active Hazards: {len(hazards)}, Cargo: {cargo.model_dump()}."
            )
            ai_json = await self._gemini_rationale(prompt)
            if ai_json and isinstance(ai_json.get("rationale"), str):
                rationale = ai_json["rationale"]

        now_str = now_iso()
        status = OrderStatus.PENDING_APPROVAL if requires_hitl else OrderStatus.IN_TRANSIT

        order = DispatchOrder(
            id=f"ORD-{order_number}",
            order_number=order_number,
            hub_id=hub.id,
            hub_name=hub.name,
            camp_id=camp.id,
            camp_name=camp.name,
            vehicle_id=vehicle.id,
            vehicle_name=vehicle.name,
            cargo=cargo,
            status=status,
            priority_score=tradeoff.composite_score,
            requires_human_approval=requires_hitl,
            human_approved=not requires_hitl,
            is_split_shipment=is_split,
            eta_minutes=route["eta_minutes"],
            decision_rationale=rationale,
            tradeoff=tradeoff,
            created_at=now_str,
            updated_at=now_str,
        )

        msgs.append(
            AgentMessage(
                id=str(uuid.uuid4())[:8],
                agent=AgentName.ROUTE,
                message=f"Matched {vehicle.name} -> {camp.name} via {route['distance_km']} km safe corridor (ETA {route['eta_minutes']}m).",
                severity="INFO",
                timestamp=now_str,
            )
        )
        msgs.append(
            AgentMessage(
                id=str(uuid.uuid4())[:8],
                agent=AgentName.COMMANDER,
                message=(
                    f"Order #{order_number} {'flagged for Human Approval' if requires_hitl else 'Approved'}: "
                    f"{hub.name} -> {camp.name} ({vehicle.name})."
                ),
                severity="WARNING" if requires_hitl else "SUCCESS",
                timestamp=now_str,
                metadata={"order_id": order.id},
            )
        )
        return order, msgs
