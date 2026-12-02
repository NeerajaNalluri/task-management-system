"""Check that each profile only lets in its own users (from docker-compose.yml).

For the active profile:
  - every user listed under it must sign in, on the tab matching their role (admin / user)
  - every user listed under ANY OTHER profile must be rejected

Run (after python seed.py):
  python test_logins.py                          the active profile, straight against its database
  python test_logins.py --url http://localhost:5001
                                                 a running API (e.g. the dev docker container);
                                                 the profile is read from its GET / response
  python test_logins.py --url http://localhost:5000
                                                 the single-URL backend (gateway.py): every
                                                 profile's users must sign in to THEIR environment
Exit code 0 = all passed, 1 = something failed.
"""

import json
import sys
import urllib.error
import urllib.parse
import urllib.request

from profile_users import load_all_profiles

CLIENT_ID = "taskforge-web"


def make_client(url):
    """Returns (profile, get(path), post_form(path, data)) -> (status, json)."""
    if url:
        url = url.rstrip("/")

        def call(req):
            try:
                with urllib.request.urlopen(req, timeout=10) as res:
                    return res.status, json.loads(res.read() or b"{}")
            except urllib.error.HTTPError as e:
                return e.code, json.loads(e.read() or b"{}")

        def get(path, token=None):
            headers = {"Authorization": f"Bearer {token}"} if token else {}
            return call(urllib.request.Request(url + path, headers=headers))

        def post_form(path, data):
            body = urllib.parse.urlencode(data).encode()
            return call(urllib.request.Request(url + path, data=body, method="POST"))
    else:
        from app import app  # only import (and connect to the database) when testing in-process
        test_client = app.test_client()

        def get(path, token=None):
            res = test_client.get(path, headers={"Authorization": f"Bearer {token}"} if token else {})
            return res.status_code, res.get_json()

        def post_form(path, data):
            res = test_client.post(path, data=data)
            return res.status_code, res.get_json()

    status, info = get("/")
    if status != 200:
        raise SystemExit(f"GET / failed ({status}): {info}")
    return info, get, post_form


def check_single_url(info, get, post_form):
    """gateway.py: one API for every profile. Each user must land in their own environment."""
    print(f"API: single URL, environments={', '.join(info['environments'])}\n")
    profiles = load_all_profiles()
    failures = 0

    def check(ok, text):
        nonlocal failures
        failures += not ok
        print(f"  [{'PASS' if ok else 'FAIL'}] {text}")

    for profile, users in profiles.items():
        if profile not in info["environments"]:
            print(f"('{profile}' is not in ENVIRONMENTS, skipped)")
            continue
        print(f"Users of '{profile}' must sign in to '{profile}':")
        for u in users:
            status, body = post_form("/api/auth/token", {
                "grant_type": "password", "client_id": CLIENT_ID,
                "username": u["username"], "password": u["password"], "portal": u["role"],
            })
            ok = status == 200 and body.get("environment") == profile
            check(ok, f"{u['username']} ({u['role']}) -> {status} {body.get('environment') or body.get('error_description') or ''}")
            if ok:
                me_status, me = get("/api/auth/me", body["access_token"])
                check(me_status == 200 and me.get("environment") == profile,
                      f"  its token reads the '{profile}' database -> {me_status} {me.get('environment', '')}")
            status, body = post_form("/api/auth/token", {
                "grant_type": "password", "client_id": CLIENT_ID,
                "username": u["username"], "password": u["password"] + "-wrong",
            })
            check(status == 400, f"  wrong password rejected -> {status}")

    print("\nOld shared accounts must be rejected:")
    for name, password in (("admin", "Admin@123"), ("user", "User@123")):
        status, body = post_form("/api/auth/token", {
            "grant_type": "password", "client_id": CLIENT_ID, "username": name, "password": password,
        })
        check(status == 400, f"{name} / {password} -> {status} {body.get('error', '')}")

    print(f"\n{'All checks passed.' if not failures else f'{failures} check(s) FAILED.'}")
    sys.exit(1 if failures else 0)


def main():
    url = sys.argv[sys.argv.index("--url") + 1] if "--url" in sys.argv else None
    info, get, post_form = make_client(url)
    if info.get("mode") == "single-url":
        check_single_url(info, get, post_form)
    profile = info["environment"]
    print(f"API: profile={profile}  engine={info.get('engine')}  database={info.get('database')}\n")

    profiles = load_all_profiles()
    if profile not in profiles:
        raise SystemExit(f"docker-compose.yml has no '{profile}' section.")

    failures = 0

    def check(ok, text):
        nonlocal failures
        failures += not ok
        print(f"  [{'PASS' if ok else 'FAIL'}] {text}")

    print(f"Users of '{profile}' must sign in:")
    for u in profiles[profile]:
        status, body = post_form("/api/auth/token", {
            "grant_type": "password", "client_id": CLIENT_ID,
            "username": u["username"], "password": u["password"], "portal": u["role"],
        })
        ok = status == 200 and body.get("user", {}).get("username") == u["username"]
        check(ok, f"{u['username']} ({u['role']}) -> {status}"
                  + ("" if ok else f" {body.get('error_description') or body}"))

    print(f"\nUsers of other profiles must be rejected on '{profile}':")
    others = [(p, u) for p, users in profiles.items() if p != profile for u in users]
    for other, u in others:
        status, body = post_form("/api/auth/token", {
            "grant_type": "password", "client_id": CLIENT_ID,
            "username": u["username"], "password": u["password"],
        })
        check(status == 400 and body.get("error") == "invalid_grant",
              f"{u['username']} (from {other}) -> {status} {body.get('error', '')}")
    if not others:
        print("  (no other profiles in docker-compose.yml)")

    print("\nOld shared accounts must be rejected:")
    for name, password in (("admin", "Admin@123"), ("user", "User@123")):
        status, body = post_form("/api/auth/token", {
            "grant_type": "password", "client_id": CLIENT_ID, "username": name, "password": password,
        })
        check(status == 400, f"{name} / {password} -> {status} {body.get('error', '')}")

    print(f"\n{'All checks passed.' if not failures else f'{failures} check(s) FAILED.'}")
    sys.exit(1 if failures else 0)


if __name__ == "__main__":
    main()
