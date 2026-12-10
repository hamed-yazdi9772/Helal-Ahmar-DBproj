
from fastapi import APIRouter, Depends

from app.api.deps import get_current_user
from app.schemas.users import (
    UserResponse,
    UserUpdateRequest,
    UserSkillsUpdateRequest,
    ChangePasswordRequest,
)
from app.storage.database.session import get_db
from app.storage.repositories.user_repository import UserRepository
from app.services.user_service import UserService


router = APIRouter(
    prefix="/users",
    tags=["Users"],
)


def get_user_service(db=Depends(get_db)):
    repository = UserRepository(db)
    return UserService(repository)


@router.get(
    "/me",
    response_model=UserResponse,
)
def get_my_profile(
    current_user=Depends(get_current_user),
):
    return current_user


@router.put(
    "/me",
    response_model=UserResponse,
)
def update_my_profile(
    user_data: UserUpdateRequest,
    current_user=Depends(get_current_user),
    service: UserService = Depends(get_user_service),
):
    return service.update_profile(
        user_id=current_user.id,
        data=user_data,
    )


@router.put(
    "/me/skills",
)
def update_my_skills(
    data: UserSkillsUpdateRequest,
    current_user=Depends(get_current_user),
    service: UserService = Depends(get_user_service),
):
    skills = service.replace_skills(
        user_id=current_user.id,
        skills=data.skills,
    )

    return {
        "message": "Skills updated successfully",
        "skills": skills,
    }


@router.post(
    "/me/change-password",
)
def change_my_password(
    data: ChangePasswordRequest,
    current_user=Depends(get_current_user),
    service: UserService = Depends(get_user_service),
):
    return service.change_password(
        user_id=current_user.id,
        current_password=data.current_password,
        new_password=data.new_password,
    )
