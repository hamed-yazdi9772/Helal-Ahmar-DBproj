from app.schemas.crisis_map import (
    ActivityRecord,
    AllocationRecord,
    IncidentRecord,
    NeedRecord,
    RegionRecord,
)
from app.storage.repositories.crisis_map_repository import (
    CrisisMapRepository,
)


# SQL Server allows at most about 2100 parameters in one query.
# Stay well below that when building an IN (...) list.
_MAX_IN_PARAMETERS = 1000


class SQLCrisisMapRepository(CrisisMapRepository):
    """
    Read-only SQL Server access for the crisis map.

    Every query gives its columns the same names as the fields of the
    record schemas, so a row can be turned into a record directly.
    """

    def __init__(self, connection):
        self.connection = connection

    # ------------------------------------------------------------------
    # Helpers
    # ------------------------------------------------------------------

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

    # ------------------------------------------------------------------
    # Regions
    # ------------------------------------------------------------------

    _REGION_SELECT = """
        SELECT
            RegionID AS id,
            Code AS code,
            Name AS name,
            Population AS population,
            Latitude AS latitude,
            Longitude AS longitude
        FROM Region
    """

    def list_regions(self) -> list[RegionRecord]:
        rows = self._fetch_all(
            self._REGION_SELECT + " ORDER BY RegionID"
        )

        return [RegionRecord(**row) for row in rows]

    def get_region(self, region_id: int) -> RegionRecord | None:
        rows = self._fetch_all(
            self._REGION_SELECT + " WHERE RegionID = ?",
            (region_id,),
        )

        if not rows:
            return None

        return RegionRecord(**rows[0])

    # ------------------------------------------------------------------
    # Needs and allocations
    # ------------------------------------------------------------------

    def list_needs(
        self,
        region_id: int | None = None,
    ) -> list[NeedRecord]:
        query = """
            SELECT
                NeedID AS id,
                Code AS code,
                RegionID AS region_id,
                [Type] AS type,
                Quantity AS quantity,
                Priority AS priority
            FROM Need
        """
        parameters: tuple = ()

        if region_id is not None:
            query += " WHERE RegionID = ?"
            parameters = (region_id,)

        query += " ORDER BY NeedID"

        return [
            NeedRecord(**row)
            for row in self._fetch_all(query, parameters)
        ]

    def list_allocations(
        self,
        need_ids: list[int] | None = None,
    ) -> list[AllocationRecord]:
        base_query = """
            SELECT
                NeedID AS need_id,
                Quantity AS quantity,
                Status AS status
            FROM Allocation
        """

        if need_ids is None:
            rows = self._fetch_all(base_query + " ORDER BY AllocationID")
            return [AllocationRecord(**row) for row in rows]

        rows = []

        # Split a long id list into chunks to respect the parameter limit.
        for start in range(0, len(need_ids), _MAX_IN_PARAMETERS):
            chunk = need_ids[start:start + _MAX_IN_PARAMETERS]
            placeholders = ", ".join("?" for _ in chunk)

            rows.extend(
                self._fetch_all(
                    base_query
                    + f" WHERE NeedID IN ({placeholders})"
                    + " ORDER BY AllocationID",
                    tuple(chunk),
                )
            )

        return [AllocationRecord(**row) for row in rows]

    # ------------------------------------------------------------------
    # Incidents
    # ------------------------------------------------------------------

    def list_incidents(
        self,
        region_id: int | None = None,
    ) -> list[IncidentRecord]:
        query = """
            SELECT
                i.IncidentID AS id,
                ir.RegionID AS region_id,
                i.Name AS name,
                i.[Type] AS type,
                i.Severity AS severity,
                i.StartedAt AS started_at,
                i.EndedAt AS ended_at
            FROM Incident i
            INNER JOIN IncidentRegion ir
                ON ir.IncidentID = i.IncidentID
        """
        parameters: tuple = ()

        if region_id is not None:
            query += " WHERE ir.RegionID = ?"
            parameters = (region_id,)

        query += " ORDER BY i.IncidentID, ir.RegionID"

        return [
            IncidentRecord(**row)
            for row in self._fetch_all(query, parameters)
        ]

    # ------------------------------------------------------------------
    # Teams and activities
    # ------------------------------------------------------------------

    def count_active_teams(self) -> int:
        cursor = self.connection.cursor()

        try:
            row = cursor.execute(
                "SELECT COUNT(*) FROM Team WHERE Status = 'active'"
            ).fetchone()

            return int(row[0])
        finally:
            cursor.close()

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
            ORDER BY CreatedAt DESC, ActivityID DESC
            """,
            limit=limit,
        )

        return [ActivityRecord(**row) for row in rows]
