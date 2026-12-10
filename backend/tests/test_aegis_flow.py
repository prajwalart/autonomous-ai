from __future__ import annotations

import os
import sys
import pytest
from fastapi.testclient import TestClient

# Ensure backend directory is importable
BACKEND_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

from main import app  # noqa: E402
from models import EdgeStatus, VehicleType  # noqa: E402
from seed_data import build_road_network, build_seed_camps, build_seed_fleet, build_seed_hubs  # noqa: E402
from graph_engine import GraphEngine  # noqa: E402
from agents import MultiAgentOrchestrator  # noqa: E402


def test_seed_data_integrity():
    nodes, edges = build_road_network()
    hubs = build_seed_hubs()
    camps = build_seed_camps()
    fleet = build_seed_fleet()

    assert len(nodes) >= 25
    assert len(edges) >= 40
    assert len(hubs) == 6
    assert len(camps) == 8
    assert len(fleet) == 10
    assert sum(1 for v in fleet if v.vehicle_type == VehicleType.MEDICAL_DRONE) == 2


def test_graph_engine_hazard_rerouting_and_drone_bypass():
    nodes, edges = build_road_network()
    engine = GraphEngine(nodes, edges)
    fleet = build_seed_fleet()
    van = next(v for v in fleet if v.vehicle_type == VehicleType.RAPID_VAN)
    drone = next(v for v in fleet if v.vehicle_type == VehicleType.MEDICAL_DRONE)

    # Mark Bellandur ORR stretch as blocked via hazard zone
    from simulation import make_circle_polygon
    from models import HazardZone

    hz = HazardZone(
        id="HZ-TEST",
        name="Bellandur Flood",
        hazard_type="FLASH_FLOOD",
        severity="CRITICAL",
        center_lat=12.9279,
        center_lng=77.6762,
        radius_m=1800,
        polygon=make_circle_polygon(12.9279, 77.6762, 1800),
        affected_edges=["E14", "E15"],
        created_at="00:00:00",
    )
    affected = engine.apply_hazard_zones([hz])
    assert "E14" in affected or engine.edges["E14"].status == EdgeStatus.BLOCKED

    # Drone should always find direct aerial corridor
    drone_route = engine.find_safe_route("N27", "N15", drone)
    assert drone_route is not None
    assert drone_route["risk_score"] <= 10.0

    # Ground van route from Electronic City (N27) to Whitefield (N08) avoids blocked edges
    van_route = engine.find_safe_route("N27", "N08", van)
    assert van_route is not None
    assert "E14" not in van_route["edge_ids"]
    assert "E15" not in van_route["edge_ids"]


def test_triage_equity_scoring():
    orchestrator = MultiAgentOrchestrator()
    camps = build_seed_camps()
    ranked, _ = orchestrator.run_triage(camps, [])
    assert len(ranked) == 8
    assert ranked[0].urgency_score >= ranked[-1].urgency_score
    assert all(0 <= c.urgency_score <= 100 for c in ranked)


def test_knapsack_allocation_respects_capacity_and_reserves():
    nodes, edges = build_road_network()
    engine = GraphEngine(nodes, edges)
    hub = build_seed_hubs()[0]
    camp = build_seed_camps()[0]
    fleet = build_seed_fleet()
    drone = next(v for v in fleet if v.vehicle_type == VehicleType.MEDICAL_DRONE)
    truck = next(v for v in fleet if v.vehicle_type == VehicleType.HEAVY_TRUCK)

    drone_cargo = engine.allocate_cargo_knapsack(camp, hub, drone)
    assert drone_cargo.oxygen * 4 + drone_cargo.medical_kits * 2 <= drone.capacity_units
    assert drone_cargo.water == 0  # Drones prioritize O2 & med-kits

    truck_cargo = engine.allocate_cargo_knapsack(camp, hub, truck)
    total_weight = (
        truck_cargo.water
        + truck_cargo.rations
        + truck_cargo.medical_kits * 2
        + truck_cargo.oxygen * 4
    )
    assert 0 < total_weight <= truck.capacity_units


def test_api_end_to_end_lifecycle():
    with TestClient(app) as client:
        # 1. Health check
        r_health = client.get("/api/health")
        assert r_health.status_code == 200
        assert r_health.json()["status"] == "ok"

        # 2. Initial state
        r_state = client.get("/api/state")
        assert r_state.status_code == 200
        state = r_state.json()
        assert len(state["hubs"]) == 6
        assert len(state["camps"]) == 8
        assert len(state["fleet"]) == 10

        # 3. Inject Flash Flood
        r_flood = client.post("/api/inject-event", json={"event_type": "flash_flood_bellandur"})
        assert r_flood.status_code == 200
        state_after_flood = client.get("/api/state").json()
        assert state_after_flood["kpi"]["active_disasters"] >= 1
        assert len(state_after_flood["hazards"]) >= 1

        # 4. Broadcast live field SOS text
        r_sos = client.post(
            "/api/sos-text",
            json={"message": "URGENT: Victoria Hospital trauma ward low on O2 cylinders, ETA critical"},
        )
        assert r_sos.status_code == 200
        sos_data = r_sos.json()
        assert sos_data["status"] == "dispatched"
        assert "Victoria" in sos_data["sos_camp"]["name"]

        # 5. Test bridge collapse & hospital oxygen SOS
        r_orr = client.post("/api/inject-event", json={"event_type": "bridge_collapse_orr"})
        assert r_orr.status_code == 200
        r_oxy = client.post("/api/inject-event", json={"event_type": "hospital_oxygen_sos"})
        assert r_oxy.status_code == 200

        # 6. Test Human-in-the-Loop order approval & override
        orders = client.get("/api/state").json()["orders"]
        assert len(orders) >= 1
        first_id = orders[0]["id"]
        r_approve = client.post(f"/api/approve-order/{first_id}", json={"action": "approve"})
        assert r_approve.status_code == 200
        assert r_approve.json()["order"]["human_approved"] is True

        # 7. Test security headers & input validation
        assert r_health.headers.get("X-Content-Type-Options") == "nosniff"
        assert r_health.headers.get("X-Frame-Options") == "DENY"
        r_bad_sos = client.post("/api/sos-text", json={"message": ""})
        assert r_bad_sos.status_code == 422
        r_bad_evt = client.post("/api/inject-event", json={"event_type": "unknown_event"})
        assert r_bad_evt.status_code == 422

        # 8. Test WebSocket /ws/live initial snapshot
        with client.websocket_connect("/ws/live") as ws:
            payload = ws.receive_json()
            assert payload["type"] == "state_update"
            assert "kpi" in payload["state"]

        # 9. Reset simulation
        r_reset = client.post("/api/inject-event", json={"event_type": "reset"})
        assert r_reset.status_code == 200
        assert client.get("/api/state").json()["kpi"]["active_disasters"] == 0
