
from datetime import datetime, timedelta, timezone

from app.core.config import settings
from app.core.email import send_password_reset_email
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
)
from app.schemas.auth import RegisterRequest, LoginRequest
from app.storage.repositories.auth_repository import AuthRepository


class AuthService:

    def __init__(self, repository: AuthRepository):
        self.repository = repository

    @staticmethod
    def _utc_now():
        return datetime.now(timezone.utc)

    def register(self, data: RegisterRequest):
        email = str(data.email).strip().lower()

        existing_user = self.repository.get_user_by_email(email)

        if existing_user:
            raise BadRequestException(
                "Email is already registered"
            )

        hashed_password = hash_password(data.password)

        return self.repository.create_user(
            user_data=data,
            hashed_password=hashed_password,
            invitation_code=data.invite_code,
        )

    def login(self, data: LoginRequest):
        email = str(data.email).strip().lower()
        user = self.repository.get_user_by_email(email)

        if not user:
            raise UnauthorizedException(
                "Invalid email or password"
            )

        if not verify_password(
            data.password,
            user.hashed_password,
        ):
            raise UnauthorizedException(
                "Invalid email or password"
            )

        if not user.is_active:
            raise UnauthorizedException(
                "User account is inactive"
            )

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
            "message": (
                "If the account exists, "
                "a reset code will be sent."
            )
        }

        normalized_email = str(email).strip().lower()
        user = self.repository.get_user_by_email(
            normalized_email
        )

        if not user or not user.is_active:
            return generic_message

        now = self._utc_now()

        existing_code = self.repository.get_password_reset_code(
            user.id
        )

        if existing_code:
            created_at = existing_code.created_at

            if created_at.tzinfo is None:
                created_at = created_at.replace(
                    tzinfo=timezone.utc
                )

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

        db_now = now.replace(tzinfo=None)
        db_expires_at = expires_at.replace(tzinfo=None)

        if existing_code:
            self.repository.update_password_reset_code(
                user_id=user.id,
                code_hash=code_hash,
                expires_at=db_expires_at,
                created_at=db_now,
            )
        else:
            self.repository.create_password_reset_code(
                user_id=user.id,
                code_hash=code_hash,
                expires_at=db_expires_at,
                created_at=db_now,
            )

        try:
            send_password_reset_email(
                to_email=normalized_email,
                code=code,
                expires_in_minutes=(
                    settings.PASSWORD_RESET_CODE_EXPIRE_MINUTES
                ),
            )

        except Exception:
            self.repository.delete_password_reset_code(
                user.id
            )
            raise RuntimeError(
                "Password reset email could not be sent."
            )

        return generic_message

    def verify_password_reset_code(
        self,
        email: str,
        code: str,
    ):
        normalized_email = str(email).strip().lower()
        user = self.repository.get_user_by_email(
            normalized_email
        )

        if not user or not user.is_active:
            raise BadRequestException(
                "Invalid or expired reset code"
            )

        is_valid = self.repository.verify_password_reset_code(
            user_id=user.id,
            code_hash=hash_reset_code(code),
            now=self._utc_now().replace(tzinfo=None),
            max_attempts=settings.PASSWORD_RESET_MAX_ATTEMPTS,
        )

        if not is_valid:
            raise BadRequestException(
                "Invalid or expired reset code"
            )

        return {
            "message": "Reset code is valid"
        }

    def reset_password(
        self,
        email: str,
        code: str,
        password: str,
    ):
        normalized_email = str(email).strip().lower()
        user = self.repository.get_user_by_email(
            normalized_email
        )

        if not user or not user.is_active:
            raise BadRequestException(
                "Invalid or expired reset code"
            )

        hashed_password = hash_password(password)

        self.repository.complete_password_reset(
            user_id=user.id,
            code_hash=hash_reset_code(code),
            hashed_password=hashed_password,
            now=self._utc_now().replace(tzinfo=None),
            max_attempts=settings.PASSWORD_RESET_MAX_ATTEMPTS,
        )

        return {
            "message": "Password changed successfully"
        }
