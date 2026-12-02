"""Make .env.single (single-URL mode) from your existing .env.dev / .env.prod / .env.sandbox / .env.uat.

    python backend/make_single_env.py            (from the project folder)
    python backend/make_single_env.py --force    (overwrite an existing .env.single)

Each profile's settings are copied with its name in front (DB_PASSWORD in .env.uat
becomes UAT_DB_PASSWORD), so the databases keep their passwords and your data still opens.
If two profiles share the same JWT secret, the later ones get a new random secret
(that only signs people out of that environment once).
Nothing is printed from the files, so no password ends up in your terminal.
"""

import secrets
import sys
from pathlib import Path

from dotenv import dotenv_values

PROJECT_ROOT = Path(__file__).resolve().parent.parent
TARGET = PROJECT_ROOT / ".env.single"
PROFILES = ["dev", "prod", "sandbox", "uat"]

# Copied from each .env.<profile> (anything else in those files is only for the old setup)
KEYS = [
    "DB_ENGINE", "DB_USER", "DB_PASSWORD", "DB_ROOT_PASSWORD", "DB_NAME", "DB_HOST_PORT",
    "JWT_SECRET_KEY", "ACCESS_TOKEN_MINUTES", "REFRESH_TOKEN_DAYS",
]
SPECIAL = set(" \t#$'\"\\`")


def quoted(value):
    """Single quotes keep # $ and spaces literal for both docker compose and python-dotenv."""
    if not (set(value) & SPECIAL):
        return value
    if "'" in value:
        raise SystemExit("A value contains a ' character; please add that line to .env.single by hand.")
    return f"'{value}'"


USER_PREFIX = {"dev": "DevUser*", "prod": "ProdUser*", "sandbox": "SandboxUser*", "uat": "UatUser*"}


def main():
    if TARGET.exists() and "--force" not in sys.argv:
        sys.exit(f"{TARGET.name} already exists. Use --force to overwrite it.")

    found = [p for p in PROFILES if (PROJECT_ROOT / f".env.{p}").is_file()]
    missing = [p for p in PROFILES if p not in found]
    if not found:
        sys.exit("No .env.<profile> files found in the project folder.")

    lines = [
        "# Made by backend/make_single_env.py from " + ", ".join(f".env.{p}" for p in found),
        "# Single-URL mode: see .env.single.example for what each setting means.",
        "",
        f"ENVIRONMENTS={','.join(found)}",
        "ENV_USER_MAP=" + ",".join(f"{USER_PREFIX.get(p, p.capitalize() + 'User*')}:{p}" for p in found),
        "APP_PORT=8080",
    ]
    used_secrets = set()
    for profile in found:
        values = dotenv_values(PROJECT_ROOT / f".env.{profile}")
        prefix = profile.upper() + "_"
        lines += ["", f"# ---------- {profile.upper()} (from .env.{profile}) ----------"]

        secret = values.get("JWT_SECRET_KEY") or ""
        if not secret or secret in used_secrets or secret.startswith("change-me"):
            values["JWT_SECRET_KEY"] = secrets.token_urlsafe(48)
            print(f"{profile}: made a new random JWT secret (it was missing, a placeholder, or shared).")
        used_secrets.add(values["JWT_SECRET_KEY"])

        for key in KEYS:
            if values.get(key) not in (None, ""):
                lines.append(f"{prefix}{key}={quoted(values[key])}")

        engine = (values.get("DB_ENGINE") or "").lower()
        if profile == "uat" and engine != "mysql":
            print(f"Note: .env.uat uses DB_ENGINE={engine or '(not set)'}; docker-compose.single.yml runs UAT on MySQL.")

    TARGET.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"Wrote {TARGET} for: {', '.join(found)}")
    if missing:
        print(f"Not found (add them by hand from .env.single.example): {', '.join(missing)}")
    print("Next:  .\\taskmgr.ps1 up -Use single   ->  http://localhost:8080")


if __name__ == "__main__":
    main()
