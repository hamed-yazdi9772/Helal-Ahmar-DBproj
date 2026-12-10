from datetime import date, datetime

from pydantic import BaseModel, EmailStr, ConfigDict, Field


class UserResponse(BaseModel):
    id: int
    name: str
    email: EmailStr
    phone: str
    role: str
    is_active: bool
    created_at: datetime

    username: str | None = None
    city: str | None = None
    birth_date: date | None = None
    skills: list["UserSkillResponse"] = Field(default_factory=list)

    model_config = ConfigDict(from_attributes=True)


class UserUpdateRequest(BaseModel):
    name: str = Field(min_length=3, max_length=100)
    phone: str = Field(min_length=10, max_length=15, pattern=r"^[0-9]+$")
    username: str | None = Field(default=None, max_length=30)
    city: str | None = Field(default=None, max_length=100)
    birth_date: date | None = None


class UserSkillResponse(BaseModel):
    skill_name: str
    skill_level: str


class UserSkillRequest(BaseModel):
    skill_name: str = Field(min_length=1, max_length=100)
    skill_level: str = Field(pattern=r"^(مبتدی|متوسط|پیشرفته)$")


class UserSkillsUpdateRequest(BaseModel):
    skills: list[UserSkillRequest] = Field(default_factory=list)


class ChangePasswordRequest(BaseModel):
    current_password: str = Field(min_length=1)
    new_password: str = Field(min_length=8, max_length=128)
