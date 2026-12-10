
from types import SimpleNamespace

import pyodbc

from app.core.exceptions import BadRequestException


class UserRepository:

    def __init__(self, connection):
        self.connection = connection

    def get_user_by_id(self, user_id: int):
        cursor = self.connection.cursor()

        row = cursor.execute(
            """
            SELECT
                p.PersonID AS id,
                p.FullName AS name,
                p.Email AS email,
                p.Phone AS phone,
                r.RoleName AS role,
                p.IsActive AS is_active,
                p.CreatedAt AS created_at,
                p.Username AS username,
                p.City AS city,
                p.BirthDate AS birth_date
            FROM Person p
            INNER JOIN Role r ON p.RoleID = r.RoleID
            WHERE p.PersonID = ?
            """,
            user_id,
        ).fetchone()

        if not row:
            return None

        skill_rows = cursor.execute(
            """
            SELECT SkillName, SkillLevel
            FROM PersonSkill
            WHERE PersonID = ?
            ORDER BY SkillName
            """,
            user_id,
        ).fetchall()

        skills = [
            SimpleNamespace(
                skill_name=skill.SkillName,
                skill_level=skill.SkillLevel,
            )
            for skill in skill_rows
        ]

        return SimpleNamespace(
            id=row.id,
            name=row.name,
            email=row.email,
            phone=row.phone,
            role=row.role,
            is_active=bool(row.is_active),
            created_at=row.created_at,
            username=row.username,
            city=row.city,
            birth_date=row.birth_date,
            skills=skills,
        )

    def update_user(
        self,
        user_id: int,
        name: str,
        phone: str,
        username: str | None,
        city: str | None,
        birth_date,
    ):
        cursor = self.connection.cursor()

        try:
            cursor.execute(
                """
                UPDATE Person
                SET
                    FullName = ?,
                    Phone = ?,
                    Username = ?,
                    City = ?,
                    BirthDate = ?
                WHERE PersonID = ?
                """,
                name,
                phone,
                username,
                city,
                birth_date,
                user_id,
            )

            if cursor.rowcount != 1:
                raise BadRequestException("User not found")

            self.connection.commit()

            return self.get_user_by_id(user_id)

        except pyodbc.IntegrityError as exc:
            self.connection.rollback()
            raise BadRequestException(
                "Username or phone number is already registered"
            ) from exc

        except Exception:
            self.connection.rollback()
            raise

    def replace_user_skills(
        self,
        user_id: int,
        skills: list,
    ):
        cursor = self.connection.cursor()

        try:
            cursor.execute(
                "DELETE FROM PersonSkill WHERE PersonID = ?",
                user_id,
            )

            for skill in skills:
                cursor.execute(
                    """
                    INSERT INTO PersonSkill (
                        PersonID,
                        SkillName,
                        SkillLevel
                    )
                    VALUES (?, ?, ?)
                    """,
                    user_id,
                    skill.skill_name,
                    skill.skill_level,
                )

            self.connection.commit()

            return self.get_user_by_id(user_id).skills

        except Exception:
            self.connection.rollback()
            raise

    def get_password_hash(self, user_id: int):
        cursor = self.connection.cursor()

        row = cursor.execute(
            """
            SELECT PasswordHash
            FROM Person
            WHERE PersonID = ?
            """,
            user_id,
        ).fetchone()

        return row.PasswordHash if row else None

    def update_password(
        self,
        user_id: int,
        hashed_password: str,
    ):
        cursor = self.connection.cursor()

        try:
            cursor.execute(
                """
                UPDATE Person
                SET PasswordHash = ?
                WHERE PersonID = ?
                """,
                hashed_password,
                user_id,
            )

            if cursor.rowcount != 1:
                raise BadRequestException("User not found")

            self.connection.commit()

        except Exception:
            self.connection.rollback()
            raise
