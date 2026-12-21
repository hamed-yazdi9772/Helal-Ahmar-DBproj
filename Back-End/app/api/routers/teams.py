from fastapi import APIRouter, Depends, Query, Response, status

from app.schemas.teams import (
    ActivityResponse,
    MemberAddRequest,
    TeamCreateRequest,
    TeamResponse,
    TeamStatus,
    TeamSummaryResponse,
    TeamUpdateRequest,
    VolunteerResponse,
)
from app.services.team_service import TeamService
from app.storage.database.session import get_db
from app.storage.repositories.sql_team_repository import (
    SQLTeamRepository,
)

router = APIRouter(
    prefix="/teams",
    tags=["Teams"],
)


def get_team_service(db=Depends(get_db)) -> TeamService:
    repository = SQLTeamRepository(db)
    return TeamService(repository)


# Fixed paths are declared before /{team_id} so they are not
# mistaken for a team id.

@router.get(
    "/summary",
    response_model=TeamSummaryResponse,
)
def get_summary(
    service: TeamService = Depends(get_team_service),
):
    return service.get_summary()


@router.get(
    "/activities",
    response_model=list[ActivityResponse],
)
def get_activities(
    limit: int = Query(default=10, ge=1, le=50),
    service: TeamService = Depends(get_team_service),
):
    return service.get_activities(limit)


@router.get(
    "/volunteers/available",
    response_model=list[VolunteerResponse],
)
def list_available_volunteers(
    service: TeamService = Depends(get_team_service),
):
    return service.list_available_volunteers()


@router.get(
    "",
    response_model=list[TeamResponse],
)
def list_teams(
    status_filter: TeamStatus | None = Query(
        default=None,
        alias="status",
    ),
    search: str | None = Query(default=None, max_length=100),
    service: TeamService = Depends(get_team_service),
):
    return service.list_teams(
        status_filter=status_filter,
        search=search,
    )


@router.get(
    "/{team_id}",
    response_model=TeamResponse,
)
def get_team(
    team_id: int,
    service: TeamService = Depends(get_team_service),
):
    return service.get_team(team_id)


@router.post(
    "",
    response_model=TeamResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_team(
    data: TeamCreateRequest,
    service: TeamService = Depends(get_team_service),
):
    return service.create_team(data)


@router.put(
    "/{team_id}",
    response_model=TeamResponse,
)
def update_team(
    team_id: int,
    data: TeamUpdateRequest,
    service: TeamService = Depends(get_team_service),
):
    return service.update_team(team_id, data)


@router.delete(
    "/{team_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
def delete_team(
    team_id: int,
    service: TeamService = Depends(get_team_service),
):
    service.delete_team(team_id)

    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post(
    "/{team_id}/members",
    response_model=TeamResponse,
    status_code=status.HTTP_201_CREATED,
)
def add_member(
    team_id: int,
    data: MemberAddRequest,
    service: TeamService = Depends(get_team_service),
):
    return service.add_member(team_id, data)


@router.patch(
    "/{team_id}/members/{person_id}/leader",
    response_model=TeamResponse,
)
def promote_member(
    team_id: int,
    person_id: int,
    service: TeamService = Depends(get_team_service),
):
    return service.promote_member(team_id, person_id)


@router.delete(
    "/{team_id}/members/{person_id}",
    response_model=TeamResponse,
)
def remove_member(
    team_id: int,
    person_id: int,
    service: TeamService = Depends(get_team_service),
):
    return service.remove_member(team_id, person_id)
