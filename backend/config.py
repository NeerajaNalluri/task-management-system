"""Settings for the backend.

Two ways to run:

1) ONE environment per backend (the original setup, one URL per environment)
   The profile is picked like this (first match wins):
     1. APP_ENV already set in the environment  -> docker compose sets it, so containers use it
     2. ACTIVE_PROFILE environment variable     -> one-off override:  $env:ACTIVE_PROFILE="uat"
     3. ACTIVE_PROFILE in the project-root .env -> the normal switch (dev / prod / sandbox / uat)
   Then the profile's file (.env.<profile> in the project root) is loaded. Values already in the
   environment always win, so docker compose settings are never overwritten by a file.
   If no profile file exists, backend/.env is loaded instead (the old single-environment setup).
   -> `Config` below.

2) ALL environments behind ONE URL (gateway.py)
   Every environment's settings are read from PREFIXED variables, e.g. DEV_DB_ENGINE,
   PROD_DB_PASSWORD, UAT_JWT_SECRET_KEY. See .env.single.example.
   -> `config_for_environment("uat")`.
"""

import os
from datetime import timedelta
from pathlib import Path

from dotenv import dotenv_values, load_dotenv
from sqlalchemy.engine import URL

BACKEND_DIR = Path(__file__).resolve().parent
PROJECT_ROOT = BACKEND_DIR.parent

# Database engines this app supports -> SQLAlchemy driver and default port
ENGINES = {
    "postgresql": ("postgresql+psycopg2", 5432),
    "mysql": ("mysql+pymysql", 3306),
    "sqlite": ("sqlite", None),
}

# Settings that may be shared by every environment in single-URL mode (no prefix needed).
# Everything else (database, password, token secret) MUST be set per environment.
SHARED_SETTINGS = ("ACCESS_TOKEN_MINUTES", "REFRESH_TOKEN_DAYS", "SQL_ECHO", "USERS_FILE", "CORS_ORIGINS")


def _pick_profile():
    profile = os.getenv("APP_ENV") or os.getenv("ACTIVE_PROFILE")
    if not profile:
        profile = dotenv_values(PROJECT_ROOT / ".env").get("ACTIVE_PROFILE")
    return (profile or "").strip().lower()


def _database_port(engine, get):
    """DB_PORT if given. Otherwise: running on your PC (DB_HOST=localhost) -> the port docker
    publishes the database on (DB_HOST_PORT); inside docker -> the engine's normal port."""
    if get("DB_PORT"):
        return int(get("DB_PORT"))
    if get("DB_HOST", "localhost") in ("localhost", "127.0.0.1") and get("DB_HOST_PORT"):
        return int(get("DB_HOST_PORT"))
    return ENGINES[engine][1]


