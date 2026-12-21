import json
from datetime import datetime, timezone
from typing import Annotated, Literal

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    StringConstraints,
    field_validator,
    model_validator,
)
from pydantic.alias_generators import to_camel


Severity = Literal["critical", "high", "medium", "low"]
Priority = Literal["critical", "high", "medium", "low"]
IncidentSeverity = Literal["کم", "متوسط", "زیاد", "بحرانی"]
Coverage = Literal["covered", "uncovered"]

ShortText = Annotated[
    str,
    StringConstraints(
        strip_whitespace=True,
        min_length=1,
        max_length=100,
    ),
]


def _as_utc(value: datetime | None) -> datetime | None:
    if value is not None and value.tzinfo is None:
        return value.replace(tzinfo=timezone.utc)

    return value


def _check_geometry(geometry: dict | None) -> dict | None:
    if geometry is None:
        return None

    if geometry.get("type") != "Polygon":
        raise ValueError("geometry must be a GeoJSON Polygon")

    rings = geometry.get("coordinates")

    if not isinstance(rings, list) or not rings:
        raise ValueError("geometry must have coordinates")

    for ring in rings:
        if not isinstance(ring, list) or len(ring) < 4:
            raise ValueError(
                "every polygon ring needs at least 4 positions"
            )

        for position in ring:
            valid = (
                isinstance(position, list)
                and len(position) >= 2
                and all(
                    isinstance(number, (int, float))
                    and not isinstance(number, bool)
                    for number in position[:2]
                )
            )

            if not valid:
                raise ValueError(
                    "every position must be [longitude, latitude]"
                )

            longitude, latitude = position[0], position[1]

            if not -180 <= longitude <= 180 or not -90 <= latitude <= 90:
                raise ValueError("position is outside valid range")

    return geometry


class CamelModel(BaseModel):
    model_config = ConfigDict(
        alias_generator=to_camel,
        populate_by_name=True,
    )


class RegionRecord(BaseModel):
    id: int
    code: str
    name: str
    population: int
    lat: float
    lng: float
    severity: Severity
    description: str
    geometry: dict | None = None
    created_at: datetime
    updated_at: datetime | None = None

    @field_validator("geometry", mode="before")
    @classmethod
    def load_geometry(cls, value):
        if isinstance(value, str):
            return json.loads(value) if value else None

        return value

    @field_validator("created_at", "updated_at")
    @classmethod
    def make_utc(cls, value):
        return _as_utc(value)


class NeedRecord(BaseModel):
    id: int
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
    type: str
    severity: IncidentSeverity
    time: str


class ActivityRecord(BaseModel):
    id: int
    type: str
    title: str
    description: str
    created_at: datetime

    @field_validator("created_at")
    @classmethod
    def make_utc(cls, value):
        return _as_utc(value)


class NeedWrite(CamelModel):
    id: int | None = None
    type: ShortText
    quantity: int = Field(ge=0)
    priority: Priority = "medium"


class IncidentWrite(CamelModel):
    type: ShortText
    severity: IncidentSeverity = "متوسط"
    time: ShortText


class RegionCreateRequest(CamelModel):
    name: ShortText
    population: int = Field(default=0, ge=0)
    severity: Severity
    description: str = Field(default="", max_length=1000)
    lat: float = Field(ge=-90, le=90)
    lng: float = Field(ge=-180, le=180)
    geometry: dict | None = None
    needs: list[NeedWrite] = Field(default_factory=list)
    incidents: list[IncidentWrite] = Field(default_factory=list)

    @field_validator("geometry")
    @classmethod
    def validate_geometry(cls, value):
        return _check_geometry(value)


class RegionUpdateRequest(CamelModel):
    name: ShortText
    population: int = Field(default=0, ge=0)
    severity: Severity
    description: str = Field(default="", max_length=1000)
    lat: float | None = Field(default=None, ge=-90, le=90)
    lng: float | None = Field(default=None, ge=-180, le=180)
    geometry: dict | None = None
    needs: list[NeedWrite] = Field(default_factory=list)
    incidents: list[IncidentWrite] = Field(default_factory=list)

    @field_validator("geometry")
    @classmethod
    def validate_geometry(cls, value):
        return _check_geometry(value)

    @model_validator(mode="after")
    def check_coordinates(self):
        if (self.lat is None) != (self.lng is None):
            raise ValueError("lat and lng must be sent together")

        return self


class NeedResponse(CamelModel):
    id: int
    type: str
    quantity: int
    allocated_quantity: int
    priority: Priority
    status: Coverage


class IncidentResponse(CamelModel):
    id: int
    type: str
    severity: IncidentSeverity
    time: str


class RegionResponse(CamelModel):
    id: int
    code: str
    name: str
    population: int
    lat: float
    lng: float
    severity: Severity
    description: str
    geometry: dict | None
    is_custom: bool
    created_at: datetime
    updated_at: datetime | None
    coverage: Coverage
    needs_count: int
    uncovered_needs_count: int
    highest_uncovered_priority: Priority | None
    needs: list[NeedResponse]
    incidents: list[IncidentResponse]


class CrisisMapSummaryResponse(CamelModel):
    total_regions: int
    critical_regions: int
    active_teams: int
    unmet_needs: int


class ActivityResponse(CamelModel):
    id: int
    type: str
    title: str
    description: str
    created_at: datetime
