from __future__ import annotations

import logging
import os
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Any, Dict

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Request, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from models import InjectEventRequest, OverrideOrderRequest, SOSTextRequest
from simulation import SimulationEngine

load_dotenv()

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(name)s: %(message)s")
logger = logging.getLogger("aegis_flow")

DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./aegis_flow.db")
ALLOWED_ORIGINS = [
    origin.strip()
    for origin in os.getenv(
        "ALLOWED_ORIGINS",
        "http://localhost:5173,http://127.0.0.1:5173,https://frontend-beta-gold-36.vercel.app",
    ).split(",")
    if origin.strip()
]
sim_engine = SimulationEngine(database_url=DATABASE_URL)


@asynccontextmanager
async def lifespan(app: FastAPI):
    await sim_engine.start()
    yield
    await sim_engine.stop()


app = FastAPI(
    title="AEGIS-FLOW Autonomous Relief API",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type", "Authorization"],
)


@app.middleware("http")
async def add_security_headers(request: Request, call_next):
    """Attach standard security headers to all HTTP responses."""
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    response.headers["Permissions-Policy"] = "geolocation=(), microphone=(), camera=()"
    response.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains"
    return response


@app.get("/api/health")
async def health() -> Dict[str, Any]:
    return {"status": "ok", "ai_mode": sim_engine.orchestrator.ai_mode}


@app.get("/api/state")
async def get_state() -> Dict[str, Any]:
    return sim_engine.get_state_dict()


@app.post("/api/inject-event")
async def inject_event(req: InjectEventRequest) -> Dict[str, Any]:
    valid = {"flash_flood_bellandur", "bridge_collapse_orr", "hospital_oxygen_sos", "reset"}
    if req.event_type not in valid:
        raise HTTPException(status_code=400, detail=f"Invalid event_type. Must be one of {sorted(valid)}")
    return await sim_engine.inject_event(req.event_type)


@app.post("/api/sos-text")
async def ingest_sos_text(req: SOSTextRequest) -> Dict[str, Any]:
    if not req.message or not req.message.strip():
        raise HTTPException(status_code=400, detail="SOS message cannot be empty")
    return await sim_engine.handle_sos_text(req.message.strip())


@app.post("/api/approve-order/{order_id}")
async def approve_or_override_order(order_id: str, req: OverrideOrderRequest | None = None) -> Dict[str, Any]:
    action = req.action if req else "approve"
    notes = req.notes if req else None
    order = await sim_engine.handle_order_override(order_id, action, notes)
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    return {"status": "updated", "order": order.model_dump()}


@app.websocket("/ws/live")
async def websocket_live(websocket: WebSocket):
    await websocket.accept()

    async def send_payload(payload: Dict[str, Any]) -> None:
        await websocket.send_json(payload)

    sim_engine.register_ws_callback(send_payload)
    try:
        # Send immediate initial snapshot
        await websocket.send_json({"type": "state_update", "state": sim_engine.get_state_dict()})
        while True:
            # Keep connection alive and handle optional client pings
            data = await websocket.receive_text()
            if data == "ping":
                await websocket.send_json({"type": "pong"})
    except WebSocketDisconnect:
        pass
    finally:
        sim_engine.unregister_ws_callback(send_payload)


# Serve built React frontend in single-container deployments (e.g. Cloud Run)
FRONTEND_DIST = Path(__file__).resolve().parent.parent / "frontend" / "dist"
if FRONTEND_DIST.exists():
    app.mount("/", StaticFiles(directory=str(FRONTEND_DIST), html=True), name="frontend")
