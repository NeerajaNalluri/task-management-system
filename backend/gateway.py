"""ONE backend, ONE URL, every environment. The login decides which database is used.

    gunicorn gateway:application        (docker-compose.single.yml does this)
    python gateway.py                   (on your PC, reads .env.single)

How a request finds its environment:
  1. Sign in: the username is looked up in ENV_USER_MAP (e.g. DevUser*:dev, ProdUser*:prod).
     A username that matches no rule is looked for in every environment's database.
  2. The token that comes back carries "env": "<environment>", signed with THAT
     environment's own JWT secret.
  3. Every later request goes to the environment named in its token, which checks the
     signature with its own secret, so a token can't be edited to reach another database.

ACTIVE_PROFILE in the project-root .env is read live: edit and save it to switch.
"""

import io
import json
import os
import sys
from fnmatch import fnmatch
from pathlib import Path
from urllib.parse import parse_qs

import jwt as pyjwt
from dotenv import dotenv_values, load_dotenv
from werkzeug.wrappers import Request, Response

BACKEND_DIR = Path(__file__).resolve().parent
load_dotenv(BACKEND_DIR.parent / ".env.single")

from config import config_for_environment, environment_names  # noqa: E402  (after load_dotenv)

# ACTIVE_PROFILE in the project-root .env decides what this site serves:
#   dev / prod / sandbox / uat  -> LOCKED to that environment: only its users can sign in
#   single / all / (not set)    -> every environment; the login picks the database
# The file is read again whenever it changes: no restart needed.
OPEN_TO_ALL = ("", "single", "all")
PROFILE_FILE = Path(os.getenv("ACTIVE_PROFILE_FILE") or BACKEND_DIR.parent / ".env")


class ProfileSwitch:
    """Reads ACTIVE_PROFILE from the .env file, again each time the file changes."""

    def __init__(self, path):
        self.path = path
        self._stamp = None
        self._value = ""

    def current(self):
        try:
            stat = self.path.stat()
            stamp = (stat.st_mtime_ns, stat.st_size)
        except OSError:  # no file: fall back to the ACTIVE_PROFILE environment variable
            return (os.getenv("ACTIVE_PROFILE") or "").strip().lower()
        if stamp != self._stamp:
            self._value = (dotenv_values(self.path).get("ACTIVE_PROFILE") or "").strip().lower()
            self._stamp = stamp
        return self._value


def parse_user_map(raw):
    """"DevUser*:dev, ProdUser1:prod"  ->  [("devuser*", "dev"), ("produser1", "prod")]"""
    rules = []
    for part in (raw or "").split(","):
        part = part.strip()
        if not part:
            continue
        pattern, sep, env = part.rpartition(":")
        if not sep or not pattern.strip() or not env.strip():
            raise SystemExit(f"ENV_USER_MAP: '{part}' should look like  username_or_pattern:environment")
        rules.append((pattern.strip().lower(), env.strip().lower()))
    return rules


def _json_error(status, error, description):
    body = json.dumps({"error": error, "error_description": description, "message": description})
    return Response(body, status=status, mimetype="application/json", headers={"Cache-Control": "no-store"})


