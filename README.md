# AEGIS-FLOW — Autonomous Multi-Agent Emergency Supply Chain & Relief Platform

**AEGIS-FLOW** is a real-time, AI-powered emergency response and disaster relief logistics platform built for urban flood and infrastructure-disruption scenarios (seeded with a realistic **Bengaluru, Karnataka** road network, 6 regional supply hubs, 8 relief camps/hospitals, and 10 autonomous fleet units).

---

## 1. Problem Statement & Solution Overview

During severe monsoons, flash floods, and infrastructure collapses, relief logistics fail not because supplies are unavailable, but because **road blockages, hospital oxygen spikes, and camp stockouts happen faster than manual dispatchers can coordinate**.

**AEGIS-FLOW** solves this with an **event-driven 5-agent autonomous supply chain** that:
- Continuously monitors weather hazards, waterlogging polygons, and fleet GPS telemetry.
- Parses live free-text field responder SOS messages into structured triage dispatches.
- Dynamically recalculates safe road corridors around flooded edges (or deploys **Medical Emergency Drones** for aerial bypass).
- Streams live agent negotiation, vehicle movement, and **Decision Audit** trade-off scores to a Tactical Dark Command Center UI.

---

## 2. 5-Agent Collaboration Workflow & Architecture

```mermaid
flowchart LR
    W["Open-Meteo + Hazard Polygons"] --> S["Sentinel Agent (Hazard Monitor)"]
    SOS["Field Responder SOS (/api/sos-text)"] --> T["Triage Agent (Equity Scoring & NLP)"]
    H["6 Regional Supply Hubs"] --> I["Inventory Agent (Stock & Reserves)"]
    S --> R["Route & Fleet Agent (NetworkX + Knapsack)"]
    T --> R
    I --> C["Commander Agent (Conflict Resolution & HITL)"]
    R --> C
    C --> UI["Tactical Dark UI (/ws/live)"]
```

All 5 specialized agents operate on a shared `EmergencyState` and broadcast structured reasoning over WebSockets (`/ws/live`):

1. **Sentinel Agent (Hazard & Telemetry Monitor)**
   - Ingests Open-Meteo rainfall/wind telemetry and synthetic hazard polygons (`FLASH_FLOOD`, `INFRASTRUCTURE_COLLAPSE`).
   - Dynamically marks affected road edges as `BLOCKED` or `HIGH_RISK`.
2. **Inventory & Supplier Agent (Resource Discovery)**
   - Scans 6 regional warehouses (Peenya, Whitefield, Electronic City, Yelahanka, Yeshwanthpur, Hosur Rd) for Water, Medical Kits, Oxygen Cylinders, and Dry Rations.
   - Enforces a 15% emergency reserve buffer per hub.
3. **Triage & Demand Agent (Equity-Aware Prioritization & SOS NLP)**
   - Scores camps & hospitals (`0–100`) using affected population, vulnerable demographics, and hours until stockout, with anti-hoarding dampening for camps already in-flight.
   - Parses free-text field SOS messages (`POST /api/sos-text`) into live map pins and immediate dispatches.
4. **Route & Fleet Optimization Agent (Pathfinding & Vehicle Matching)**
   - Computes weighted shortest safe paths via **NetworkX** (Heavy Flood Trucks can traverse shallow `HIGH_RISK` roads with a penalty; Rapid Vans require `OPEN` roads; Medical Drones fly direct aerial corridors).
   - Allocates cargo using a priority knapsack matched to vehicle capacity.
5. **Commander / Orchestrator Agent (Conflict Resolution & HITL)**
   - Resolves hub/road conflicts, issues `DispatchOrder` tickets with a **Mathematical Trade-Off Matrix** (Distance Efficiency vs. Flood Safety Margin vs. Camp Urgency), and flags critical dispatches for **Human-in-the-Loop (HITL) Approval**.

---

## 3. Hybrid Optimization & AI Engine

- **Graph & Optimization:** `NetworkX` weighted Dijkstra shortest safe path + priority-weighted cargo knapsack + `Open-Meteo` live weather API.
- **AI Reasoning (`google-genai`):** Uses `gemini-2.5-flash` for low-latency structured JSON rationale and free-text SOS entity extraction when `GEMINI_API_KEY` is configured.
- **100% Reliable Deterministic Fallback:** Automatically engages a deterministic landmark/rule-based reasoning engine if `GEMINI_API_KEY` is omitted or offline, ensuring zero-latency live demos.

---

## 4. Setup & Run Instructions

### Prerequisites
- Python 3.11+
- Node.js 18+

### 1. Backend (`/backend`)
```bash
cd backend
python -m venv .venv
# Windows:
.venv\Scripts\activate
# macOS/Linux:
# source .venv/bin/activate

pip install -r requirements.txt
uvicorn main:app --host 127.0.0.1 --port 8000
```
*(Optional: copy `.env.example` to `.env` and add `GEMINI_API_KEY` for live Gemini 2.5 Flash reasoning.)*

### 2. Frontend (`/frontend`)
```bash
cd frontend
npm install
npm run dev -- --host 127.0.0.1 --port 5173
```
Open **http://127.0.0.1:5173** in your browser.

---

## 5. Key API Endpoints
- `GET /api/state` — Full `EmergencyState` snapshot (nodes, edges, hubs, camps, fleet, hazards, orders, KPIs).
- `POST /api/inject-event` — Trigger `flash_flood_bellandur`, `bridge_collapse_orr`, `hospital_oxygen_sos`, or `reset`.
- `POST /api/sos-text` — Ingest free-text field responder SOS and trigger live multi-agent dispatch.
- `POST /api/approve-order/{order_id}` — Human-in-the-Loop approve or override dispatch order.
---

## 6. Automated Verification & Tests
Run the backend unit and API integration test suite:
```bash
backend\.venv\Scripts\pytest.exe backend/tests -v
```

Build the frontend production bundle:
```bash
npm run build --prefix frontend
```
