
from datetime import datetime, timedelta, timezone

from app.core.config import settings
from app.core.exceptions import (
    BadRequestException,
    UnauthorizedException,
)
from app.core.security import (
    hash_password,
    verify_password,
    create_access_token,
    generate_reset_code,
    hash_reset_code,
    verify_reset_code,
)
from app.schemas.auth import RegisterRequest, LoginRequest
from app.storage.repositories.auth_repository import AuthRepository


class AuthService:
    def __init__(self, repository: AuthRepository):
        self.repository = repository

    def register(self, data: RegisterRequest):
        existing_user = self.repository.get_user_by_email(data.email)

        if existing_user:
            raise BadRequestException("Email is already registered")

        role = settings.VOLUNTEER_ROLE

        if data.invite_code:
            invitation_role = (
                self.repository.get_role_by_invitation_code(
                    data.invite_code
                )
            )

            if invitation_role != settings.CRISIS_MANAGER_ROLE:
                raise BadRequestException("Invalid invitation code")

            role = settings.CRISIS_MANAGER_ROLE

        hashed_password = hash_password(data.password)

        return self.repository.create_user(
            user_data=data,
            hashed_password=hashed_password,
            role=role,
        )

    def login(self, data: LoginRequest):
        user = self.repository.get_user_by_email(data.email)

        if not user:
            raise UnauthorizedException("Invalid email or password")

        if not verify_password(data.password, user.hashed_password):
            raise UnauthorizedException("Invalid email or password")

        if not user.is_active:
            raise UnauthorizedException("User account is inactive")

        token = create_access_token(
            user_id=user.id,
            role=user.role,
        )

        return {
            "access_token": token,
            "token_type": "bearer",
            "user": user,
        }

    def request_password_reset(self, email: str):
        generic_message = {
            "message": "If the account exists, a reset code will be sent."
        }

        user = self.repository.get_user_by_email(email)

        if not user:
            return generic_message

        now = datetime.now(timezone.utc)

        existing_code = self.repository.get_password_reset_code(
            user.id
        )

        if existing_code:
            created_at = existing_code.created_at

            if created_at.tzinfo is None:
                created_at = created_at.replace(tzinfo=timezone.utc)

            cooldown = timedelta(
                seconds=settings.PASSWORD_RESET_RESEND_COOLDOWN_SECONDS
            )

            if now < created_at + cooldown:
                return generic_message

        code = generate_reset_code()
        code_hash = hash_reset_code(code)

        expires_at = now + timedelta(
            minutes=settings.PASSWORD_RESET_CODE_EXPIRE_MINUTES
        )

        if existing_code:
            self.repository.update_password_reset_code(
                user_id=user.id,
                code_hash=code_hash,
                expires_at=expires_at,
                created_at=now,
            )
        else:
            self.repository.create_password_reset_code(
                user_id=user.id,
                code_hash=code_hash,
                expires_at=expires_at,
                created_at=now,
            )

        self.repository.reset_password_reset_attempts(user.id)

        # Email delivery must be implemented separately.
        # Never return the reset code in the API response.

        return generic_message

    def verify_password_reset_code(
        self,
        email: str,
        code: str,
    ):
        user = self.repository.get_user_by_email(email)

        if not user:
            raise BadRequestException("Invalid or expired reset code")

        reset_data = self.repository.get_password_reset_code(
            user.id
        )

        if not reset_data:
            raise BadRequestException("Invalid or expired reset code")

        now = datetime.now(timezone.utc)
        expires_at = reset_data.expires_at

        if expires_at.tzinfo is None:
            expires_at = expires_at.replace(tzinfo=timezone.utc)

        if expires_at <= now:
            self.repository.delete_password_reset_code(user.id)
            raise BadRequestException("Invalid or expired reset code")

        if reset_data.attempts >= settings.PASSWORD_RESET_MAX_ATTEMPTS:
            self.repository.delete_password_reset_code(user.id)
            raise BadRequestException("Invalid or expired reset code")

        if not verify_reset_code(code, reset_data.code_hash):
            self.repository.increment_password_reset_attempts(user.id)

            if (
                reset_data.attempts + 1
                >= settings.PASSWORD_RESET_MAX_ATTEMPTS
            ):
                self.repository.delete_password_reset_code(user.id)

            raise BadRequestException("Invalid or expired reset code")

        return {
            "message": "Reset code is valid"
        }

    def reset_password(
        self,
        email: str,
        code: str,
        password: str,
    ):
        self.verify_password_reset_code(email, code)

        user = self.repository.get_user_by_email(email)

        hashed_password = hash_password(password)

        self.repository.update_password(
            user_id=user.id,
            hashed_password=hashed_password,
        )

        self.repository.delete_password_reset_code(user.id)

        return {
            "message": "Password changed successfully"
        }
