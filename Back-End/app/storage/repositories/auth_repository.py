
from abc import ABC, abstractmethod
from datetime import datetime

from app.schemas.auth import RegisterRequest, PasswordResetRecord


class AuthRepository(ABC):

    @abstractmethod
    def get_user_by_email(self, email: str):
        pass

    @abstractmethod
    def create_user(
        self,
        user_data: RegisterRequest,
        hashed_password: str,
        role: str,
    ):
        pass

    @abstractmethod
    def update_password(
        self,
        user_id: int,
        hashed_password: str,
    ):
        pass

    @abstractmethod
    def get_role_by_invitation_code(
        self,
        invitation_code: str,
    ) -> str | None:
        pass

    # Password reset methods

    @abstractmethod
    def create_password_reset_code(
        self,
        user_id: int,
        code_hash: str,
        expires_at: datetime,
        created_at: datetime,
    ):
        pass

    @abstractmethod
    def get_password_reset_code(
        self,
        user_id: int,
    ) -> PasswordResetRecord | None:
        pass

    @abstractmethod
    def delete_password_reset_code(
        self,
        user_id: int,
    ):
        pass

    @abstractmethod
    def update_password_reset_code(
        self,
        user_id: int,
        code_hash: str,
        expires_at: datetime,
        created_at: datetime,
    ):
        pass

    @abstractmethod
    def increment_password_reset_attempts(
        self,
        user_id: int,
    ):
        pass

    @abstractmethod
    def reset_password_reset_attempts(
        self,
        user_id: int,
    ):
        pass
