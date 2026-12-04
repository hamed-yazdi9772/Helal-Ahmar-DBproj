
from datetime import datetime, timedelta, timezone
import hashlib
import hmac
import secrets

import jwt
from pwdlib import PasswordHash

from app.core.config import settings


password_hash = PasswordHash.recommended()


def hash_password(password: str) -> str:
    return password_hash.hash(password)


def verify_password(plain_password: str, hashed_password: str) -> bool:
    return password_hash.verify(plain_password, hashed_password)


def create_access_token(user_id: int, role: str) -> str:
    now = datetime.now(timezone.utc)

    payload = {
        "sub": str(user_id),
        "role": role,
        "iat": now,
        "exp": now + timedelta(
            minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES
        ),
    }

    return jwt.encode(
        payload,
        settings.JWT_SECRET_KEY,
        algorithm=settings.JWT_ALGORITHM,
    )


def decode_access_token(token: str) -> dict:
    return jwt.decode(
        token,
        settings.JWT_SECRET_KEY,
        algorithms=[settings.JWT_ALGORITHM],
    )


def generate_reset_code() -> str:
    return f"{secrets.randbelow(1_000_000):06d}"


def hash_reset_code(code: str) -> str:
    return hmac.new(
        settings.JWT_SECRET_KEY.encode("utf-8"),
        f"password-reset:{code}".encode("ascii"),
        hashlib.sha256,
    ).hexdigest()


def verify_reset_code(code: str, code_hash: str) -> bool:
    return secrets.compare_digest(
        hash_reset_code(code),
        code_hash,
    )


def hash_invitation_code(code: str) -> str:
    normalized_code = code.strip().upper()

    return hashlib.sha256(
        normalized_code.encode("ascii")
    ).hexdigest().upper()


def verify_invitation_code(code: str, code_hash: str) -> bool:
    try:
        candidate_hash = hash_invitation_code(code)
    except UnicodeEncodeError:
        return False

    return secrets.compare_digest(
        candidate_hash,
        code_hash.upper(),
    )
