
from datetime import datetime

from pydantic import BaseModel, EmailStr, Field, ConfigDict

from app.schemas.users import UserResponse


class RegisterRequest(BaseModel):
    name: str = Field(min_length=3, max_length=150)
    email: EmailStr
    phone: str = Field(pattern=r"^09\d{9}$")
    password: str = Field(min_length=8, max_length=128)
    invite_code: str | None = Field(
        default=None,
        pattern=r"^[A-Za-z0-9-]{1,32}$",
    )

    model_config = ConfigDict(extra="forbid")


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)

    model_config = ConfigDict(extra="forbid")


class ForgotPasswordRequest(BaseModel):
    email: EmailStr

    model_config = ConfigDict(extra="forbid")


class VerifyResetCodeRequest(BaseModel):
    email: EmailStr
    code: str = Field(pattern=r"^\d{6}$")

    model_config = ConfigDict(extra="forbid")


class ResetPasswordRequest(BaseModel):
    email: EmailStr
    code: str = Field(pattern=r"^\d{6}$")
    password: str = Field(min_length=8, max_length=128)

    model_config = ConfigDict(extra="forbid")


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse


class MessageResponse(BaseModel):
    message: str


class PasswordResetRecord(BaseModel):
    code_hash: str
    expires_at: datetime
    created_at: datetime
    attempts: int = 0
