from abc import ABC, abstractmethod

from app.schemas.crisis_map import (
    ActivityRecord,
    AllocationRecord,
    IncidentRecord,
    NeedRecord,
    RegionRecord,
)


class CrisisMapRepository(ABC):
    """
    Read-only data access needed by the crisis map.

    The SQL Server implementation will be added later.
    """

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
        """Return all needs, or only the needs of one region."""
        pass

    @abstractmethod
    def list_allocations(
        self,
        need_ids: list[int] | None = None,
    ) -> list[AllocationRecord]:
        """Return all allocations, or only those of the given needs."""
        pass

    @abstractmethod
    def list_incidents(
        self,
        region_id: int | None = None,
    ) -> list[IncidentRecord]:
        """Return all incidents, or only those affecting one region."""
        pass

    @abstractmethod
    def count_active_teams(self) -> int:
        pass

    @abstractmethod
    def list_recent_activities(
        self,
        limit: int,
    ) -> list[ActivityRecord]:
        """Return the newest activities first."""
        pass
