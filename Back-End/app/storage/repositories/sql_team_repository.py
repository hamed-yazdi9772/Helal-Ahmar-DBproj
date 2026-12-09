from datetime import date, datetime, timezone

import pyodbc
from fastapi import status

from app.core.config import settings
from app.core.exceptions import AppException
from app.schemas.teams import (
    ActivityRecord,
    ActivityWrite,
    MemberRecord,
    TeamCreateRequest,
    TeamRecord,
    TeamUpdateRequest,
    VolunteerRecord,
)
from app.storage.repositories.team_repository import TeamRepository


class SQLTeamRepository(TeamRepository):
    def __init__(self, connection):
        self.connection = connection

    @staticmethod
    def _utc_now() -> datetime:
        return datetime.now(timezone.utc).replace(tzinfo=None)

    def _fetch_all(
        self,
        query: str,
        parameters: tuple = (),
        limit: int | None = None,
    ) -> list[dict]:
        cursor = self.connection.cursor()

        try:
            cursor.execute(query, *parameters)

            columns = [column[0] for column in cursor.description]

            rows = (
                cursor.fetchmany(limit)
                if limit is not None
                else cursor.fetchall()
            )

            return [dict(zip(columns, row)) for row in rows]
        finally:
            cursor.close()

    _TEAM_SELECT = """
        SELECT
            TeamID AS id,
            Code AS code,
            Name AS name,
            Status AS status,
            Description AS description,
            CreatedAt AS created_at,
            UpdatedAt AS updated_at
        FROM Team
    """

    _MEMBER_SELECT = """
        SELECT
            tm.TeamID AS team_id,
            tm.PersonID AS person_id,
            p.FullName AS full_name,
            tm.MemberRole AS role,
            tm.JoinedAt AS joined_at
        FROM TeamMember tm
        INNER JOIN Person p ON p.PersonID = tm.PersonID
    """

    # ---------- reads ----------

    def list_teams(self) -> list[TeamRecord]:
        rows = self._fetch_all(
            self._TEAM_SELECT + " ORDER BY TeamID"
        )

        return [TeamRecord(**row) for row in rows]

    def get_team(self, team_id: int) -> TeamRecord | None:
        rows = self._fetch_all(
            self._TEAM_SELECT + " WHERE TeamID = ?",
            (team_id,),
        )

        if not rows:
            return None

        return TeamRecord(**rows[0])

    def code_exists(self, code: str) -> bool:
        rows = self._fetch_all(
            "SELECT 1 AS found FROM Team WHERE Code = ?",
            (code,),
        )

        return bool(rows)

    def list_members(
        self,
        team_id: int | None = None,
    ) -> list[MemberRecord]:
        query = self._MEMBER_SELECT
        parameters: tuple = ()

        if team_id is not None:
            query += " WHERE tm.TeamID = ?"
            parameters = (team_id,)

        # The leader first, then by membership date.
        query += """
            ORDER BY
                tm.TeamID,
                CASE tm.MemberRole WHEN 'leader' THEN 0 ELSE 1 END,
                tm.JoinedAt,
                tm.TeamMemberID
        """

        return [
            MemberRecord(**row)
            for row in self._fetch_all(query, parameters)
        ]

    def get_member(
        self,
        team_id: int,
        person_id: int,
    ) -> MemberRecord | None:
        rows = self._fetch_all(
            self._MEMBER_SELECT
            + " WHERE tm.TeamID = ? AND tm.PersonID = ?",
            (team_id, person_id),
        )

        if not rows:
            return None

        return MemberRecord(**rows[0])

    def get_membership_team_id(self, person_id: int) -> int | None:
        rows = self._fetch_all(
            "SELECT TeamID AS team_id FROM TeamMember WHERE PersonID = ?",
            (person_id,),
        )

        return int(rows[0]["team_id"]) if rows else None

    def has_leader(self, team_id: int) -> bool:
        rows = self._fetch_all(
            """
            SELECT 1 AS found
            FROM TeamMember
            WHERE TeamID = ? AND MemberRole = 'leader'
            """,
            (team_id,),
        )

        return bool(rows)

    def get_volunteer(self, person_id: int) -> VolunteerRecord | None:
        rows = self._fetch_all(
            """
            SELECT p.PersonID AS id, p.FullName AS full_name
            FROM Person p
            INNER JOIN Role r ON r.RoleID = p.RoleID
            WHERE p.PersonID = ?
              AND r.RoleName = ?
              AND p.IsActive = 1
            """,
            (person_id, settings.VOLUNTEER_ROLE),
        )

        if not rows:
            return None

        return VolunteerRecord(**rows[0])

    def list_available_volunteers(self) -> list[VolunteerRecord]:
        rows = self._fetch_all(
            """
            SELECT p.PersonID AS id, p.FullName AS full_name
            FROM Person p
            INNER JOIN Role r ON r.RoleID = p.RoleID
            WHERE r.RoleName = ?
              AND p.IsActive = 1
              AND NOT EXISTS (
                  SELECT 1 FROM TeamMember tm
                  WHERE tm.PersonID = p.PersonID
              )
            ORDER BY p.FullName, p.PersonID
            """,
            (settings.VOLUNTEER_ROLE,),
        )

        return [VolunteerRecord(**row) for row in rows]

    def list_recent_activities(
        self,
        limit: int,
    ) -> list[ActivityRecord]:
        rows = self._fetch_all(
            """
            SELECT
                ActivityID AS id,
                [Type] AS type,
                Title AS title,
                Description AS description,
                CreatedAt AS created_at
            FROM Activity
            WHERE [Type] = 'team'
            ORDER BY CreatedAt DESC, ActivityID DESC
            """,
            limit=limit,
        )

        return [ActivityRecord(**row) for row in rows]

    # ---------- writes (every write is one transaction) ----------

    @staticmethod
    def _log_activity(cursor, activity: ActivityWrite) -> None:
        cursor.execute(
            """
            INSERT INTO Activity ([Type], Title, Description)
            VALUES (?, ?, ?)
            """,
            activity.type,
            activity.title,
            activity.description,
        )

    def create_team(
        self,
        data: TeamCreateRequest,
        activity: ActivityWrite,
    ) -> int:
        cursor = self.connection.cursor()

        try:
            placeholder = f"TMP-{self._utc_now():%H%M%S%f}"[:20]

            team_id = int(
                cursor.execute(
                    """
                    INSERT INTO Team (Code, Name, Status, Description)
                    OUTPUT INSERTED.TeamID
                    VALUES (?, ?, ?, ?)
                    """,
                    data.code or placeholder,
                    data.name,
                    data.status,
                    data.description,
                ).fetchone()[0]
            )

            if data.code is None:
                code = f"T-{100 + team_id}"

                taken = cursor.execute(
                    "SELECT 1 FROM Team WHERE Code = ?",
                    code,
                ).fetchone()

                if taken:
                    code = f"T-{100 + team_id}-{team_id}"

                cursor.execute(
                    "UPDATE Team SET Code = ? WHERE TeamID = ?",
                    code,
                    team_id,
                )

            self._log_activity(cursor, activity)

            self.connection.commit()

            return team_id

        except pyodbc.IntegrityError as exc:
            self.connection.rollback()
            raise AppException(
                status.HTTP_409_CONFLICT,
                "Team code already exists",
            ) from exc

        except Exception:
            self.connection.rollback()
            raise

        finally:
            cursor.close()

    def update_team(
        self,
        team_id: int,
        data: TeamUpdateRequest,
        activity: ActivityWrite,
    ) -> None:
        cursor = self.connection.cursor()

        try:
            cursor.execute(
                """
                UPDATE Team
                SET Name = ?, Status = ?, Description = ?, UpdatedAt = ?
                WHERE TeamID = ?
                """,
                data.name,
                data.status,
                data.description,
                self._utc_now(),
                team_id,
            )

            self._log_activity(cursor, activity)

            self.connection.commit()

        except Exception:
            self.connection.rollback()
            raise

        finally:
            cursor.close()

    def delete_team(
        self,
        team_id: int,
        activity: ActivityWrite,
    ) -> None:
        cursor = self.connection.cursor()

        try:
            # Memberships are removed by ON DELETE CASCADE.
            # The volunteers (Person rows) are never touched.
            cursor.execute(
                "DELETE FROM Team WHERE TeamID = ?",
                team_id,
            )

            self._log_activity(cursor, activity)

            self.connection.commit()

        except pyodbc.IntegrityError as exc:
            self.connection.rollback()
            raise AppException(
                status.HTTP_409_CONFLICT,
                "Team could not be deleted because of related data",
            ) from exc

        except Exception:
            self.connection.rollback()
            raise

        finally:
            cursor.close()

    def add_member(
        self,
        team_id: int,
        person_id: int,
        role: str,
        joined_at: date,
        activity: ActivityWrite,
    ) -> None:
        cursor = self.connection.cursor()

        try:
            cursor.execute(
                """
                INSERT INTO TeamMember (
                    TeamID,
                    PersonID,
                    MemberRole,
                    JoinedAt
                )
                VALUES (?, ?, ?, ?)
                """,
                team_id,
                person_id,
                role,
                joined_at,
            )

            self._log_activity(cursor, activity)

            self.connection.commit()

        except pyodbc.IntegrityError as exc:
            # Unique constraints catch races that the service
            # check could not: same volunteer in two teams, or
            # two leaders in one team.
            self.connection.rollback()
            raise AppException(
                status.HTTP_409_CONFLICT,
                "Volunteer is already in a team or the team "
                "already has a leader",
            ) from exc

        except Exception:
            self.connection.rollback()
            raise

        finally:
            cursor.close()

    def set_leader(
        self,
        team_id: int,
        person_id: int,
        activity: ActivityWrite,
    ) -> None:
        cursor = self.connection.cursor()

        try:
            # Demote first, so the one-leader unique index is
            # never violated inside the transaction.
            cursor.execute(
                """
                UPDATE TeamMember
                SET MemberRole = 'member'
                WHERE TeamID = ? AND MemberRole = 'leader'
                """,
                team_id,
            )
            cursor.execute(
                """
                UPDATE TeamMember
                SET MemberRole = 'leader'
                WHERE TeamID = ? AND PersonID = ?
                """,
                team_id,
                person_id,
            )

            self._log_activity(cursor, activity)

            self.connection.commit()

        except pyodbc.IntegrityError as exc:
            self.connection.rollback()
            raise AppException(
                status.HTTP_409_CONFLICT,
                "Team leader could not be changed",
            ) from exc

        except Exception:
            self.connection.rollback()
            raise

        finally:
            cursor.close()

    def remove_member(
        self,
        team_id: int,
        person_id: int,
        activity: ActivityWrite,
    ) -> None:
        cursor = self.connection.cursor()

        try:
            cursor.execute(
                "DELETE FROM TeamMember WHERE TeamID = ? AND PersonID = ?",
                team_id,
                person_id,
            )

            self._log_activity(cursor, activity)

            self.connection.commit()

        except Exception:
            self.connection.rollback()
            raise

        finally:
            cursor.close()
