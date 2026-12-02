"""Create the database (if missing), tables, the profile's users, starter tasks and OAuth clients.

Which database and which users depend on the ACTIVE PROFILE (see config.py):
  - the database comes from .env.<profile>  (DB_ENGINE = postgresql / mysql / sqlite)
  - the users come from docker-compose.yml -> <profile>

Run:  python seed.py                      (safe to run again; skips what exists)
      python seed.py --reset-cli-secret   (generate a new secret for the taskforge-cli client)
"""

import secrets
import sys
from datetime import date, timedelta
from pathlib import Path

from sqlalchemy import create_engine, text
from sqlalchemy.exc import OperationalError

from app import app
from config import Config
from extensions import db
from models import OAuthClient, Task, User
from oauth import SCOPES
from profile_users import load_profile_users
from seed_data import STARTER_TASKS

WEB_CLIENT_ID = "taskforge-web"
CLI_CLIENT_ID = "taskforge-cli"

# Accounts older versions created in every database with the same password
LEGACY_ACCOUNTS = ("admin", "user")


def connection_help(error):
    where = Config.PROFILE_FILE or "backend/.env"
    print(f"\nCould not connect to the {Config.DB_ENGINE} database. Check the DB_* values in {where}")
    if Config.DB_ENGINE != "sqlite":
        print("  - DB_PASSWORD must be the database's real password")
        print(f"  - the database server must be running on {Config.DB_HOST}:{Config.DB_PORT}")
    print(f"\nDetails: {getattr(error, 'orig', error)}")
    sys.exit(1)


def ensure_database_exists():
    """Create the database itself if it's missing (SQLite: create the folder for the file)."""
    if Config.DB_ENGINE == "sqlite":
        Config.SQLITE_DIR.mkdir(parents=True, exist_ok=True)
        return

    if Config.DB_ENGINE == "postgresql":
        server_url = Config.SQLALCHEMY_DATABASE_URI.set(database="postgres")
        exists_sql = "SELECT 1 FROM pg_database WHERE datname = :name"
        create_sql = f'CREATE DATABASE "{Config.DB_NAME}"'
    else:  # mysql: connect without choosing a database
        server_url = Config.SQLALCHEMY_DATABASE_URI.set(database=None)
        exists_sql = "SELECT 1 FROM information_schema.schemata WHERE schema_name = :name"
        create_sql = f"CREATE DATABASE `{Config.DB_NAME}` CHARACTER SET utf8mb4"

    engine = create_engine(server_url, isolation_level="AUTOCOMMIT")
    try:
        with engine.connect() as conn:
            if not conn.execute(text(exists_sql), {"name": Config.DB_NAME}).scalar():
                conn.execute(text(create_sql))
                print(f"Created database '{Config.DB_NAME}'.")
    except OperationalError as e:
        connection_help(e)
    finally:
        engine.dispose()


def run_migrations():
    """Apply every .sql file in database/migrations, in name order (PostgreSQL only).

    create_all() only creates NEW tables; it never adds columns to existing ones.
    The migrations upgrade PostgreSQL databases made by older versions of this app.
    A brand-new database (including every SQLite/MySQL one) is created by create_all()
    with all columns already in place, so it doesn't need them.
    """
    if Config.DB_ENGINE != "postgresql":
        return
    folder = Path(__file__).parent / "database" / "migrations"
    for path in sorted(folder.glob("*.sql")):
        with db.engine.begin() as conn:
            conn.exec_driver_sql(path.read_text(encoding="utf-8"))
        print(f"Applied migration {path.name}")


def create_users(accounts):
    for info in accounts:
        if User.query.filter_by(username=info["username"]).first():
            print(f"'{info['username']}' already exists, skipping.")
            continue
        if User.query.filter_by(email=info["email"]).first():
            print(f"Email {info['email']} is already used by another account, skipping '{info['username']}'.")
            continue
        user = User(username=info["username"], email=info["email"], role=info["role"])
        user.set_password(info["password"])
        db.session.add(user)
        print(f"Created {info['role']}: {info['username']} / {info['password']}")
    db.session.commit()


