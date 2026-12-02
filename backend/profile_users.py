"""Read each profile's login accounts from docker-compose.yml.

Two layouts are understood:
  - docker-compose.yml:         every "<profile>-backend" service has an "x-users" list
  - docker-compose.single.yml:  a top-level "x-users" block with one list per profile
"""

import yaml

from config import Config

REQUIRED = ("username", "email", "password", "role")
SUFFIX = "-backend"


def load_all_profiles():
    """{profile: [ {username, email, password, role}, ... ], ...} for every backend service."""
    if not Config.USERS_FILE.is_file():
        raise SystemExit(f"Users file not found: {Config.USERS_FILE}")
    data = yaml.safe_load(Config.USERS_FILE.read_text(encoding="utf-8")) or {}
    if not isinstance(data, dict):
        raise SystemExit(f"{Config.USERS_FILE.name}: not a docker compose file.")

    # (where it is written, profile, list of users)
    lists = []
    top = data.get("x-users")
    if isinstance(top, dict):
        lists += [(f"x-users -> {p}", str(p).lower(), users) for p, users in top.items()]
    services = data.get("services")
    if isinstance(services, dict):
        for name, service in services.items():
            if name.endswith(SUFFIX) and "x-users" in (service or {}):
                lists.append((f"{name} -> x-users", name[: -len(SUFFIX)].lower(), service["x-users"]))
    if not lists:
        raise SystemExit(f"{Config.USERS_FILE.name}: no x-users lists found.")

    profiles = {}
    for place, profile, users in lists:
        clean = []
        for i, user in enumerate(users or [], start=1):
            where = f"{Config.USERS_FILE.name} -> {place} -> user {i}"
            missing = [k for k in REQUIRED if not user or not str(user.get(k) or "").strip()]
            if missing:
                raise SystemExit(f"{where}: missing {', '.join(missing)}")
            entry = {k: str(user[k]).strip() for k in REQUIRED}
            if entry["role"] not in ("admin", "user"):
                raise SystemExit(f"{where}: role must be admin or user (got '{entry['role']}')")
            if len(entry["password"]) < 8:
                raise SystemExit(f"{where}: password must be at least 8 characters")
            clean.append(entry)
        profiles[profile] = clean
    return profiles


def load_profile_users(profile=None):
    """The accounts for one profile (default: the active one)."""
    profile = profile or Config.APP_ENV
    profiles = load_all_profiles()
    if profile not in profiles:
        raise SystemExit(
            f"{Config.USERS_FILE.name} has no x-users list for '{profile}'. "
            f"Profiles in the file: {', '.join(profiles) or 'none'}"
        )
    return profiles[profile]
