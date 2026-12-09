import os
from dataclasses import dataclass


@dataclass(frozen=True)
class Settings:
    app_timezone: str
    database_url: str | None

    def require_database_url(self) -> str:
        if self.database_url is None:
            raise KeyError("DATABASE_URL")
        return self.database_url


def get_settings() -> Settings:
    return Settings(
        app_timezone=os.getenv("APP_TIMEZONE", "Europe/Berlin"),
        database_url=os.getenv("DATABASE_URL"),
    )