def build_config(app_env, get, profile_file=None, name="Config"):
    """Make a settings class for one environment.

    get(name, default=None) returns a setting for THAT environment (plain os.getenv in
    one-environment mode, a prefixed lookup like UAT_DB_NAME in single-URL mode).
    """
    app_env = (app_env or "dev").strip().lower()
    s = {"APP_ENV": app_env, "PROFILE_FILE": str(profile_file) if profile_file else None}

    engine = (get("DB_ENGINE", "postgresql") or "postgresql").strip().lower()
    if engine not in ENGINES:
        raise ValueError(f"[{app_env}] DB_ENGINE must be one of {', '.join(ENGINES)} (got '{engine}')")
    s["DB_ENGINE"] = engine
    s["DB_USER"] = get("DB_USER", "postgres")
    s["DB_PASSWORD"] = get("DB_PASSWORD", "postgres")
    s["DB_HOST"] = get("DB_HOST", "localhost")
    s["DB_PORT"] = _database_port(engine, get)
    s["DB_NAME"] = get("DB_NAME", "task_management")

    if engine == "sqlite":
        # One file: <SQLITE_DIR>/<DB_NAME>.db  (default folder: data/<profile>/sqlite in the project)
        s["SQLITE_DIR"] = Path(get("SQLITE_DIR") or PROJECT_ROOT / "data" / app_env / "sqlite")
        s["SQLITE_PATH"] = s["SQLITE_DIR"] / f"{s['DB_NAME']}.db"
        s["SQLALCHEMY_DATABASE_URI"] = URL.create("sqlite", database=str(s["SQLITE_PATH"]))
    else:
        # URL.create safely handles special characters like @ # : / in the password
        s["SQLALCHEMY_DATABASE_URI"] = URL.create(
            ENGINES[engine][0],
            username=s["DB_USER"],
            password=s["DB_PASSWORD"],
            host=s["DB_HOST"],
            port=s["DB_PORT"],
            database=s["DB_NAME"],
            query={"charset": "utf8mb4"} if engine == "mysql" else {},
        )
    s["SQLALCHEMY_ENGINE_OPTIONS"] = {"pool_pre_ping": True}
    s["SQLALCHEMY_TRACK_MODIFICATIONS"] = False
    # Set SQL_ECHO=1 to print every SQL query in the terminal
    s["SQLALCHEMY_ECHO"] = get("SQL_ECHO", "0") == "1"

    # Login accounts per profile (x-users in docker-compose.yml); seed.py creates the ones for APP_ENV
    s["USERS_FILE"] = Path(get("USERS_FILE") or PROJECT_ROOT / "docker-compose.yml")

    s["JWT_SECRET_KEY"] = get("JWT_SECRET_KEY", "dev-only-secret-change-me-before-going-live-0123456789")
    s["JWT_ACCESS_TOKEN_EXPIRES"] = timedelta(minutes=int(get("ACCESS_TOKEN_MINUTES", 30)))
    s["JWT_REFRESH_TOKEN_EXPIRES"] = timedelta(days=int(get("REFRESH_TOKEN_DAYS", 7)))
    # Tokens are sent as "Authorization: Bearer <token>" (OAuth 2.0 style)
    s["JWT_TOKEN_LOCATION"] = ["headers"]

    # Backend port (python app.py), and which frontend address(es) may call the API (comma separated)
    s["PORT"] = int(get("PORT") or get("BACKEND_PORT") or 5000)
    frontend_port = get("FRONTEND_PORT", "3000")
    s["CORS_ORIGINS"] = [
        o.strip()
        for o in (
            get("CORS_ORIGINS")
            or f"http://localhost:{frontend_port},http://127.0.0.1:{frontend_port},"
            "http://localhost:3000,http://127.0.0.1:3000"
        ).split(",")
        if o.strip()
    ]
    return type(name, (), s)


# ---------------- 1) One environment per backend ----------------

ACTIVE_PROFILE = _pick_profile()
PROFILE_FILE = PROJECT_ROOT / f".env.{ACTIVE_PROFILE}" if ACTIVE_PROFILE else None

if PROFILE_FILE and PROFILE_FILE.is_file():
    load_dotenv(PROFILE_FILE)
else:
    PROFILE_FILE = None
    load_dotenv(BACKEND_DIR / ".env")

# Which profile this is (dev / prod / sandbox / uat). Picks the users, starter tasks and badge.
Config = build_config(os.getenv("APP_ENV") or ACTIVE_PROFILE or "dev", os.getenv, PROFILE_FILE)


# ---------------- 2) All environments behind one URL ----------------

def environment_names():
    """ENVIRONMENTS=dev,prod,sandbox,uat  ->  ["dev", "prod", "sandbox", "uat"]"""
    raw = os.getenv("ENVIRONMENTS", "")
    names = [n.strip().lower() for n in raw.split(",") if n.strip()]
    if not names:
        raise SystemExit("ENVIRONMENTS is not set (e.g. ENVIRONMENTS=dev,prod,sandbox,uat). See .env.single.example")
    return names


def prefixed_getter(app_env):
    """Settings for one environment: UAT_DB_NAME for DB_NAME, and so on.
    A few harmless settings (SHARED_SETTINGS) fall back to the un-prefixed name."""
    prefix = app_env.upper() + "_"

    def get(name, default=None):
        value = os.getenv(prefix + name)
        if value in (None, "") and name in SHARED_SETTINGS:
            value = os.getenv(name)
        return default if value in (None, "") else value

    return get


def config_for_environment(app_env):
    get = prefixed_getter(app_env)
    prefix = app_env.upper() + "_"
    for required in ("DB_ENGINE", "DB_NAME", "JWT_SECRET_KEY"):
        if not get(required):
            raise SystemExit(f"{prefix}{required} is not set. Every environment in ENVIRONMENTS needs it.")
    return build_config(app_env, get, name=f"Config_{app_env}")
