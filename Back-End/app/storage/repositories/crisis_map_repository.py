from abc import ABC, abstractmethod

from app.schemas.crisis_map import (
    ActivityRecord,
    AllocationRecord,
    IncidentRecord,
    NeedRecord,
    RegionCreateRequest,
    RegionRecord,
    RegionUpdateRequest,
)


class CrisisMapRepository(ABC):
    @abstractmethod
    def list_regions(self) -> list[RegionRecord]:
        pass

    @abstractmethod
    def get_region(
        self,
        region_id: int,
    ) -> RegionRecord | None:
        pass

    @abstractmethod
    def list_needs(
        self,
        region_id: int | None = None,
    ) -> list[NeedRecord]:
        pass

    @abstractmethod
    def list_allocations(
        self,
        need_ids: list[int] | None = None,
    ) -> list[AllocationRecord]:
        pass

    @abstractmethod
    def list_incidents(
        self,
        region_id: int | None = None,
    ) -> list[IncidentRecord]:
        pass

    @abstractmethod
    def count_active_teams(self) -> int:
        pass

    @abstractmethod
    def list_recent_activities(
        self,
        limit: int,
    ) -> list[ActivityRecord]:
        pass

    @abstractmethod
    def create_region(
        self,
        data: RegionCreateRequest,
    ) -> int:
        pass

    @abstractmethod
    def update_region(
        self,
        region_id: int,
        data: RegionUpdateRequest,
    ) -> None:
        pass

    @abstractmethod
    def delete_region(
        self,
        region_id: int,
    ) -> None:
        pass
