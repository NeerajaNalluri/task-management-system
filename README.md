# Task Management System

Flask backend (PostgreSQL, MySQL or SQLite), Next.js + React frontend, OAuth 2.0 token authentication (JWT Bearer tokens with scopes).

| Role  | View tasks | Create / edit / delete tasks | Manage users | Reports | Logout |
|-------|:---:|:---:|:---:|:---:|:---:|
| Admin | ✅ | ✅ | ✅ | ✅ | ✅ |
| User  | ✅ | ❌ | ❌ | ❌ | ✅ |

## Folder layout

```
task-management-system/
├── .env                     # ACTIVE_PROFILE=dev | prod | sandbox | uat  (the switch)
├── .env.<profile>           # each profile's settings: DB engine, passwords, ports
├── docker-compose.yml       # all 4 environments, their containers and users (x-users)
├── taskmgr.ps1              # runs docker compose for the active profile
├── backend/
│   ├── app.py               # Flask API (runs on its own, port 5000)
│   ├── config.py            # picks the profile, loads .env.<profile>, builds the DB URL
│   ├── profile_users.py     # reads each backend's x-users from docker-compose.yml
│   ├── test_logins.py       # checks each profile lets in only its own users
│   ├── extensions.py        # db + jwt objects
│   ├── models.py            # User, Task, OAuthClient, TokenBlocklist tables
│   ├── oauth.py             # scopes, client authentication, OAuth error format
│   ├── decorators.py        # @scope_required("tasks:write")
│   ├── routes/auth.py       # /api/auth/token, /revoke, /logout, /me
│   ├── routes/tasks.py      # task CRUD
│   ├── routes/users.py      # user management
│   ├── routes/reports.py    # report summary
│   ├── seed.py              # creates database, tables, the profile's users, starter tasks, OAuth clients
│   ├── seed_data.py         # starter tasks per profile
│   ├── database/schema.sql  # same tables as plain SQL
│   ├── database/queries_dev.sql  # handy queries for the DEV database (DBeaver: taskmgr-dev)
│   ├── database/queries_prod.sql # read-only queries for the PROD database (DBeaver: taskmgr-prod)
│   ├── requirements.txt
│   └── .env.example
└── frontend/                # Next.js + React app (runs on its own, port 3000)
    ├── package.json         # npm scripts: dev, build, start
    ├── next.config.mjs      # Next.js settings
    ├── .env.example         # NEXT_PUBLIC_API_BASE_URL - where the backend runs
    ├── app/                 # pages: each folder is a URL
    │   ├── layout.js        # <html>/<body> around every page
    │   ├── globals.css      # all styles
    │   ├── page.js          # /         → forwards to login or your home
    │   ├── login/page.js    # /login
    │   ├── admin/layout.js  # /admin/* → admins only, shared sidebar + dialogs
    │   ├── admin/page.js    # /admin          (dashboard)
    │   ├── admin/users/page.js    # /admin/users
    │   ├── admin/reports/page.js  # /admin/reports
    │   └── user/page.js     # /user           (read-only home)
    ├── components/          # reusable React parts: shell, tables, dialogs, charts, icons
    └── lib/
        ├── auth.js          # OAuth client: login, refresh, revoke, Bearer requests
        ├── http.js          # JSON API helper
        ├── workspace.js     # tasks + users shared between pages
        ├── store.js         # tiny shared-state helper
        ├── toast.js, tooltip.js
        └── format.js        # labels, dates, filters
```

## Profiles: one switch picks the users and the database

The project-root `.env` has one setting, `ACTIVE_PROFILE`. It decides which `.env.<profile>`
file is used. That file decides the **database** (`DB_ENGINE`), and `x-users` in `docker-compose.yml`
decides the **login accounts** created in that database.

