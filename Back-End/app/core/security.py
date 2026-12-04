
from datetime import datetime, timedelta, timezone

import hashlib
import secrets
import jwt

from pwdlib import PasswordHash

from app.core.config import settings


password_hash = PasswordHash.recommended()


def hash_password(password: str) -> str:
    """Hash a plain-text password."""
    return password_hash.hash(password)


def verify_password(
    plain_password: str,
    hashed_password: str,
) -> bool:
    """Check a password against its hash."""
    return password_hash.verify(
        plain_password,
        hashed_password,
    )


def create_access_token(user_id: int, role: str) -> str:
    """Create a JWT access token."""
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
    """Decode and validate a JWT access token."""
    return jwt.decode(
        token,
        settings.JWT_SECRET_KEY,
        algorithms=[settings.JWT_ALGORITHM],
    )


def generate_reset_code() -> str:
    """Generate a secure six-digit password reset code."""
    return f"{secrets.randbelow(1_000_000):06d}"


def hash_reset_code(code: str) -> str:
    """Hash a password reset code using SHA-256."""
    return hashlib.sha256(code.encode("utf-8")).hexdigest()


def verify_reset_code(code: str, code_hash: str) -> bool:
    """Verify a password reset code."""
    return secrets.compare_digest(
        hash_reset_code(code),
        code_hash,
    )


def hash_invitation_code(code: str) -> str:
    """Normalize and hash an invitation code."""
    normalized_code = code.strip().upper()

    return hashlib.sha256(
        normalized_code.encode("ascii")
    ).hexdigest().upper()


def verify_invitation_code(code: str, code_hash: str) -> bool:
    """Verify an invitation code against its stored hash."""
    return secrets.compare_digest(
        hash_invitation_code(code),
        code_hash.upper(),
    )
