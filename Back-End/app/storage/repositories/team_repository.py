from abc import ABC, abstractmethod
from datetime import date

from app.schemas.teams import (
    ActivityRecord,
    ActivityWrite,
    MemberRecord,
    TeamCreateRequest,
    TeamRecord,
    TeamUpdateRequest,
    VolunteerRecord,
)


class TeamRepository(ABC):
    @abstractmethod
    def list_teams(self) -> list[TeamRecord]:
        pass

    @abstractmethod
    def get_team(self, team_id: int) -> TeamRecord | None:
        pass

    @abstractmethod
    def code_exists(self, code: str) -> bool:
        pass

    @abstractmethod
    def list_members(
        self,
        team_id: int | None = None,
    ) -> list[MemberRecord]:
        pass

    @abstractmethod
    def get_member(
        self,
        team_id: int,
        person_id: int,
    ) -> MemberRecord | None:
        pass

    @abstractmethod
    def get_membership_team_id(self, person_id: int) -> int | None:
        pass

    @abstractmethod
    def has_leader(self, team_id: int) -> bool:
        pass

    @abstractmethod
    def get_volunteer(self, person_id: int) -> VolunteerRecord | None:
        pass

    @abstractmethod
    def list_available_volunteers(self) -> list[VolunteerRecord]:
        pass

    @abstractmethod
    def list_recent_activities(
        self,
        limit: int,
    ) -> list[ActivityRecord]:
        pass

    @abstractmethod
    def create_team(
        self,
        data: TeamCreateRequest,
        activity: ActivityWrite,
    ) -> int:
        pass

    @abstractmethod
    def update_team(
        self,
        team_id: int,
        data: TeamUpdateRequest,
        activity: ActivityWrite,
    ) -> None:
        pass

    @abstractmethod
    def delete_team(
        self,
        team_id: int,
        activity: ActivityWrite,
    ) -> None:
        pass

    @abstractmethod
    def add_member(
        self,
        team_id: int,
        person_id: int,
        role: str,
        joined_at: date,
        activity: ActivityWrite,
    ) -> None:
        pass

    @abstractmethod
    def set_leader(
        self,
        team_id: int,
        person_id: int,
        activity: ActivityWrite,
    ) -> None:
        pass

    @abstractmethod
    def remove_member(
        self,
        team_id: int,
        person_id: int,
        activity: ActivityWrite,
    ) -> None:
        pass
