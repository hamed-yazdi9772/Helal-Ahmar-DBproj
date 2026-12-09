from collections import defaultdict

from fastapi import status

from app.core.exceptions import (
    AppException,
    BadRequestException,
    NotFoundException,
)
from app.schemas.crisis_map import (
    ActivityResponse,
    AllocationRecord,
    CrisisMapSummaryResponse,
    IncidentRecord,
    IncidentResponse,
    NeedRecord,
    NeedResponse,
    RegionCreateRequest,
    RegionRecord,
    RegionResponse,
    RegionUpdateRequest,
)
from app.storage.repositories.crisis_map_repository import (
    CrisisMapRepository,
)


LEVEL_RANK = {
    "low": 1,
    "medium": 2,
    "high": 3,
    "critical": 4,
}

IGNORED_ALLOCATION_STATUSES = {"cancelled"}


def _highest(levels: list[str]) -> str | None:
    if not levels:
        return None

    return max(levels, key=lambda level: LEVEL_RANK[level])


class CrisisMapService:
    def __init__(self, repository: CrisisMapRepository):
        self.repository = repository

    def list_regions(
        self,
        severity: str | None = None,
        coverage: str | None = None,
        search: str | None = None,
    ) -> list[RegionResponse]:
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

    def get_region(self, region_id: int) -> RegionResponse:
        region = self.repository.get_region(region_id)

        if not region:
            raise NotFoundException("Region not found")

        needs = self.repository.list_needs(region_id)
        allocations = self.repository.list_allocations(
            [need.id for need in needs]
        )
        incidents = self.repository.list_incidents(region_id)

        return self._build_region(
            region,
            self._build_needs(needs, allocations),
            incidents,
        )

    def create_region(
        self,
        data: RegionCreateRequest,
    ) -> RegionResponse:
        region_id = self.repository.create_region(data)

        return self.get_region(region_id)

    def update_region(
        self,
        region_id: int,
        data: RegionUpdateRequest,
    ) -> RegionResponse:
        if not self.repository.get_region(region_id):
            raise NotFoundException("Region not found")

        existing_ids = {
            need.id for need in self.repository.list_needs(region_id)
        }
        sent_ids = [
            need.id for need in data.needs if need.id is not None
        ]

        if len(sent_ids) != len(set(sent_ids)):
            raise BadRequestException("Duplicate need ids")

        if not set(sent_ids) <= existing_ids:
            raise BadRequestException(
                "A need does not belong to this region"
            )

        removed_ids = existing_ids - set(sent_ids)

        if removed_ids and self.repository.list_allocations(
            list(removed_ids)
        ):
            raise AppException(
                status.HTTP_409_CONFLICT,
                "A need that already has allocations cannot be removed",
            )

        self.repository.update_region(region_id, data)

        return self.get_region(region_id)

    def delete_region(self, region_id: int) -> None:
        if not self.repository.get_region(region_id):
            raise NotFoundException("Region not found")

        needs = self.repository.list_needs(region_id)

        if needs and self.repository.list_allocations(
            [need.id for need in needs]
        ):
            raise AppException(
                status.HTTP_409_CONFLICT,
                "A region whose needs have allocations cannot be deleted",
            )

        self.repository.delete_region(region_id)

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
        region_by_need = {need.id: need.region_id for need in needs}

        for response in self._build_needs(needs, allocations):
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
    ) -> RegionResponse:
        uncovered = [
            need for need in needs if need.status == "uncovered"
        ]

        return RegionResponse(
            id=region.id,
            code=region.code,
            name=region.name,
            population=region.population,
            lat=region.lat,
            lng=region.lng,
            severity=region.severity,
            description=region.description,
            geometry=region.geometry,
            is_custom=region.geometry is not None,
            created_at=region.created_at,
            updated_at=region.updated_at,
            coverage="uncovered" if uncovered else "covered",
            needs_count=len(needs),
            uncovered_needs_count=len(uncovered),
            highest_uncovered_priority=_highest(
                [need.priority for need in uncovered]
            ),
            needs=needs,
            incidents=[
                IncidentResponse(
                    id=incident.id,
                    type=incident.type,
                    severity=incident.severity,
                    time=incident.time,
                )
                for incident in incidents
            ],
        )

    @staticmethod
    def _matches_search(region: RegionRecord, search: str) -> bool:
        term = search.strip().casefold()

        return (
            term in region.name.casefold()
            or term in region.code.casefold()
        )
