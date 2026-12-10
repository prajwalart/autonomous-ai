from __future__ import annotations

import math
from typing import Dict, List, Optional, Tuple
import httpx
import networkx as nx

from models import (
    EdgeStatus,
    FleetUnit,
    HazardZone,
    ReliefCamp,
    RoadEdge,
    RoadNode,
    StockLevels,
    SupplyHub,
    VehicleType,
    WeatherSnapshot,
)
from seed_data import haversine_km


class GraphEngine:
    """Dynamic NetworkX routing, hazard polygon evaluation, and knapsack cargo allocation."""

    def __init__(self, nodes: Dict[str, RoadNode], edges: List[RoadEdge]):
        self.nodes = nodes
        self.edges = {e.id: e for e in edges}
        self.graph = nx.Graph()
        self._rebuild_graph()

    def _rebuild_graph(self) -> None:
        self.graph.clear()
        for nid, node in self.nodes.items():
            self.graph.add_node(nid, lat=node.lat, lng=node.lng, name=node.name)
        for edge in self.edges.values():
            self.graph.add_edge(
                edge.source,
                edge.target,
                edge_id=edge.id,
                distance_km=edge.distance_km,
                flood_vulnerability=edge.flood_vulnerability,
                status=edge.status,
                road_name=edge.road_name,
            )

    def reset_edges(self) -> None:
        for edge in self.edges.values():
            edge.status = EdgeStatus.OPEN
        self._rebuild_graph()

    def apply_hazard_zones(self, hazards: List[HazardZone]) -> List[str]:
        """Update edge statuses based on active hazard polygons/radii. Returns newly affected edge IDs."""
        if not hazards:
            changed = [e.id for e in self.edges.values() if e.status != EdgeStatus.OPEN]
            if changed:
                self.reset_edges()
            return []

        newly_affected: List[str] = []
        for edge in self.edges.values():
            u = self.nodes[edge.source]
            v = self.nodes[edge.target]
            mid_lat = (u.lat + v.lat) / 2.0
            mid_lng = (u.lng + v.lng) / 2.0

            worst_status = EdgeStatus.OPEN
            for hz in hazards:
                d_mid = haversine_km(mid_lat, mid_lng, hz.center_lat, hz.center_lng) * 1000.0
                d_u = haversine_km(u.lat, u.lng, hz.center_lat, hz.center_lng) * 1000.0
                d_v = haversine_km(v.lat, v.lng, hz.center_lat, hz.center_lng) * 1000.0
                min_d = min(d_mid, d_u, d_v)

                if hz.hazard_type == "INFRASTRUCTURE_COLLAPSE" and min_d <= hz.radius_m * 1.05:
                    worst_status = EdgeStatus.BLOCKED
                elif min_d <= hz.radius_m * 0.78:
                    worst_status = EdgeStatus.BLOCKED
                elif min_d <= hz.radius_m * 1.25 and worst_status != EdgeStatus.BLOCKED:
                    worst_status = EdgeStatus.HIGH_RISK

            if edge.id in [eid for hz in hazards for eid in hz.affected_edges]:
                if any(hz.severity == "CRITICAL" and edge.id in hz.affected_edges for hz in hazards):
                    worst_status = EdgeStatus.BLOCKED
                elif worst_status == EdgeStatus.OPEN:
                    worst_status = EdgeStatus.HIGH_RISK

            if edge.status != worst_status:
                edge.status = worst_status
                if worst_status in (EdgeStatus.BLOCKED, EdgeStatus.HIGH_RISK):
                    newly_affected.append(edge.id)

        self._rebuild_graph()
        return newly_affected

    def find_safe_route(
        self,
        start_node: str,
        end_node: str,
        vehicle: FleetUnit,
        start_coords: Optional[Tuple[float, float]] = None,
    ) -> Optional[Dict]:
        """Compute optimal safe path for a specific vehicle type."""
        u_start = self.nodes[start_node]
        v_end = self.nodes[end_node]

        # Drones fly direct aerial corridors, bypassing all road blockages
        if vehicle.vehicle_type == VehicleType.MEDICAL_DRONE:
            origin = start_coords or (u_start.lat, u_start.lng)
            dist = max(0.5, round(haversine_km(origin[0], origin[1], v_end.lat, v_end.lng), 2))
            eta = round((dist / vehicle.speed_kmh) * 60.0 + 1.5, 1)
            mid_lat = (origin[0] + v_end.lat) / 2.0 + 0.004
            mid_lng = (origin[1] + v_end.lng) / 2.0
            return {
                "nodes": [start_node, end_node],
                "coords": [[origin[0], origin[1]], [mid_lat, mid_lng], [v_end.lat, v_end.lng]],
                "distance_km": dist,
                "eta_minutes": eta,
                "risk_score": 5.0,
                "edge_ids": [],
            }

        def edge_filter(u: str, v: str) -> bool:
            data = self.graph.get_edge_data(u, v) or {}
            status = data.get("status", EdgeStatus.OPEN)
            if status == EdgeStatus.BLOCKED:
                return False
            if status == EdgeStatus.HIGH_RISK and not vehicle.flood_clearance:
                return False
            return True

        def weight_fn(u: str, v: str, data: dict) -> float:
            status = data.get("status", EdgeStatus.OPEN)
            dist = data.get("distance_km", 1.0)
            vuln = data.get("flood_vulnerability", 0.2)
            if status == EdgeStatus.HIGH_RISK:
                return dist * (2.6 + vuln * 2.0)
            return dist * (1.0 + vuln * 0.25)

        sub = nx.subgraph_view(self.graph, filter_edge=edge_filter)

        try:
            path_nodes = nx.shortest_path(sub, source=start_node, target=end_node, weight=weight_fn)
        except (nx.NetworkXNoPath, nx.NodeNotFound):
            return None

        coords: List[List[float]] = []
        if start_coords:
            coords.append([start_coords[0], start_coords[1]])
        for nid in path_nodes:
            n = self.nodes[nid]
            coords.append([n.lat, n.lng])

        total_dist = 0.0
        risk_accum = 0.0
        edge_ids: List[str] = []
        for i in range(len(path_nodes) - 1):
            edata = sub.get_edge_data(path_nodes[i], path_nodes[i + 1])
            total_dist += edata.get("distance_km", 1.0)
            edge_ids.append(edata.get("edge_id", ""))
            st = edata.get("status", EdgeStatus.OPEN)
            if st == EdgeStatus.HIGH_RISK:
                risk_accum += 35.0
            else:
                risk_accum += edata.get("flood_vulnerability", 0.2) * 18.0

        avg_risk = min(95.0, round(risk_accum / max(1, len(path_nodes) - 1), 1))
        # Effective speed accounts for flood risk slowdowns
        effective_speed = vehicle.speed_kmh * (0.78 if avg_risk > 25 else 0.95)
        eta_min = round((total_dist / max(10.0, effective_speed)) * 60.0 + 3.0, 1)

        return {
            "nodes": path_nodes,
            "coords": coords,
            "distance_km": round(total_dist, 2),
            "eta_minutes": eta_min,
            "risk_score": avg_risk,
            "edge_ids": edge_ids,
        }

    def is_route_blocked(self, route_coords: List[List[float]], hazards: List[HazardZone], vehicle: FleetUnit) -> bool:
        if vehicle.vehicle_type == VehicleType.MEDICAL_DRONE or not hazards:
            return False
        for lat, lng in route_coords:
            for hz in hazards:
                d_m = haversine_km(lat, lng, hz.center_lat, hz.center_lng) * 1000.0
                if hz.hazard_type == "INFRASTRUCTURE_COLLAPSE" and d_m <= hz.radius_m * 0.9:
                    return True
                if d_m <= hz.radius_m * 0.72 and not vehicle.flood_clearance:
                    return True
                if d_m <= hz.radius_m * 0.55:
                    return True
        return False

    def allocate_cargo_knapsack(
        self,
        camp: ReliefCamp,
        hub: SupplyHub,
        vehicle: FleetUnit,
    ) -> StockLevels:
        """Allocate optimal cargo respecting hub reserve thresholds and vehicle capacity."""
        # Weight per unit: water=1, rations=1, medical_kits=2, oxygen=4
        def available(curr: int, max_v: int) -> int:
            reserve = int(max_v * hub.reserve_threshold_pct)
            return max(0, curr - reserve)

        avail_water = available(hub.stock.water, hub.max_stock.water)
        avail_med = available(hub.stock.medical_kits, hub.max_stock.medical_kits)
        avail_oxy = available(hub.stock.oxygen, hub.max_stock.oxygen)
        avail_rat = available(hub.stock.rations, hub.max_stock.rations)

        need_water = max(0, camp.max_stock.water - camp.stock.water)
        need_med = max(0, camp.max_stock.medical_kits - camp.stock.medical_kits)
        need_oxy = max(0, camp.max_stock.oxygen - camp.stock.oxygen)
        need_rat = max(0, camp.max_stock.rations - camp.stock.rations)

        cap = vehicle.capacity_units
        alloc = StockLevels()

        # Priority order: Oxygen (critical for hospitals), Medical Kits, Water, Rations
        if vehicle.vehicle_type == VehicleType.MEDICAL_DRONE:
            oxy_take = min(avail_oxy, need_oxy, cap // 4)
            alloc.oxygen = oxy_take
            cap -= oxy_take * 4
            med_take = min(avail_med, need_med, cap // 2)
            alloc.medical_kits = med_take
            return alloc

        # Ground vehicles: balanced priority knapsack
        oxy_take = min(avail_oxy, need_oxy, max(5, cap // 16))
        alloc.oxygen = oxy_take
        cap -= oxy_take * 4

        med_take = min(avail_med, need_med, max(15, cap // 8))
        alloc.medical_kits = med_take
        cap -= med_take * 2

        water_share = int(cap * 0.55)
        water_take = min(avail_water, need_water, water_share)
        alloc.water = water_take
        cap -= water_take

        rat_take = min(avail_rat, need_rat, cap)
        alloc.rations = rat_take
        return alloc


async def fetch_bengaluru_weather() -> WeatherSnapshot:
    """Fetch live Bengaluru weather from Open-Meteo with fast fallback."""
    url = (
        "https://api.open-meteo.com/v1/forecast"
        "?latitude=12.9716&longitude=77.5946"
        "&current=temperature_2m,precipitation,wind_speed_10m"
    )
    try:
        async with httpx.AsyncClient(timeout=2.5) as client:
            resp = await client.get(url)
            if resp.status_code == 200:
                data = resp.json().get("current", {})
                precip = float(data.get("precipitation", 0.0))
                temp = float(data.get("temperature_2m", 24.5))
                wind = float(data.get("wind_speed_10m", 18.0))
                cond = "Heavy Monsoon Rain" if precip > 5 else ("Light Rain" if precip > 0.2 else "Overcast / Monsoon Alert")
                return WeatherSnapshot(
                    location="Bengaluru, IN",
                    temperature_c=round(temp, 1),
                    precipitation_mm=round(precip, 1),
                    wind_speed_kmh=round(wind, 1),
                    condition=cond,
                    source="Open-Meteo Live API",
                )
    except Exception:
        pass
    return WeatherSnapshot(
        location="Bengaluru, IN",
        temperature_c=23.8,
        precipitation_mm=14.6,
        wind_speed_kmh=29.4,
        condition="Monsoon Flood Watch (Synthetic Layer)",
        source="Synthetic Telemetry Fallback",
    )
