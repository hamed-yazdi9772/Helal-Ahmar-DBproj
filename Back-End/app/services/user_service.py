
from app.core.exceptions import (
    BadRequestException,
    UnauthorizedException,
)
from app.core.security import (
    hash_password,
    verify_password,
)


class UserService:

    def __init__(self, repository):
        self.repository = repository

    def update_profile(self, user_id: int, data):
        return self.repository.update_user(
            user_id=user_id,
            name=data.name,
            phone=data.phone,
            username=data.username,
            city=data.city,
            birth_date=data.birth_date,
        )

    def replace_skills(self, user_id: int, skills: list):
        skill_names = [
            skill.skill_name.strip()
            for skill in skills
        ]

        if len(skill_names) != len(set(skill_names)):
            raise BadRequestException(
                "Duplicate skills are not allowed"
            )

        return self.repository.replace_user_skills(
            user_id=user_id,
            skills=skills,
        )

    def change_password(
        self,
        user_id: int,
        current_password: str,
        new_password: str,
    ):
        current_hash = self.repository.get_password_hash(
            user_id
        )

        if not current_hash or not verify_password(
            current_password,
            current_hash,
        ):
            raise UnauthorizedException(
                "Current password is incorrect"
            )

        if verify_password(new_password, current_hash):
            raise BadRequestException(
                "New password must be different"
            )

        new_hash = hash_password(new_password)

        self.repository.update_password(
            user_id=user_id,
            hashed_password=new_hash,
        )

        return {
            "message": "Password changed successfully"
        }
