

from fastapi import APIRouter, Depends, status

from app.schemas.auth import (
    RegisterRequest,
    LoginRequest,
    ForgotPasswordRequest,
    VerifyResetCodeRequest,
    ResetPasswordRequest,
    TokenResponse,
    MessageResponse,
)
from app.services.auth_service import AuthService
from app.storage.database.session import get_db
from app.storage.repositories.sql_auth_repository import SQLAuthRepository

router = APIRouter(
    prefix="/auth",
    tags=["Authentication"],
)


def get_auth_service(db=Depends(get_db)) -> AuthService:
    repository = SQLAuthRepository(db)
    return AuthService(repository)


@router.post(
    "/register",
    response_model=MessageResponse,
    status_code=status.HTTP_201_CREATED,
)
def register(
    data: RegisterRequest,
    service: AuthService = Depends(get_auth_service),
):
    service.register(data)

    return {
        "message": "Registration successful",
    }


@router.post(
    "/login",
    response_model=TokenResponse,
)
def login(
    data: LoginRequest,
    service: AuthService = Depends(get_auth_service),
):
    return service.login(data)


@router.post(
    "/forgot-password",
    response_model=MessageResponse,
)
def forgot_password(
    data: ForgotPasswordRequest,
    service: AuthService = Depends(get_auth_service),
):
    return service.request_password_reset(data.email)


@router.post(
    "/verify-reset-code",
    response_model=MessageResponse,
)
def verify_reset_code(
    data: VerifyResetCodeRequest,
    service: AuthService = Depends(get_auth_service),
):
    return service.verify_password_reset_code(
        email=data.email,
        code=data.code,
    )


@router.post(
    "/reset-password",
    response_model=MessageResponse,
)
def reset_password(
    data: ResetPasswordRequest,
    service: AuthService = Depends(get_auth_service),
):
    return service.reset_password(
        email=data.email,
        code=data.code,
        password=data.password,
    )
