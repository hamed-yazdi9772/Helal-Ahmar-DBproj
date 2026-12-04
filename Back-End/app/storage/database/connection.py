
import pyodbc

from app.core.config import settings


def get_connection():
    connection_string = (
        f"DRIVER={{{settings.DB_DRIVER}}};"
        f"SERVER={settings.DB_SERVER};"
        f"DATABASE={settings.DB_NAME};"
        f"Trusted_Connection={'yes' if settings.DB_TRUSTED_CONNECTION else 'no'};"
        f"TrustServerCertificate={'yes' if settings.DB_TRUST_SERVER_CERTIFICATE else 'no'};"
    )

    return pyodbc.connect(connection_string)
