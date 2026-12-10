# AEGIS-FLOW — 3-Minute Hackathon Pitch & Demo Walkthrough

## 0:00 – 0:35 | The Problem & Vision
- **Hook**: During urban floods like Bengaluru's monsoon crises, relief logistics fail not because supplies don't exist, but because **road closures, warehouse stockouts, and hospital SOS spikes happen faster than human dispatchers can coordinate**.
- **Solution**: **AEGIS-FLOW** is an autonomous multi-agent emergency supply chain platform. Five specialized AI agents continuously monitor hazards, discover regional inventory, triage camps equitably, compute safe routes around flooded roads, and resolve dispatch conflicts in real time.

## 0:35 – 1:15 | Live Command Center Tour
- Point to the **Tactical Dark Map (Bengaluru)**:
  - **Blue Squares**: 6 Regional Supply Hubs (Peenya, Whitefield, Electronic City, Yelahanka, Yeshwanthpur, Hosur Rd).
  - **Pulsing Red/Amber Circles**: 8 Relief Camps & Hospitals (Bellandur, Silk Board Trauma Center, KR Puram Hospital, etc.).
  - **Moving Green/Purple Icons**: 10 autonomous fleet units (4 Heavy Flood Trucks, 4 Rapid Vans, 2 Medical Drones) streaming live GPS telemetry over WebSockets (`/ws/live`).
- Point to the **Multi-Agent Neural Feed** (right panel) and **Camp Supply Resilience Sparkline**.

## 1:15 – 2:25 | Live "Disaster Chaos Simulator" Demo
1. **Click `Inject Flash Flood (Bellandur)`**:
   - Watch **Sentinel Agent** immediately detect the Bellandur/Silk Board flood polygon (red zone on the map) and mark ORR edges `BLOCKED`.
   - Watch **Route Agent** dynamically reroute affected vehicles around the flood zone in real time (orange reroute paths) and update ETAs.
2. **Click `Hospital Oxygen SOS`**:
   - Watch **Triage Agent** score Silk Board Trauma Center & KR Puram Hospital at critical urgency (>85/100) while preventing single-camp hoarding.
   - Watch **Commander Agent** dispatch a **Medical Emergency Drone** (purple dashed aerial corridor bypassing all road blockages) and flag high-risk dispatches for **Human-in-the-Loop Approval**.
3. **Click `Decision Audit` on any order**:
   - Show judges the **Mathematical Trade-Off Matrix** (Distance Efficiency vs. Flood Safety Margin vs. Camp Urgency Weight) and the **Commander Agent Rationale** (powered by `gemini-2.5-flash` with deterministic fallback).

## 2:25 – 3:00 | Architecture & Impact
- **Stack**: FastAPI + WebSockets + SQLite/SQLAlchemy + NetworkX Dijkstra + Open-Meteo live weather + React/Vite + React-Leaflet + Recharts.
- **Reliability**: Deterministic fallback guarantees 100% uptime even in zero-connectivity disaster zones, while `gemini-2.5-flash` enriches tactical reasoning when online.
- **Closing**: *"AEGIS-FLOW turns hours of chaotic manual coordination into seconds of transparent, life-saving autonomous dispatch."*
