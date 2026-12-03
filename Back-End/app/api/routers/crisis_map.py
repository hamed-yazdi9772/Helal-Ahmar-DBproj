from fastapi import APIRouter, Depends, Query

from app.schemas.crisis_map import (
    ActivityResponse,
    Coverage,
    CrisisMapSummaryResponse,
    RegionDetailResponse,
    RegionMapResponse,
    Severity,
)
from app.services.crisis_map_service import CrisisMapService

router = APIRouter(
    prefix="/crisis-map",
    tags=["Crisis Map"],
)


def get_crisis_map_service() -> CrisisMapService:
    """
    Dependency placeholder.

    The SQL Server repository will be connected here later.
    """
    raise NotImplementedError(
        "Crisis map repository is not connected yet."
    )


@router.get(
    "/regions",
    response_model=list[RegionMapResponse],
)
def list_regions(
    severity: Severity | None = None,
    coverage: Coverage | None = None,
    search: str | None = Query(default=None, max_length=100),
    service: CrisisMapService = Depends(get_crisis_map_service),
):
    return service.list_regions(
        severity=severity,
        coverage=coverage,
        search=search,
    )


@router.get(
    "/regions/{region_id}",
    response_model=RegionDetailResponse,
)
def get_region(
    region_id: int,
    service: CrisisMapService = Depends(get_crisis_map_service),
):
    return service.get_region(region_id)


@router.get(
    "/summary",
    response_model=CrisisMapSummaryResponse,
)
def get_summary(
    service: CrisisMapService = Depends(get_crisis_map_service),
):
    return service.get_summary()


@router.get(
    "/activities",
    response_model=list[ActivityResponse],
)
def get_activities(
    limit: int = Query(default=10, ge=1, le=50),
    service: CrisisMapService = Depends(get_crisis_map_service),
):
    return service.get_activities(limit)
