from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


# ---------------------------------------------------------------------------
# Shared value types
# ---------------------------------------------------------------------------

Severity = Literal["critical", "high", "medium", "low"]
Priority = Literal["critical", "high", "medium", "low"]
Coverage = Literal["covered", "uncovered"]


# ---------------------------------------------------------------------------
# Records
# Raw data returned by CrisisMapRepository. The service turns these into
# API responses and calculates coverage / severity from them.
# ---------------------------------------------------------------------------

class RegionRecord(BaseModel):
    id: int
    code: str
    name: str
    population: int
    latitude: float = Field(ge=-90, le=90)
    longitude: float = Field(ge=-180, le=180)


class NeedRecord(BaseModel):
    id: int
    code: str
    region_id: int
    type: str
    quantity: int = Field(ge=0)
    priority: Priority


class AllocationRecord(BaseModel):
    need_id: int
    quantity: int = Field(ge=0)
    status: str


class IncidentRecord(BaseModel):
    id: int
    region_id: int
    name: str
    type: str
    severity: Severity
    started_at: date
    ended_at: date | None = None


class ActivityRecord(BaseModel):
    id: int
    type: str
    title: str
    description: str
    created_at: datetime


# ---------------------------------------------------------------------------
# API responses
# ---------------------------------------------------------------------------

class NeedResponse(BaseModel):
    id: int
    code: str
    type: str
    quantity: int
    allocated_quantity: int
    priority: Priority
    status: Coverage


class IncidentResponse(BaseModel):
    id: int
    name: str
    type: str
    severity: Severity
    started_at: date
    ended_at: date | None
    is_active: bool


class RegionMapResponse(BaseModel):
    """One region as shown on the map and in the regions table."""

    id: int
    code: str
    name: str
    population: int
    latitude: float
    longitude: float

    # Highest severity among the region's active incidents.
    severity: Severity | None
    coverage: Coverage
    needs_count: int
    uncovered_needs_count: int

    # Highest priority among uncovered needs; the frontend uses it to pick
    # the marker color. None means every need is covered.
    highest_uncovered_priority: Priority | None


class RegionDetailResponse(RegionMapResponse):
    """Selected-region panel: the region plus its needs and incidents."""

    needs: list[NeedResponse]
    incidents: list[IncidentResponse]


class CrisisMapSummaryResponse(BaseModel):
    total_regions: int
    critical_regions: int
    active_teams: int
    unmet_needs: int


class ActivityResponse(BaseModel):
    id: int
    type: str
    title: str
    description: str
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)
