import json
from datetime import datetime, timezone
from uuid import uuid4

import pyodbc
from fastapi import status

from app.core.exceptions import AppException
from app.schemas.crisis_map import (
    ActivityRecord,
    AllocationRecord,
    IncidentRecord,
    IncidentWrite,
    NeedRecord,
    NeedWrite,
    RegionCreateRequest,
    RegionRecord,
    RegionUpdateRequest,
)
from app.storage.repositories.crisis_map_repository import (
    CrisisMapRepository,
)


_MAX_IN_PARAMETERS = 1000


class SQLCrisisMapRepository(CrisisMapRepository):
    def __init__(self, connection):
        self.connection = connection

    @staticmethod
    def _utc_now() -> datetime:
        return datetime.now(timezone.utc).replace(tzinfo=None)

    @staticmethod
    def _geometry_text(geometry: dict | None) -> str | None:
        if geometry is None:
            return None

        return json.dumps(
            geometry,
            ensure_ascii=False,
            separators=(",", ":"),
        )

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

    _REGION_SELECT = """
        SELECT
            RegionID AS id,
            Code AS code,
            Name AS name,
            Population AS population,
            Latitude AS lat,
            Longitude AS lng,
            Severity AS severity,
            Description AS description,
            Geometry AS geometry,
            CreatedAt AS created_at,
            UpdatedAt AS updated_at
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

    def list_needs(
        self,
        region_id: int | None = None,
    ) -> list[NeedRecord]:
        query = """
            SELECT
                NeedID AS id,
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

    def list_incidents(
        self,
        region_id: int | None = None,
    ) -> list[IncidentRecord]:
        query = """
            SELECT
                IncidentID AS id,
                RegionID AS region_id,
                [Type] AS type,
                Severity AS severity,
                OccurrenceTime AS [time]
            FROM RegionIncident
        """
        parameters: tuple = ()

        if region_id is not None:
            query += " WHERE RegionID = ?"
            parameters = (region_id,)

        query += " ORDER BY IncidentID"

        return [
            IncidentRecord(**row)
            for row in self._fetch_all(query, parameters)
        ]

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

    def create_region(self, data: RegionCreateRequest) -> int:
        cursor = self.connection.cursor()

        try:
            region_id = cursor.execute(
                """
                INSERT INTO Region (
                    Code,
                    Name,
                    Population,
                    Latitude,
                    Longitude,
                    Severity,
                    Description,
                    Geometry
                )
                OUTPUT INSERTED.RegionID
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """,
                f"TMP-{uuid4().hex[:12]}",
                data.name,
                data.population,
                data.lat,
                data.lng,
                data.severity,
                data.description,
                self._geometry_text(data.geometry),
            ).fetchone()[0]

            region_id = int(region_id)

            cursor.execute(
                "UPDATE Region SET Code = ? WHERE RegionID = ?",
                f"R-{region_id:03d}",
                region_id,
            )

            for need in data.needs:
                self._insert_need(cursor, region_id, need)

            for incident in data.incidents:
                self._insert_incident(cursor, region_id, incident)

            self.connection.commit()

            return region_id

        except Exception:
            self.connection.rollback()
            raise

        finally:
            cursor.close()

    def update_region(
        self,
        region_id: int,
        data: RegionUpdateRequest,
    ) -> None:
        cursor = self.connection.cursor()

        try:
            assignments = [
                "Name = ?",
                "Population = ?",
                "Severity = ?",
                "Description = ?",
                "UpdatedAt = ?",
            ]
            values: list = [
                data.name,
                data.population,
                data.severity,
                data.description,
                self._utc_now(),
            ]

            if data.lat is not None:
                assignments.extend(["Latitude = ?", "Longitude = ?"])
                values.extend([data.lat, data.lng])

            if data.geometry is not None:
                assignments.append("Geometry = ?")
                values.append(self._geometry_text(data.geometry))

            cursor.execute(
                f"UPDATE Region SET {', '.join(assignments)} "
                "WHERE RegionID = ?",
                *values,
                region_id,
            )

            existing_ids = {
                row[0]
                for row in cursor.execute(
                    "SELECT NeedID FROM Need WHERE RegionID = ?",
                    region_id,
                ).fetchall()
            }
            kept_ids = set()

            for need in data.needs:
                if need.id is not None and need.id in existing_ids:
                    cursor.execute(
                        """
                        UPDATE Need
                        SET [Type] = ?, Quantity = ?, Priority = ?
                        WHERE NeedID = ? AND RegionID = ?
                        """,
                        need.type,
                        need.quantity,
                        need.priority,
                        need.id,
                        region_id,
                    )
                    kept_ids.add(need.id)
                else:
                    self._insert_need(cursor, region_id, need)

            for need_id in existing_ids - kept_ids:
                cursor.execute(
                    "DELETE FROM Need WHERE NeedID = ?",
                    need_id,
                )

            cursor.execute(
                "DELETE FROM RegionIncident WHERE RegionID = ?",
                region_id,
            )

            for incident in data.incidents:
                self._insert_incident(cursor, region_id, incident)

            self.connection.commit()

        except pyodbc.IntegrityError as exc:
            self.connection.rollback()
            raise AppException(
                status.HTTP_409_CONFLICT,
                "Region could not be updated because of related data",
            ) from exc

        except Exception:
            self.connection.rollback()
            raise

        finally:
            cursor.close()

    def delete_region(self, region_id: int) -> None:
        cursor = self.connection.cursor()

        try:
            cursor.execute(
                "DELETE FROM RegionIncident WHERE RegionID = ?",
                region_id,
            )
            cursor.execute(
                "DELETE FROM Need WHERE RegionID = ?",
                region_id,
            )
            cursor.execute(
                "DELETE FROM Region WHERE RegionID = ?",
                region_id,
            )

            self.connection.commit()

        except pyodbc.IntegrityError as exc:
            self.connection.rollback()
            raise AppException(
                status.HTTP_409_CONFLICT,
                "Region could not be deleted because of related data",
            ) from exc

        except Exception:
            self.connection.rollback()
            raise

        finally:
            cursor.close()

    @staticmethod
    def _insert_need(cursor, region_id: int, need: NeedWrite) -> None:
        cursor.execute(
            """
            INSERT INTO Need (RegionID, [Type], Quantity, Priority)
            VALUES (?, ?, ?, ?)
            """,
            region_id,
            need.type,
            need.quantity,
            need.priority,
        )

    @staticmethod
    def _insert_incident(
        cursor,
        region_id: int,
        incident: IncidentWrite,
    ) -> None:
        cursor.execute(
            """
            INSERT INTO RegionIncident (
                RegionID,
                [Type],
                Severity,
                OccurrenceTime
            )
            VALUES (?, ?, ?, ?)
            """,
            region_id,
            incident.type,
            incident.severity,
            incident.time,
        )
