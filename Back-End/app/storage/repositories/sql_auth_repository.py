

from datetime import datetime, timezone
from types import SimpleNamespace
import hmac

import pyodbc

from app.core.config import settings
from app.core.exceptions import BadRequestException
from app.core.security import hash_invitation_code
from app.schemas.auth import RegisterRequest, PasswordResetRecord
from app.storage.repositories.auth_repository import AuthRepository


class SQLAuthRepository(AuthRepository):

    def __init__(self, connection):
        self.connection = connection

    @staticmethod
    def _utc_now():
        return datetime.now(timezone.utc).replace(tzinfo=None)

    def get_user_by_email(self, email: str):
        cursor = self.connection.cursor()

        row = cursor.execute(
            """
            SELECT
                p.PersonID AS id,
                p.FullName AS name,
                p.Email AS email,
                p.Phone AS phone,
                p.PasswordHash AS hashed_password,
                r.RoleName AS role,
                p.IsActive AS is_active,
                p.CreatedAt AS created_at
            FROM Person p
            INNER JOIN Role r ON p.RoleID = r.RoleID
            WHERE p.Email = ?
            """,
            str(email).strip().lower(),
        ).fetchone()

        if not row:
            return None

        return SimpleNamespace(
            id=row.id,
            name=row.name,
            email=row.email,
            phone=row.phone,
            hashed_password=row.hashed_password,
            role=row.role,
            is_active=bool(row.is_active),
            created_at=row.created_at,
        )

    def create_user(
        self,
        user_data: RegisterRequest,
        hashed_password: str,
        invitation_code: str | None,
    ):
        cursor = self.connection.cursor()

        try:
            if invitation_code:
                try:
                    code_hash = hash_invitation_code(invitation_code)
                except UnicodeEncodeError:
                    raise BadRequestException(
                        "Invalid invitation code"
                    )

                invitation = cursor.execute(
                    """
                    SELECT InvitationCodeID, RoleID
                    FROM InvitationCode WITH (UPDLOCK, HOLDLOCK)
                    WHERE CodeHash = ?
                      AND IsActive = 1
                      AND UsedAt IS NULL
                      AND ExpiresAt > ?
                      AND RoleID = (
                          SELECT RoleID
                          FROM Role
                          WHERE RoleName = ?
                      )
                    """,
                    code_hash,
                    self._utc_now(),
                    settings.CRISIS_MANAGER_ROLE,
                ).fetchone()

                if not invitation:
                    raise BadRequestException(
                        "Invalid or expired invitation code"
                    )

                role_id = invitation.RoleID

            else:
                role = cursor.execute(
                    """
                    SELECT RoleID
                    FROM Role
                    WHERE RoleName = ?
                    """,
                    settings.VOLUNTEER_ROLE,
                ).fetchone()

                if not role:
                    raise RuntimeError(
                        "Volunteer role is missing from database"
                    )

                role_id = role.RoleID

            created_at = self._utc_now()

            cursor.execute(
                """
                INSERT INTO Person (
                    FullName,
                    Email,
                    Phone,
                    PasswordHash,
                    RoleID,
                    IsActive,
                    CreatedAt
                )
                VALUES (?, ?, ?, ?, ?, 1, ?)
                """,
                user_data.name,
                str(user_data.email).strip().lower(),
                user_data.phone,
                hashed_password,
                role_id,
                created_at,
            )

            person_id = cursor.execute(
                "SELECT CAST(SCOPE_IDENTITY() AS INT)"
            ).fetchone()[0]

            if invitation_code:
                cursor.execute(
                    """
                    UPDATE InvitationCode
                    SET UsedAt = ?
                    WHERE InvitationCodeID = ?
                      AND UsedAt IS NULL
                    """,
                    created_at,
                    invitation.InvitationCodeID,
                )

                if cursor.rowcount != 1:
                    raise BadRequestException(
                        "Invitation code has already been used"
                    )

            self.connection.commit()

            return self.get_user_by_email(user_data.email)

        except pyodbc.IntegrityError as exc:
            self.connection.rollback()
            raise BadRequestException(
                "Email or phone number is already registered"
            ) from exc

        except Exception:
            self.connection.rollback()
            raise

    def update_password(
        self,
        user_id: int,
        hashed_password: str,
    ):
        cursor = self.connection.cursor()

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
            self.connection.rollback()
            raise BadRequestException("User not found")

        self.connection.commit()

    def create_password_reset_code(
        self,
        user_id: int,
        code_hash: str,
        expires_at: datetime,
        created_at: datetime,
    ):
        cursor = self.connection.cursor()

        try:
            cursor.execute(
                """
                INSERT INTO PasswordResetCode (
                    PersonID,
                    CodeHash,
                    CreatedAt,
                    ExpiresAt,
                    Attempts
                )
                VALUES (?, ?, ?, ?, 0)
                """,
                user_id,
                code_hash,
                created_at,
                expires_at,
            )

            self.connection.commit()

        except Exception:
            self.connection.rollback()
            raise

    def get_password_reset_code(
        self,
        user_id: int,
    ) -> PasswordResetRecord | None:
        cursor = self.connection.cursor()

        row = cursor.execute(
            """
            SELECT CodeHash, ExpiresAt, CreatedAt, Attempts
            FROM PasswordResetCode
            WHERE PersonID = ?
            """,
            user_id,
        ).fetchone()

        if not row:
            return None

        return PasswordResetRecord(
            code_hash=row.CodeHash,
            expires_at=row.ExpiresAt,
            created_at=row.CreatedAt,
            attempts=row.Attempts,
        )

    def delete_password_reset_code(self, user_id: int):
        cursor = self.connection.cursor()

        cursor.execute(
            """
            DELETE FROM PasswordResetCode
            WHERE PersonID = ?
            """,
            user_id,
        )

        self.connection.commit()

    def update_password_reset_code(
        self,
        user_id: int,
        code_hash: str,
        expires_at: datetime,
        created_at: datetime,
    ):
        cursor = self.connection.cursor()

        cursor.execute(
            """
            UPDATE PasswordResetCode
            SET CodeHash = ?,
                ExpiresAt = ?,
                CreatedAt = ?,
                Attempts = 0
            WHERE PersonID = ?
            """,
            code_hash,
            expires_at,
            created_at,
            user_id,
        )

        self.connection.commit()

    def increment_password_reset_attempts(self, user_id: int):
        cursor = self.connection.cursor()

        cursor.execute(
            """
            UPDATE PasswordResetCode
            SET Attempts = Attempts + 1
            WHERE PersonID = ?
            """,
            user_id,
        )

        self.connection.commit()

    def reset_password_reset_attempts(self, user_id: int):
        cursor = self.connection.cursor()

        cursor.execute(
            """
            UPDATE PasswordResetCode
            SET Attempts = 0
            WHERE PersonID = ?
            """,
            user_id,
        )

        self.connection.commit()

    def _check_reset_code_locked(
        self,
        cursor,
        user_id: int,
        code_hash: str,
        now: datetime,
        max_attempts: int,
    ) -> bool:
        row = cursor.execute(
            """
            SELECT CodeHash, ExpiresAt, Attempts
            FROM PasswordResetCode WITH (UPDLOCK, HOLDLOCK)
            WHERE PersonID = ?
            """,
            user_id,
        ).fetchone()

        if not row:
            return False

        if row.ExpiresAt <= now or row.Attempts >= max_attempts:
            cursor.execute(
                """
                DELETE FROM PasswordResetCode
                WHERE PersonID = ?
                """,
                user_id,
            )
            return False

        if not hmac.compare_digest(
            str(row.CodeHash),
            str(code_hash),
        ):
            cursor.execute(
                """
                UPDATE PasswordResetCode
                SET Attempts = Attempts + 1
                WHERE PersonID = ?
                """,
                user_id,
            )

            if row.Attempts + 1 >= max_attempts:
                cursor.execute(
                    """
                    DELETE FROM PasswordResetCode
                    WHERE PersonID = ?
                    """,
                    user_id,
                )

            return False

        return True

    def verify_password_reset_code(
        self,
        user_id: int,
        code_hash: str,
        now: datetime,
        max_attempts: int,
    ) -> bool:
        cursor = self.connection.cursor()

        try:
            is_valid = self._check_reset_code_locked(
                cursor,
                user_id,
                code_hash,
                now,
                max_attempts,
            )

            self.connection.commit()
            return is_valid

        except Exception:
            self.connection.rollback()
            raise

    def complete_password_reset(
        self,
        user_id: int,
        code_hash: str,
        hashed_password: str,
        now: datetime,
        max_attempts: int,
    ):
        cursor = self.connection.cursor()

        try:
            is_valid = self._check_reset_code_locked(
                cursor,
                user_id,
                code_hash,
                now,
                max_attempts,
            )

            if not is_valid:
                self.connection.commit()
                raise BadRequestException(
                    "Invalid or expired password reset code"
                )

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

            cursor.execute(
                """
                DELETE FROM PasswordResetCode
                WHERE PersonID = ?
                """,
                user_id,
            )

            self.connection.commit()

        except BadRequestException:
            self.connection.rollback()
            raise

        except Exception:
            self.connection.rollback()
            raise