def remove_legacy_accounts(accounts):
    """Delete the old shared accounts (admin / user) that older versions created in EVERY
    database, so they can't log in to more than one profile. Their tasks are handed to the
    profile's first admin / first user from docker-compose.yml. Skipped if docker-compose.yml lists them."""
    listed = {a["username"] for a in accounts}
    first = {}
    for info in accounts:
        first.setdefault(info["role"], User.query.filter_by(username=info["username"]).first())

    for name in LEGACY_ACCOUNTS:
        old = User.query.filter_by(username=name).first()
        if not old or name in listed:
            continue
        heir = first.get(old.role) or first.get("admin")
        heir_id = heir.id if heir else None
        Task.query.filter_by(assigned_to=old.id).update({"assigned_to": heir_id})
        Task.query.filter_by(created_by=old.id).update({"created_by": first["admin"].id if first.get("admin") else None})
        db.session.delete(old)
        print(f"Removed shared legacy account '{name}' (its tasks now belong to {heir.username if heir else 'nobody'}).")
    db.session.commit()


def create_starter_tasks(accounts):
    """Only when the tasks table is empty. In seed_data.py the assignee is "admin" or "user",
    meaning the profile's first admin / first user from docker-compose.yml."""
    if Task.query.count() > 0:
        print("Tasks already exist, skipping starter tasks.")
        return

    by_role = {}
    for info in accounts:
        by_role.setdefault(info["role"], User.query.filter_by(username=info["username"]).first())
    creator = by_role.get("admin")
    today = date.today()
    starter = STARTER_TASKS.get(Config.APP_ENV, STARTER_TASKS["dev"])
    for title, desc, status, priority, category, days, role in starter:
        assignee = by_role.get(role)
        db.session.add(Task(
            title=title, description=desc, status=status, priority=priority, category=category,
            due_date=today + timedelta(days=days),
            assigned_to=assignee.id if assignee else None,
            created_by=creator.id if creator else None,
        ))
    db.session.commit()
    print(f"Added {len(starter)} starter tasks for the '{Config.APP_ENV}' profile.")


def create_oauth_clients():
    all_scopes = " ".join(SCOPES)
    if not OAuthClient.query.filter_by(client_id=WEB_CLIENT_ID).first():
        db.session.add(OAuthClient(
            client_id=WEB_CLIENT_ID, name="Task Manager web app (browser)",
            allowed_scopes=all_scopes, grant_types="password refresh_token",
        ))  # public client: no secret, because browser code can't hide one
        print(f"Created public OAuth client '{WEB_CLIENT_ID}'.")

    cli = OAuthClient.query.filter_by(client_id=CLI_CLIENT_ID).first()
    if not cli or "--reset-cli-secret" in sys.argv:
        secret = secrets.token_urlsafe(32)
        if not cli:
            cli = OAuthClient(
                client_id=CLI_CLIENT_ID, name="Scripts / Postman",
                allowed_scopes=all_scopes, grant_types="password refresh_token",
            )
            db.session.add(cli)
        cli.set_secret(secret)
        print(f"Confidential OAuth client '{CLI_CLIENT_ID}' secret (shown once, save it): {secret}")
    db.session.commit()


def describe_target():
    if Config.DB_ENGINE == "sqlite":
        return f"sqlite file {Config.SQLITE_PATH}"
    return f"{Config.DB_ENGINE} {Config.DB_HOST}:{Config.DB_PORT}/{Config.DB_NAME}"


if __name__ == "__main__":
    accounts = load_profile_users()  # check docker-compose.yml before touching the database
    print(f"Profile '{Config.APP_ENV}' -> {describe_target()}")

    ensure_database_exists()
    with app.app_context():
        try:
            db.create_all()
            run_migrations()
        except OperationalError as e:
            connection_help(e)

        create_users(accounts)
        remove_legacy_accounts(accounts)
        create_starter_tasks(accounts)
        create_oauth_clients()
    print("Done.")