class EnvironmentGateway:
    """WSGI app that hands each request to the right environment's Flask app."""

    def __init__(self):
        from app import create_app  # imported here so .env.single is loaded first

        all_names = environment_names()
        self.switch = ProfileSwitch(PROFILE_FILE)
        # Every environment is connected; ACTIVE_PROFILE decides, per request, which may be used
        self.names = all_names
        self.apps = {}
        secrets = {}
        for name in self.names:
            config = config_for_environment(name)
            if config.JWT_SECRET_KEY in secrets:
                raise SystemExit(
                    f"{name.upper()}_JWT_SECRET_KEY is the same as {secrets[config.JWT_SECRET_KEY].upper()}_JWT_SECRET_KEY. "
                    "Every environment needs its OWN secret, otherwise a token from one could be used on another."
                )
            secrets[config.JWT_SECRET_KEY] = name
            self.apps[name] = create_app(config)

        self.rules = parse_user_map(os.getenv("ENV_USER_MAP"))
        for pattern, env in self.rules:
            if env not in all_names:
                raise SystemExit(f"ENV_USER_MAP sends '{pattern}' to '{env}', which is not in ENVIRONMENTS.")

    # ---------- the ACTIVE_PROFILE switch ----------

    def lock(self):
        """Returns (locked_to or None, error_response). Re-reads .env if it changed."""
        profile = self.switch.current()
        if profile in OPEN_TO_ALL:
            return None, None
        if profile not in self.apps:
            return None, _json_error(
                503, "invalid_configuration",
                f"ACTIVE_PROFILE={profile} in .env is not one of {', '.join(self.names)} or single.",
            )
        return profile, None

    @property
    def locked_to(self):
        return self.lock()[0]

    # ---------- finding the environment ----------

    def env_for_username(self, username):
        """Returns (environment, error_response)."""
        locked, error = self.lock()
        if error is not None:
            return None, error

        def refuse():
            return None, _json_error(
                400, "invalid_grant",
                f"Access denied. This application is connected to the {locked.upper()} environment. "
                f"Please sign in with your {locked.upper()} username and password.",
            )

        name = username.strip().lower()
        for pattern, env in self.rules:
            if fnmatch(name, pattern):
                if locked and env != locked:  # a user of another environment
                    return refuse()
                return env, None

        # Not in the map (e.g. a user an admin added later): look in the databases.
        from models import User

        found = []
        for env, app in self.apps.items():
            if locked and env != locked:
                continue
            with app.app_context():
                try:
                    if User.query.filter(User.username == username.strip()).first():
                        found.append(env)
                except Exception as e:  # one database down must not block the others
                    app.logger.warning("Could not check %s database for '%s': %s", env, username, e)
        if len(found) == 1:
            return found[0], None
        if len(found) > 1:
            return None, _json_error(
                400, "invalid_grant",
                "This username exists in more than one environment. Ask an admin to add it to ENV_USER_MAP.",
            )
        return None, _json_error(400, "invalid_grant", "Invalid username or password.")

    def env_from_token(self, token):
        """The "env" claim of a token, WITHOUT checking the signature: it only picks which
        environment checks it. That environment then verifies it with its own secret."""
        try:
            claims = pyjwt.decode(token, options={"verify_signature": False})
        except pyjwt.PyJWTError:
            return None
        env = claims.get("env")
        if env not in self.apps:
            return None
        locked = self.lock()[0]
        if locked and env != locked:  # signed in before .env was switched to another environment
            return None
        return env

    @staticmethod
    def read_form(request):
        """The request body as a dict (form or JSON), without using it up for the real app."""
        data = request.get_data(cache=True)
        request.environ["wsgi.input"] = io.BytesIO(data)
        request.environ["CONTENT_LENGTH"] = str(len(data))
        if request.mimetype == "application/json":
            try:
                body = json.loads(data or b"{}")
                return body if isinstance(body, dict) else {}
            except ValueError:
                return {}
        return {k: v[0] for k, v in parse_qs(data.decode("utf-8", "replace")).items()}

    def pick(self, request):
        """Returns (environment, error_response)."""
        auth = request.headers.get("Authorization", "")
        if auth.startswith("Bearer "):
            env = self.env_from_token(auth[7:].strip())
            if env:
                return env, None
            return None, _json_error(401, "invalid_token",
                                     "Your session is not valid for the current environment. Please sign in again.")

        if request.method == "POST" and request.path in ("/api/auth/token", "/api/auth/revoke"):
            form = self.read_form(request)
            if request.path == "/api/auth/revoke":
                env = self.env_from_token(form.get("token") or "")
                if env:
                    return env, None
                # RFC 7009: revoking an unknown token is not an error
                return None, Response(json.dumps({"message": "Token revoked."}), mimetype="application/json")
            grant = form.get("grant_type")
            if grant == "password":
                username = form.get("username") or ""
                if not username.strip():
                    return None, _json_error(400, "invalid_request", "Username and password are required.")
                return self.env_for_username(username)
            if grant == "refresh_token":
                env = self.env_from_token(form.get("refresh_token") or "")
                if env:
                    return env, None
                return None, _json_error(400, "invalid_grant", "Refresh token is invalid or expired.")
            # Missing / unsupported grant_type: any environment gives the standard error
            return self.names[0], None

        return None, _json_error(401, "authorization_required", "Missing Authorization Header")

    # ---------- WSGI ----------

    def health(self):
        envs = {}
        for name, app in self.apps.items():
            envs[name] = {"engine": app.config["DB_ENGINE"], "database": app.config["DB_NAME"]}
        body = {"status": "ok", "message": "Task Management API", "mode": "single-url",
                "locked_to": self.locked_to, "environments": envs}
        return Response(json.dumps(body), mimetype="application/json")

    def __call__(self, environ, start_response):
        request = Request(environ)
        if request.path == "/" and request.method in ("GET", "HEAD"):
            return self.health()(environ, start_response)
        if request.method == "OPTIONS":  # CORS preflight: any environment answers it the same way
            return self.apps[self.names[0]](environ, start_response)

        env, error = self.pick(request)
        if error is not None:
            return error(environ, start_response)
        return self.apps[env](environ, start_response)


application = EnvironmentGateway()

if __name__ == "__main__":
    from werkzeug.serving import run_simple

    port = int(os.getenv("BACKEND_PORT") or 5000)
    print(f"Environments: {', '.join(application.names)}  ->  http://localhost:{port}", file=sys.stderr)
    print(f"ACTIVE_PROFILE is read from {PROFILE_FILE} (now: {application.switch.current() or 'single'}); "
          "edit and save it to switch, no restart needed.", file=sys.stderr)
    run_simple("0.0.0.0", port, application, use_reloader=False, use_debugger=False)