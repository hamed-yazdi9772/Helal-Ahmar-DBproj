
import smtplib
from email.message import EmailMessage

from app.core.config import settings


def send_password_reset_email(
    to_email: str,
    code: str,
    expires_in_minutes: int,
) -> None:
    if not all(
        [
            settings.SMTP_HOST,
            settings.SMTP_FROM_EMAIL,
        ]
    ):
        raise RuntimeError(
            "SMTP settings are not configured."
        )

    message = EmailMessage()
    message["Subject"] = "کد بازیابی رمز عبور"
    message["From"] = settings.SMTP_FROM_EMAIL
    message["To"] = to_email

    message.set_content(
        f"""
سلام،

درخواست بازیابی رمز عبور برای حساب شما ثبت شده است.

کد تأیید شما:

{code}

این کد تا {expires_in_minutes} دقیقه اعتبار دارد.

اگر شما این درخواست را ثبت نکرده‌اید، این ایمیل را نادیده بگیرید.

سامانه مدیریت بحران هلال احمر
"""
    )

    with smtplib.SMTP(
        settings.SMTP_HOST,
        settings.SMTP_PORT,
        timeout=20,
    ) as server:

        if settings.SMTP_USE_TLS:
            server.starttls()

        if settings.SMTP_USERNAME and settings.SMTP_PASSWORD:
            server.login(
                settings.SMTP_USERNAME,
                settings.SMTP_PASSWORD,
            )

        server.send_message(message)
