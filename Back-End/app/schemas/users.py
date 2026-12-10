from datetime import datetime
from datetime import datetime

from pydantic import BaseModel, EmailStr, ConfigDict, Field


class UserResponse(BaseModel):
    id: int
    name: str
    email: EmailStr
    phone: str
    role: str
    is_active: bool
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class UserUpdateRequest(BaseModel):
    name: str = Field(min_length=3, max_length=100)
    phone: str = Field(min_length=10, max_length=15, pattern=r"^[0-9]+$")