| Profile | Task | Database | Users (from `docker-compose.yml`) | Website | API | DB port on your PC |
|---|---|---|---|---|---|---|
| `dev` | 1 | PostgreSQL `task_management_dev` | `DevUser1` (admin), `DevUser2` (user) | :3001 | :5001 | 5434 |
| `prod` | 1 | PostgreSQL `task_management_prod` | `ProdUser1` (admin), `ProdUser2` (user) | :3000 | :5000 | 5433 |
| `sandbox` | 2 | PostgreSQL `task_management_sandbox` | `SandboxUser1` (admin), `SandboxUser2` (user) | :3002 | :5002 | 5435 |
| `uat` | 2 | MySQL `task_management_uat` | `UatUser1` (admin), `UatUser2` (user) | :3003 | :5003 | 3307 |

Passwords are in `x-users` in `docker-compose.yml` (e.g. `DevUser1@123`). Admins sign in on the **Admin**
tab, users on the **User** tab. Each profile's users exist **only in that profile's database**,
so `DevUser1` is rejected on prod and `ProdUser1` is rejected on dev.

**Switch profile:** edit `.env` → `ACTIVE_PROFILE=uat`, then run `.\taskmgr.ps1 up` (Docker) or
`python seed.py` / `python app.py` (local). Nothing else changes.

**First time:** copy the templates (the real files are git-ignored), and set your own passwords:

```powershell
copy .env.example         .env
copy .env.dev.example     .env.dev
copy .env.prod.example    .env.prod
copy .env.sandbox.example .env.sandbox
copy .env.uat.example     .env.uat
```

**uat uses MySQL:** `.env.uat` sets `DB_ENGINE=mysql` and `COMPOSE_PROFILES=uat,uat-mysql`, so Docker
starts a `mysql:8.4` container (files in `data/uat/mysql`). In DBeaver, connect to `localhost:3307`
and set the driver property `allowPublicKeyRetrieval=true`.
For SQLite instead, set `DB_ENGINE=sqlite` and `COMPOSE_PROFILES=uat`.

**Add or change accounts:** edit `x-users` in `docker-compose.yml` and run `python seed.py` (or `.\taskmgr.ps1 up`).
Seeding only *adds* missing accounts. It never changes an existing account's password or role.

### Test the logins

```powershell
.\taskmgr.ps1 test               # active profile, running in Docker
.\taskmgr.ps1 test -Use prod     # another profile, without editing .env
cd backend; python test_logins.py   # locally, straight against the active profile's database
```

It signs in every user of the active profile and checks that every user from the **other**
profiles gets `invalid_grant`. Exit code 0 means all checks passed.

## Setup (without Docker)

The backend and frontend run separately, each in its own terminal.

### 1. Backend (API)

```powershell
cd task-management-system\backend
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
python seed.py              # creates the database, tables, the profile's users, tasks, OAuth clients
python app.py               # API on the profile's BACKEND_PORT (dev: http://localhost:5001)
```

The backend reads `ACTIVE_PROFILE` from the project-root `.env` and loads `.env.<profile>`.
To use another profile for one command only: `$env:ACTIVE_PROFILE="uat"; python seed.py`.
For PostgreSQL/MySQL profiles, run locally it connects to `localhost:<DB_HOST_PORT>`, which is the
profile's Docker database. So start that with `.\taskmgr.ps1 up` first, or set `DB_HOST`/`DB_PORT`.
SQLite profiles need no database server.

On Python 3.15, if `pip install` fails building PyYAML ("Microsoft Visual C++ 14.0 is required"),
run `$env:PYYAML_FORCE_LIBYAML="0"` first. That installs the pure-Python version.

### 2. Frontend (Next.js + React) — http://localhost:3000

