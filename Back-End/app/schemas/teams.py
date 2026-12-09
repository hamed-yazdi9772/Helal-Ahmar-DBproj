from datetime import date, datetime, timezone
from typing import Annotated, Literal

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    StringConstraints,
    field_validator,
)
from pydantic.alias_generators import to_camel


TeamStatus = Literal["active", "standby", "inactive"]
MemberRole = Literal["leader", "member"]

ShortText = Annotated[
    str,
    StringConstraints(
        strip_whitespace=True,
        min_length=1,
        max_length=100,
    ),
]

TeamCode = Annotated[
    str,
    StringConstraints(
        strip_whitespace=True,
        pattern=r"^[A-Za-z0-9][A-Za-z0-9_-]{0,19}$",
    ),
]


def _as_utc(value: datetime | None) -> datetime | None:
    if value is not None and value.tzinfo is None:
        return value.replace(tzinfo=timezone.utc)

    return value


class CamelModel(BaseModel):
    model_config = ConfigDict(
        alias_generator=to_camel,
        populate_by_name=True,
    )


# ---------- records (what the repository returns) ----------

class TeamRecord(BaseModel):
    id: int
    code: str
    name: str
    status: TeamStatus
    description: str
    created_at: datetime
    updated_at: datetime | None = None

    @field_validator("created_at", "updated_at")
    @classmethod
    def make_utc(cls, value):
        return _as_utc(value)


class MemberRecord(BaseModel):
    team_id: int
    person_id: int
    full_name: str
    role: MemberRole
    joined_at: date


class VolunteerRecord(BaseModel):
    id: int
    full_name: str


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


class ActivityWrite(BaseModel):
    type: str = "team"
    title: str = Field(max_length=200)
    description: str = Field(max_length=500)


# ---------- requests ----------

class TeamCreateRequest(CamelModel):
    # Optional: when it is not sent the backend generates T-1xx.
    code: TeamCode | None = None
    name: ShortText
    status: TeamStatus = "active"
    description: str = Field(default="", max_length=500)


class TeamUpdateRequest(CamelModel):
    name: ShortText
    status: TeamStatus
    description: str = Field(default="", max_length=500)


class MemberAddRequest(CamelModel):
    person_id: int = Field(gt=0)
    role: MemberRole = "member"
    joined_at: date | None = None


# ---------- responses ----------

class MemberResponse(CamelModel):
    person_id: int
    full_name: str
    role: MemberRole
    joined_at: date


class TeamResponse(CamelModel):
    id: int
    code: str
    name: str
    status: TeamStatus
    description: str
    created_at: datetime
    updated_at: datetime | None
    members_count: int
    leaders_count: int
    members: list[MemberResponse]


class VolunteerResponse(CamelModel):
    id: int
    full_name: str


class TeamSummaryResponse(CamelModel):
    total_teams: int
    active_teams: int
    total_members: int
    total_leaders: int


class ActivityResponse(CamelModel):
    id: int
    type: str
    title: str
    description: str
    created_at: datetime
