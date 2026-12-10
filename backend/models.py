from __future__ import annotations

from datetime import datetime, timezone
from enum import Enum
from typing import Any, Dict, List, Literal, Optional
from pydantic import BaseModel, Field
from sqlalchemy import Boolean, Column, DateTime, Float, Integer, String, Text, create_engine
from sqlalchemy.orm import declarative_base, sessionmaker


# --- Enums ---

class EdgeStatus(str, Enum):
    OPEN = "OPEN"
    HIGH_RISK = "HIGH_RISK"
    BLOCKED = "BLOCKED"


class VehicleType(str, Enum):
    HEAVY_TRUCK = "heavy_truck"
    RAPID_VAN = "rapid_van"
    MEDICAL_DRONE = "drone"


class VehicleStatus(str, Enum):
    IDLE = "IDLE"
    LOADING = "LOADING"
    IN_TRANSIT = "IN_TRANSIT"
    REROUTED = "REROUTED"
    DELIVERED = "DELIVERED"


class OrderStatus(str, Enum):
    PENDING_APPROVAL = "PENDING_APPROVAL"
    LOADING = "LOADING"
    IN_TRANSIT = "IN_TRANSIT"
    REROUTED = "REROUTED"
    DELIVERED = "DELIVERED"
    OVERRIDDEN = "OVERRIDDEN"


class AgentName(str, Enum):
    SENTINEL = "SENTINEL"
    INVENTORY = "INVENTORY"
    TRIAGE = "TRIAGE"
    ROUTE = "ROUTE"
    COMMANDER = "COMMANDER"


# --- Pydantic Domain Models ---

class StockLevels(BaseModel):
    water: int = 0          # Liters
    medical_kits: int = 0   # Units
    oxygen: int = 0         # Cylinders
    rations: int = 0        # Meal packs


class SupplyHub(BaseModel):
    id: str
    name: str
    lat: float
    lng: float
    node_id: str
    stock: StockLevels
    max_stock: StockLevels
    reserve_threshold_pct: float = 0.15
    dispatch_ready: bool = True


class ReliefCamp(BaseModel):
    id: str
    name: str
    camp_type: str  # "camp" | "hospital"
    lat: float
    lng: float
    node_id: str
    population: int
    vulnerable_count: int
    stock: StockLevels
    max_stock: StockLevels
    burn_rate_per_tick: StockLevels
    urgency_score: float = 25.0
    hours_until_stockout: float = 18.0
    served_total: int = 0


class HazardZone(BaseModel):
    id: str
    name: str
    hazard_type: str  # "FLASH_FLOOD" | "INFRASTRUCTURE_COLLAPSE" | "WATERLOGGING"
    severity: str     # "HIGH" | "CRITICAL"
    center_lat: float
    center_lng: float
    radius_m: float
    polygon: List[List[float]]  # [[lat, lng], ...]
    affected_edges: List[str] = Field(default_factory=list)
    created_at: str


class RoadNode(BaseModel):
    id: str
    name: str
    lat: float
    lng: float
    elevation_m: float


class RoadEdge(BaseModel):
    id: str
    source: str
    target: str
    road_name: str
    distance_km: float
    elevation_m: float
    flood_vulnerability: float  # 0.0 to 1.0
    status: EdgeStatus = EdgeStatus.OPEN


class FleetUnit(BaseModel):
    id: str
    name: str
    vehicle_type: VehicleType
    lat: float
    lng: float
    home_hub_id: str
    current_node_id: str
    capacity_units: int
    flood_clearance: bool
    speed_kmh: float
    status: VehicleStatus = VehicleStatus.IDLE
    assigned_order_id: Optional[str] = None
    route_coords: List[List[float]] = Field(default_factory=list)
    route_progress: float = 0.0  # 0.0 to 1.0
    eta_minutes: float = 0.0
    cargo: StockLevels = Field(default_factory=StockLevels)


class TradeoffScore(BaseModel):
    distance_score: float       # 0-100 (higher = shorter/better)
    flood_risk_score: float     # 0-100 (higher = safer)
    urgency_score: float        # 0-100 (higher = more urgent)
    composite_score: float      # Weighted score
    eta_minutes: float
    distance_km: float
    alternatives_considered: int = 2


class DispatchOrder(BaseModel):
    id: str
    order_number: int
    hub_id: str
    hub_name: str
    camp_id: str
    camp_name: str
    vehicle_id: str
    vehicle_name: str
    cargo: StockLevels
    status: OrderStatus
    priority_score: float
    requires_human_approval: bool = False
    human_approved: bool = False
    is_split_shipment: bool = False
    reroute_count: int = 0
    eta_minutes: float = 0.0
    decision_rationale: str
    tradeoff: TradeoffScore
    created_at: str
    updated_at: str


class AgentMessage(BaseModel):
    id: str
    agent: AgentName
    message: str
    severity: str = "INFO"  # "INFO" | "WARNING" | "CRITICAL" | "SUCCESS"
    timestamp: str
    metadata: Dict[str, Any] = Field(default_factory=dict)


class KPIMetrics(BaseModel):
    active_disasters: int = 0
    people_served: int = 1420
    avg_delivery_eta_min: float = 18.4
    static_baseline_eta_min: float = 28.5
    min_stock_runway_hrs: float = 5.2
    stockouts_prevented: int = 2
    fleet_utilization_pct: float = 30.0
    hours_saved: float = 14.5
    orders_completed: int = 0
    ai_mode: str = "DETERMINISTIC_FALLBACK"


class WeatherSnapshot(BaseModel):
    location: str = "Bengaluru, IN"
    temperature_c: float = 24.5
    precipitation_mm: float = 12.4
    wind_speed_kmh: float = 28.0
    condition: str = "Heavy Monsoon Showers"
    source: str = "Open-Meteo / Synthetic Layer"


class InjectEventRequest(BaseModel):
    event_type: Literal[
        "flash_flood_bellandur",
        "bridge_collapse_orr",
        "hospital_oxygen_sos",
        "reset",
    ]


class SOSTextRequest(BaseModel):
    message: str = Field(..., min_length=3, max_length=500)


class OverrideOrderRequest(BaseModel):
    action: Literal["approve", "override", "cancel"] = "approve"
    notes: Optional[str] = Field(default=None, max_length=300)


# --- SQLAlchemy Persistence Models ---

Base = declarative_base()


class OrderLogDB(Base):
    __tablename__ = "dispatch_orders"

    id = Column(String, primary_key=True, index=True)
    order_number = Column(Integer, nullable=False)
    hub_id = Column(String, nullable=False)
    camp_id = Column(String, nullable=False)
    vehicle_id = Column(String, nullable=False)
    status = Column(String, nullable=False)
    priority_score = Column(Float, default=0.0)
    requires_human_approval = Column(Boolean, default=False)
    human_approved = Column(Boolean, default=False)
    decision_rationale = Column(Text, default="")
    cargo_json = Column(Text, default="{}")
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))


class AgentThoughtDB(Base):
    __tablename__ = "agent_thoughts"

    id = Column(String, primary_key=True, index=True)
    agent = Column(String, nullable=False)
    message = Column(Text, nullable=False)
    severity = Column(String, default="INFO")
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))


def init_db(database_url: str = "sqlite:///./aegis_flow.db"):
    connect_args = {"check_same_thread": False} if database_url.startswith("sqlite") else {}
    engine = create_engine(database_url, connect_args=connect_args)
    Base.metadata.create_all(bind=engine)
    return sessionmaker(autocommit=False, autoflush=False, bind=engine)