Needs [Node.js](https://nodejs.org) (LTS).

```powershell
cd task-management-system\frontend
npm install                 # first time only
npm run dev                 # open http://localhost:3000
```

`npm run build` creates a production build; `npm start` serves it on port 3000.

If you change ports:
- frontend → backend address: copy `frontend/.env.example` to `frontend/.env.local` and set `NEXT_PUBLIC_API_BASE_URL`
- backend → allowed frontend address: set `CORS_ORIGINS` in `.env.<profile>`

## Run with Docker: separate profiles

Needs [Docker Desktop](https://www.docker.com/products/docker-desktop/). There is one
`docker-compose.yml`. `taskmgr.ps1` reads `ACTIVE_PROFILE` from `.env` and passes the matching
`--env-file` to docker compose:

| Command | Does |
|---|---|
| `.\taskmgr.ps1 up` | Build and start the active profile |
| `.\taskmgr.ps1 up -Use sandbox` | Same, for another profile (`.env` is not changed) |
| `.\taskmgr.ps1 ps` / `logs` / `test` / `down` | Containers / backend log / login check / stop |

If Windows blocks the script: `powershell -ExecutionPolicy Bypass -File .\taskmgr.ps1 up`.
The plain command still works too: `docker compose --env-file .env.uat up -d --build`.

| | dev | prod | sandbox | uat |
|---|---|---|---|---|
| Containers | db, backend, frontend | db, backend, frontend | db, backend, frontend | mysql, backend, frontend |
| Database files | `data/dev/postgres/` | `data/prod/postgres/` | `data/sandbox/postgres/` | `data/uat/mysql/` |
| Badge | orange DEV | green PROD | purple SANDBOX | blue UAT |
| Starter tasks | 4 `[DEV]` | 10 | 3 `[SANDBOX]` | 4 `[UAT]` |

### How the separation works

- **Written out per environment:** `docker-compose.yml` has a block for each one (`dev-*`, `prod-*`, `sandbox-*`, `uat-*`). `COMPOSE_PROFILES` in `.env.<profile>` picks the block to start.
- **Project name:** `name: taskmgr-${APP_ENV}` gives each environment its own compose project and private network, so all can run at the same time.
- **Database engine:** DB_ENGINE in the env file tells the backend which driver to use (postgresql, mysql or sqlite).
- **Users:** on start-up the backend runs `seed.py`, which creates the users in that environment's `x-users` list in `docker-compose.yml`, in that environment's database only.
- **Different ports:** each block in `docker-compose.yml` publishes its own ports. If you change one, also change `FRONTEND_PORT`, `BACKEND_PORT` or `DB_HOST_PORT` in `.env.<profile>`, which local runs and `taskmgr.ps1` use.
- **Different `JWT_SECRET_KEY`:** a token issued by dev is rejected by prod (`Signature verification failed`).
- **The backend knows its profile** from `APP_ENV`. `GET /` returns
  `{"environment": "uat", "engine": "sqlite", "database": "task_management_uat", ...}`.
- **The frontend knows its profile** from `NEXT_PUBLIC_APP_ENV` and shows a badge in the
  corner of every page. This value and the API address are baked in at build time, so each
  profile builds its own frontend image.
- **Migrations** (`database/migrations/*.sql`) upgrade old PostgreSQL databases and only run
  on PostgreSQL. New databases on any engine get every column from `create_all()`.

### Database mount: data doesn't vanish

The database uses a **bind mount**: `./data/<env>/postgres` on your PC is mounted at
`/var/lib/postgresql/data` in the container. The data lives in that folder, not inside the container, so:

| Command | Containers | Data |
|---|---|---|
| `docker compose --env-file .env.dev stop` | stopped | kept |
| `docker compose --env-file .env.dev down` | deleted | kept |
| `docker compose --env-file .env.dev down -v` | deleted | **kept** (bind mounts aren't volumes) |
| Delete the `data/dev` folder (while dev is down) | – | **gone**: next start re-creates it with the 4 starter tasks |

Starter tasks are added only when the tasks table is empty, so restarting never duplicates or resets your data.

### How to see the data

1. **Website:** log in on http://localhost:3001 (dev) or http://localhost:3000 (prod).
2. **API:** `GET http://localhost:5001/` shows which environment and database answered.
   Get a token from `POST /api/auth/token`, then call `GET /api/tasks`.
3. **psql inside the database container:**
   ```powershell
   docker exec -it taskmgr-dev-db-1  psql -U postgres -d task_management_dev  -c "SELECT id, title, status FROM tasks;"
   docker exec -it taskmgr-prod-db-1 psql -U postgres -d task_management_prod -c "SELECT id, title, status FROM tasks;"
   ```
4. **DBeaver:** create one connection per environment (host `localhost`, port `5434` or `5433`,
   user `postgres`, password from the env file). Then open `task_management_<env> → Schemas → public → Tables`.
5. **Files on disk:** `data/dev/postgres` and `data/prod/postgres`. These are PostgreSQL's raw files.
   Don't edit them; use options 1–4 instead.

### Everyday commands

Put `--env-file .env.dev` or `--env-file .env.prod` on every command:

| Command | Does |
|---|---|
| `docker compose --env-file .env.dev up -d --build` | Build and start dev |
| `docker compose --env-file .env.dev ps` | Show dev's 3 containers and their health |
| `docker compose --env-file .env.dev logs -f dev-backend` | Follow dev's API log |
| `docker compose --env-file .env.dev down` | Stop and remove dev's containers (data kept) |
| `docker ps` | All running containers, both environments |

Logins: see `x-users` in `docker-compose.yml` and the profile table at the top. The old shared `admin` and
`user` accounts (same password in every database) are removed by `seed.py`, and their tasks
are handed to the profile's first admin / user, so no login works in more than one profile.

## Run with Docker: ONE URL for every environment

Instead of four websites (:3000-:3003), run one website and one backend. **The login decides
the environment**: `DevUser1` works in the dev database, `UatUser1` in the UAT MySQL database, and so on.

```
http://localhost:8080  ->  frontend (Next.js)  --/api/...-->  backend/gateway.py
                                                              |-- dev      PostgreSQL  task_management_dev
                                                              |-- prod     PostgreSQL  task_management_prod
                                                              |-- sandbox  PostgreSQL  task_management_sandbox
                                                              '-- uat      MySQL       task_management_uat
```

1. Stop the separate environments (they use the same data folders):
   `.\taskmgr.ps1 down -Use dev` (and `prod`, `sandbox`, `uat`).
2. Make `.env.single` from your existing `.env.<profile>` files (same DB passwords, so your data still opens):
   `python backend/make_single_env.py`
3. Start it: `.\taskmgr.ps1 up -Use single` (or set `ACTIVE_PROFILE=single` in `.env` and run `.\taskmgr.ps1 up`).
4. Open http://localhost:8080 and sign in as any user from the table above. The badge in the corner
   shows which environment you are in. Check every login with `.\taskmgr.ps1 test -Use single`.

**Which login goes where** is `ENV_USER_MAP` in `.env.single`:

```
ENV_USER_MAP=DevUser*:dev,ProdUser*:prod,SandboxUser*:sandbox,UatUser*:uat
```

`*` matches anything, case does not matter and the first match wins. A username that matches no rule
(for example one an admin added later) is looked up in every database; it must exist in exactly one.

**How it stays separate:** the token you get at sign-in says which environment it is for
(`"env": "uat"`) and is signed with that environment's own `UAT_JWT_SECRET_KEY`. Every request goes
to the environment named in its token, and that environment checks the signature with its own
secret, so a token can't be edited to reach another database. The backend refuses to start if two
environments share a secret.

| File | What it does |
|---|---|
| `docker-compose.single.yml` | 4 databases, 1 backend, 1 frontend; the users of every environment (`x-users`) |
| `.env.single` | `ENVIRONMENTS`, `ENV_USER_MAP`, `APP_PORT` and each environment's `DEV_*` / `PROD_*` / `SANDBOX_*` / `UAT_*` settings |
| `backend/gateway.py` | the one backend: sends each request to the right environment's database |
| `backend/seed_all.py` | runs `seed.py` for every environment |
| `backend/make_single_env.py` | writes `.env.single` from `.env.dev`, `.env.prod`, `.env.sandbox`, `.env.uat` |

Without Docker: `cd backend`, `python seed_all.py`, then `python gateway.py` (reads `../.env.single`, uses
`localhost` and each `*_DB_HOST_PORT`), and `npm run dev` in `frontend` (forwards `/api` to `http://localhost:5000`).

## OAuth 2.0

### Clients
| client_id | Type | Used by |
|---|---|---|
| `taskforge-web` | public (no secret) | the browser app — browser code can't keep a secret |
| `taskforge-cli` | confidential (has a secret) | scripts / Postman. `seed.py` prints the secret once; get a new one with `python seed.py --reset-cli-secret` |

### Scopes
| Scope | Allows | Admin | User |
|---|---|:---:|:---:|
| `tasks:read` | view tasks | ✅ | ✅ |
| `tasks:write` | create, edit, delete tasks | ✅ | |
| `users:manage` | manage accounts | ✅ | |
| `reports:read` | view reports | ✅ | |

A token gets *requested scopes ∩ scopes allowed for the role ∩ scopes allowed for the client*.
If no `scope` is sent, it gets everything the role allows.

### Endpoints
| Endpoint | Purpose |
|---|---|
| `POST /api/auth/token` `grant_type=password` | username + password → `access_token` (30 min) + `refresh_token` (7 days) |
| `POST /api/auth/token` `grant_type=refresh_token` | new access token **and** a new refresh token; the old refresh token stops working (rotation) |
| `POST /api/auth/revoke` | revoke an access or refresh token (RFC 7009) — used by Logout |
| `POST /api/auth/logout` | revoke the token in the `Authorization` header |
| `GET /api/auth/me` | current user + token scopes |

`/token` and `/revoke` take form data (`application/x-www-form-urlencoded`) and need `client_id`
(plus `client_secret`, or HTTP Basic auth, for confidential clients). Errors use the standard
`{"error": "...", "error_description": "..."}` format.

Example with the confidential client:
```bash
curl -X POST http://localhost:5000/api/auth/token \
  -u taskforge-cli:<secret> \
  -d grant_type=password -d username=admin -d password=Admin@123 -d "scope=tasks:read"
```

### Flow
1. Login page → `POST /token` with `client_id=taskforge-web`, `grant_type=password`.
2. Server checks client, password and portal (admin/user tab), then issues tokens containing `role` and `scope`.
3. `frontend/lib/auth.js` sends `Authorization: Bearer <access_token>` on every request.
4. `@scope_required(...)` checks the signature, expiry, revocation, that the user still exists, and the scope → 401 / 403.
5. On a 401 the browser uses the refresh token once (rotation), then retries.
6. Logout revokes both tokens via `/revoke`; they're stored in `token_blocklist`.

If an admin changes someone's role, that person's scopes are re-checked on their next token refresh.

## API

All need `Authorization: Bearer <access_token>`.

| Method | URL | Scope |
|---|---|---|
| GET | `/api/tasks` (optional `?status=todo`) | `tasks:read` |
| GET | `/api/tasks/<id>` | `tasks:read` |
| POST / PUT / DELETE | `/api/tasks`, `/api/tasks/<id>` | `tasks:write` |
| GET / POST | `/api/users` | `users:manage` |
| PUT / DELETE | `/api/users/<id>` | `users:manage` |
| GET | `/api/reports/summary` | `reports:read` |

Task fields: `title` (required), `description`, `status` (`todo` / `in_progress` / `done`),
`priority` (`low` / `medium` / `high`), `due_date` (`YYYY-MM-DD`), `assigned_to` (user id).

User fields: `username` (3-80 chars), `email`, `role` (`admin` / `user`), `password` (8+ chars;
optional on edit). An admin can't delete or demote themselves, and there must always be one admin.
Deleting a user unassigns their tasks.
