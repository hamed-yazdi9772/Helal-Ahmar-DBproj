from collections import defaultdict
from datetime import date

from fastapi import status

from app.core.exceptions import (
    AppException,
    NotFoundException,
)
from app.schemas.teams import (
    ActivityResponse,
    ActivityWrite,
    MemberAddRequest,
    MemberRecord,
    MemberResponse,
    TeamCreateRequest,
    TeamRecord,
    TeamResponse,
    TeamSummaryResponse,
    TeamUpdateRequest,
    VolunteerResponse,
)
from app.storage.repositories.team_repository import TeamRepository


class TeamService:
    def __init__(self, repository: TeamRepository):
        self.repository = repository

    # ---------- queries ----------

    def list_teams(
        self,
        status_filter: str | None = None,
        search: str | None = None,
    ) -> list[TeamResponse]:
        teams = self.repository.list_teams()
        members_by_team = self._group_members(
            self.repository.list_members()
        )

        result = []

        for team in teams:
            if status_filter and team.status != status_filter:
                continue

            if search and not self._matches_search(team, search):
                continue

            result.append(
                self._build_team(team, members_by_team[team.id])
            )

        return result

    def get_team(self, team_id: int) -> TeamResponse:
        team = self._require_team(team_id)

        return self._build_team(
            team,
            self.repository.list_members(team_id),
        )

    def get_summary(self) -> TeamSummaryResponse:
        teams = self.list_teams()

        return TeamSummaryResponse(
            total_teams=len(teams),
            active_teams=sum(
                1 for team in teams if team.status == "active"
            ),
            total_members=sum(team.members_count for team in teams),
            total_leaders=sum(team.leaders_count for team in teams),
        )

    def list_available_volunteers(self) -> list[VolunteerResponse]:
        return [
            VolunteerResponse(id=item.id, full_name=item.full_name)
            for item in self.repository.list_available_volunteers()
        ]

    def get_activities(self, limit: int) -> list[ActivityResponse]:
        return [
            ActivityResponse(**activity.model_dump())
            for activity in self.repository.list_recent_activities(
                limit
            )
        ]

    # ---------- team commands ----------

    def create_team(self, data: TeamCreateRequest) -> TeamResponse:
        if data.code and self.repository.code_exists(data.code):
            raise AppException(
                status.HTTP_409_CONFLICT,
                "Team code already exists",
            )

        team_id = self.repository.create_team(
            data,
            ActivityWrite(
                title="ایجاد تیم جدید",
                description=f"تیم {data.name} در سامانه ثبت شد.",
            ),
        )

        return self.get_team(team_id)

    def update_team(
        self,
        team_id: int,
        data: TeamUpdateRequest,
    ) -> TeamResponse:
        self._require_team(team_id)

        self.repository.update_team(
            team_id,
            data,
            ActivityWrite(
                title="ویرایش تیم",
                description=f"اطلاعات تیم {data.name} به‌روزرسانی شد.",
            ),
        )

        return self.get_team(team_id)

    def delete_team(self, team_id: int) -> None:
        team = self._require_team(team_id)

        self.repository.delete_team(
            team_id,
            ActivityWrite(
                title="حذف تیم",
                description=f"تیم {team.name} از سامانه حذف شد.",
            ),
        )

    # ---------- member commands ----------

    def add_member(
        self,
        team_id: int,
        data: MemberAddRequest,
    ) -> TeamResponse:
        team = self._require_team(team_id)

        volunteer = self.repository.get_volunteer(data.person_id)

        if not volunteer:
            raise NotFoundException("Volunteer not found")

        if self.repository.get_membership_team_id(data.person_id):
            raise AppException(
                status.HTTP_409_CONFLICT,
                "Volunteer is already a member of a team",
            )

        if data.role == "leader" and self.repository.has_leader(
            team_id
        ):
            raise AppException(
                status.HTTP_409_CONFLICT,
                "Team already has a leader",
            )

        self.repository.add_member(
            team_id,
            data.person_id,
            data.role,
            data.joined_at or date.today(),
            ActivityWrite(
                title="افزودن داوطلب به تیم",
                description=(
                    f"{volunteer.full_name} به تیم {team.name} "
                    "اضافه شد."
                ),
            ),
        )

        return self.get_team(team_id)

    def promote_member(
        self,
        team_id: int,
        person_id: int,
    ) -> TeamResponse:
        team = self._require_team(team_id)
        member = self._require_member(team_id, person_id)

        if member.role == "leader":
            return self.get_team(team_id)

        self.repository.set_leader(
            team_id,
            person_id,
            ActivityWrite(
                title="تغییر سرپرست تیم",
                description=(
                    f"{member.full_name} به‌عنوان سرپرست تیم "
                    f"{team.name} تعیین شد."
                ),
            ),
        )

        return self.get_team(team_id)

    def remove_member(
        self,
        team_id: int,
        person_id: int,
    ) -> TeamResponse:
        team = self._require_team(team_id)
        member = self._require_member(team_id, person_id)

        # Same rule as the Team page: a team keeps its leader until
        # another member is promoted.
        if member.role == "leader":
            raise AppException(
                status.HTTP_409_CONFLICT,
                "Promote another member to leader before removing "
                "the current leader",
            )

        self.repository.remove_member(
            team_id,
            person_id,
            ActivityWrite(
                title="حذف عضو از تیم",
                description=(
                    f"{member.full_name} از تیم {team.name} "
                    "خارج شد."
                ),
            ),
        )

        return self.get_team(team_id)

    # ---------- helpers ----------

    def _require_team(self, team_id: int) -> TeamRecord:
        team = self.repository.get_team(team_id)

        if not team:
            raise NotFoundException("Team not found")

        return team

    def _require_member(
        self,
        team_id: int,
        person_id: int,
    ) -> MemberRecord:
        member = self.repository.get_member(team_id, person_id)

        if not member:
            raise NotFoundException("Member not found in this team")

        return member

    @staticmethod
    def _group_members(
        members: list[MemberRecord],
    ) -> dict[int, list[MemberRecord]]:
        grouped: dict[int, list[MemberRecord]] = defaultdict(list)

        for member in members:
            grouped[member.team_id].append(member)

        return grouped

    @staticmethod
    def _build_team(
        team: TeamRecord,
        members: list[MemberRecord],
    ) -> TeamResponse:
        return TeamResponse(
            id=team.id,
            code=team.code,
            name=team.name,
            status=team.status,
            description=team.description,
            created_at=team.created_at,
            updated_at=team.updated_at,
            members_count=len(members),
            leaders_count=sum(
                1 for member in members if member.role == "leader"
            ),
            members=[
                MemberResponse(
                    person_id=member.person_id,
                    full_name=member.full_name,
                    role=member.role,
                    joined_at=member.joined_at,
                )
                for member in members
            ],
        )

    @staticmethod
    def _matches_search(team: TeamRecord, search: str) -> bool:
        term = search.strip().casefold()

        return (
            term in team.name.casefold()
            or term in team.code.casefold()
        )
