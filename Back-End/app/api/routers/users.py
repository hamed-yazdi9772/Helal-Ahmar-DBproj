from fastapi import APIRouter, Depends

from app.api.deps import get_current_user
from app.schemas.users import UserResponse, UserUpdateRequest
from app.storage.database.session import get_db
from app.storage.repositories.user_repository import UserRepository


router = APIRouter(
    prefix="/users",
    tags=["Users"],
)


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
    db=Depends(get_db),
):
    repository = UserRepository(db)

    updated_user = repository.update_user(
        user_id=current_user.id,
        name=user_data.name,
        phone=user_data.phone,
    )

    return updated_user