from fastapi import APIRouter, Depends, Query, Response, status

from app.schemas.crisis_map import (
    ActivityResponse,
    Coverage,
    CrisisMapSummaryResponse,
    RegionCreateRequest,
    RegionResponse,
    RegionUpdateRequest,
    Severity,
)
from app.services.crisis_map_service import CrisisMapService
from app.storage.database.session import get_db
from app.storage.repositories.sql_crisis_map_repository import (
    SQLCrisisMapRepository,
)

router = APIRouter(
    prefix="/crisis-map",
    tags=["Crisis Map"],
)


def get_crisis_map_service(db=Depends(get_db)) -> CrisisMapService:
    repository = SQLCrisisMapRepository(db)
    return CrisisMapService(repository)


@router.get(
    "/regions",
    response_model=list[RegionResponse],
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
    response_model=RegionResponse,
)
def get_region(
    region_id: int,
    service: CrisisMapService = Depends(get_crisis_map_service),
):
    return service.get_region(region_id)


@router.post(
    "/regions",
    response_model=RegionResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_region(
    data: RegionCreateRequest,
    service: CrisisMapService = Depends(get_crisis_map_service),
):
    return service.create_region(data)


@router.put(
    "/regions/{region_id}",
    response_model=RegionResponse,
)
def update_region(
    region_id: int,
    data: RegionUpdateRequest,
    service: CrisisMapService = Depends(get_crisis_map_service),
):
    return service.update_region(region_id, data)


@router.delete(
    "/regions/{region_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
def delete_region(
    region_id: int,
    service: CrisisMapService = Depends(get_crisis_map_service),
):
    service.delete_region(region_id)

    return Response(status_code=status.HTTP_204_NO_CONTENT)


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
