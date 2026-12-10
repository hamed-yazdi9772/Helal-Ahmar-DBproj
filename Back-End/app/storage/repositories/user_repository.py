
from types import SimpleNamespace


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
                p.CreatedAt AS created_at
            FROM Person p
            INNER JOIN Role r ON p.RoleID = r.RoleID
            WHERE p.PersonID = ?
            """,
            user_id,
        ).fetchone()

        if not row:
            return None

        return SimpleNamespace(
            id=row.id,
            name=row.name,
            email=row.email,
            phone=row.phone,
            role=row.role,
            is_active=bool(row.is_active),
            created_at=row.created_at,
        )

    def update_user(
        self,
        user_id: int,
        name: str,
        phone: str,
    ):
        cursor = self.connection.cursor()

        cursor.execute(
            """
            UPDATE Person
            SET
                FullName = ?,
                Phone = ?
            WHERE PersonID = ?
            """,
            name,
            phone,
            user_id,
        )

        self.connection.commit()

        return self.get_user_by_id(user_id)
