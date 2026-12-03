from collections import defaultdict

from app.core.exceptions import NotFoundException
from app.schemas.crisis_map import (
    ActivityResponse,
    AllocationRecord,
    CrisisMapSummaryResponse,
    IncidentRecord,
    IncidentResponse,
    NeedRecord,
    NeedResponse,
    RegionDetailResponse,
    RegionMapResponse,
    RegionRecord,
)
from app.storage.repositories.crisis_map_repository import (
    CrisisMapRepository,
)


# Higher number = more serious. Used for both incident severity and
# need priority, which share the same four levels.
LEVEL_RANK = {
    "low": 1,
    "medium": 2,
    "high": 3,
    "critical": 4,
}

# Allocations with these statuses do not count toward covering a need.
# Every other status (pending, approved, active, completed, ...) counts,
# which matches the current front-end behaviour.
IGNORED_ALLOCATION_STATUSES = {"cancelled"}


def _highest(levels: list[str]) -> str | None:
    """Return the most serious level in the list, or None if empty."""
    if not levels:
        return None

    return max(levels, key=lambda level: LEVEL_RANK[level])


class CrisisMapService:
    def __init__(self, repository: CrisisMapRepository):
        self.repository = repository

    # ------------------------------------------------------------------
    # Public use cases
    # ------------------------------------------------------------------

    def list_regions(
        self,
        severity: str | None = None,
        coverage: str | None = None,
        search: str | None = None,
    ) -> list[RegionMapResponse]:
        regions = self.repository.list_regions()
        needs = self.repository.list_needs()
        allocations = self.repository.list_allocations()
        incidents = self.repository.list_incidents()

        needs_by_region = self._group_needs(needs, allocations)
        incidents_by_region = self._group_incidents(incidents)

        result = []

        for region in regions:
            item = self._build_region(
                region,
                needs_by_region[region.id],
                incidents_by_region[region.id],
            )

            if severity and item.severity != severity:
                continue

            if coverage and item.coverage != coverage:
                continue

            if search and not self._matches_search(region, search):
                continue

            result.append(item)

        return result

    def get_region(self, region_id: int) -> RegionDetailResponse:
        region = self.repository.get_region(region_id)

        if not region:
            raise NotFoundException("Region not found")

        needs = self.repository.list_needs(region_id)
        allocations = self.repository.list_allocations(
            [need.id for need in needs]
        )
        incidents = self.repository.list_incidents(region_id)

        need_responses = self._build_needs(needs, allocations)
        base = self._build_region(region, need_responses, incidents)

        return RegionDetailResponse(
            **base.model_dump(),
            needs=need_responses,
            incidents=[
                self._build_incident(incident)
                for incident in incidents
            ],
        )

    def get_summary(self) -> CrisisMapSummaryResponse:
        regions = self.list_regions()

        return CrisisMapSummaryResponse(
            total_regions=len(regions),
            critical_regions=sum(
                1 for region in regions
                if region.severity == "critical"
            ),
            active_teams=self.repository.count_active_teams(),
            unmet_needs=sum(
                region.uncovered_needs_count for region in regions
            ),
        )

    def get_activities(self, limit: int) -> list[ActivityResponse]:
        activities = self.repository.list_recent_activities(limit)

        return [
            ActivityResponse(**activity.model_dump())
            for activity in activities
        ]

    # ------------------------------------------------------------------
    # Business rules
    # ------------------------------------------------------------------

    def _build_needs(
        self,
        needs: list[NeedRecord],
        allocations: list[AllocationRecord],
    ) -> list[NeedResponse]:
        allocated_by_need: dict[int, int] = defaultdict(int)

        for allocation in allocations:
            if allocation.status in IGNORED_ALLOCATION_STATUSES:
                continue

            allocated_by_need[allocation.need_id] += allocation.quantity

        responses = []

        for need in needs:
            allocated = allocated_by_need[need.id]

            responses.append(
                NeedResponse(
                    id=need.id,
                    code=need.code,
                    type=need.type,
                    quantity=need.quantity,
                    allocated_quantity=allocated,
                    priority=need.priority,
                    status=(
                        "covered"
                        if allocated >= need.quantity
                        else "uncovered"
                    ),
                )
            )

        return responses

    def _group_needs(
        self,
        needs: list[NeedRecord],
        allocations: list[AllocationRecord],
    ) -> dict[int, list[NeedResponse]]:
        grouped: dict[int, list[NeedResponse]] = defaultdict(list)
        responses = self._build_needs(needs, allocations)

        region_by_need = {need.id: need.region_id for need in needs}

        for response in responses:
            grouped[region_by_need[response.id]].append(response)

        return grouped

    def _group_incidents(
        self,
        incidents: list[IncidentRecord],
    ) -> dict[int, list[IncidentRecord]]:
        grouped: dict[int, list[IncidentRecord]] = defaultdict(list)

        for incident in incidents:
            grouped[incident.region_id].append(incident)

        return grouped

    def _build_region(
        self,
        region: RegionRecord,
        needs: list[NeedResponse],
        incidents: list[IncidentRecord],
    ) -> RegionMapResponse:
        uncovered = [
            need for need in needs if need.status == "uncovered"
        ]

        # Region severity = most serious ACTIVE incident affecting it.
        severity = _highest([
            incident.severity
            for incident in incidents
            if incident.ended_at is None
        ])

        return RegionMapResponse(
            id=region.id,
            code=region.code,
            name=region.name,
            population=region.population,
            latitude=region.latitude,
            longitude=region.longitude,
            severity=severity,
            # A region with no needs counts as covered.
            coverage="uncovered" if uncovered else "covered",
            needs_count=len(needs),
            uncovered_needs_count=len(uncovered),
            highest_uncovered_priority=_highest(
                [need.priority for need in uncovered]
            ),
        )

    @staticmethod
    def _build_incident(incident: IncidentRecord) -> IncidentResponse:
        return IncidentResponse(
            id=incident.id,
            name=incident.name,
            type=incident.type,
            severity=incident.severity,
            started_at=incident.started_at,
            ended_at=incident.ended_at,
            is_active=incident.ended_at is None,
        )

    @staticmethod
    def _matches_search(region: RegionRecord, search: str) -> bool:
        term = search.strip().casefold()

        return (
            term in region.name.casefold()
            or term in region.code.casefold()
        )
