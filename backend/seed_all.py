"""Run seed.py once for EVERY environment in ENVIRONMENTS (single-URL mode).

Each run gets that environment's settings (DEV_DB_NAME -> DB_NAME, and so on), so seed.py
works exactly as it does in the one-environment setup: it creates the database if missing,
the tables, that environment's users (x-users), starter tasks and OAuth clients.

    python seed_all.py                       (on your PC, reads .env.single)
    python seed_all.py --reset-cli-secret    (passed on to every seed.py run)

Docker (docker-compose.single.yml) runs this before starting gunicorn.
Exit code is non-zero if any environment failed; the others are still seeded.
"""

import os
import subprocess
import sys
from pathlib import Path

from dotenv import load_dotenv

BACKEND_DIR = Path(__file__).resolve().parent
load_dotenv(BACKEND_DIR.parent / ".env.single")

from config import config_for_environment, environment_names  # noqa: E402


def plain_settings(config):
    """The un-prefixed variables seed.py / config.py expect, fully worked out."""
    values = {
        "APP_ENV": config.APP_ENV,
        "DB_ENGINE": config.DB_ENGINE,
        "DB_USER": config.DB_USER or "",
        "DB_PASSWORD": config.DB_PASSWORD or "",
        "DB_HOST": config.DB_HOST or "",
        "DB_PORT": str(config.DB_PORT or ""),
        "DB_NAME": config.DB_NAME,
        "JWT_SECRET_KEY": config.JWT_SECRET_KEY,
        "USERS_FILE": str(config.USERS_FILE),
    }
    if config.DB_ENGINE == "sqlite":
        values["SQLITE_DIR"] = str(config.SQLITE_DIR)
    return values


def main():
    failed = []
    for name in environment_names():
        config = config_for_environment(name)
        env = {**os.environ, **plain_settings(config)}
        print(f"\n===== {name.upper()} =====", flush=True)
        result = subprocess.run([sys.executable, "seed.py", *sys.argv[1:]], cwd=BACKEND_DIR, env=env)
        if result.returncode != 0:
            failed.append(name)

    if failed:
        print(f"\nSeeding FAILED for: {', '.join(failed)}", flush=True)
        sys.exit(1)
    print("\nAll environments seeded.", flush=True)


if __name__ == "__main__":
    main()
