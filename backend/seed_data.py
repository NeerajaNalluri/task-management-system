"""Starter tasks for each profile (APP_ENV). seed.py adds them only when the tasks table is empty.

Each task: (title, description, status, priority, category, due in N days, assignee)
assignee is a role: "admin" = the profile's first admin in docker-compose.yml (e.g. DevUser1),
                    "user"  = the profile's first user (e.g. DevUser2).
"""

STARTER_TASKS = {
    # dev: a small set of obviously-test data, so you can tell at a glance you're in dev
    "dev": [
        ("[DEV] Try creating a task", "Sample data for local testing", "todo", "low", "testing", 3, "user"),
        ("[DEV] Check login flow", "Admin and user portals", "in_progress", "medium", "testing", 1, "admin"),
        ("[DEV] Fix table sorting", "Sorting by due date is wrong", "todo", "high", "development", -1, "user"),
        ("[DEV] Update README", "Document the dev setup", "done", "low", "documentation", -2, "admin"),
    ],
    # sandbox (PostgreSQL): a place to experiment
    "sandbox": [
        ("[SANDBOX] Experiment freely", "Nothing here is real", "todo", "low", "general", 2, "user"),
        ("[SANDBOX] Try the reports page", "Charts by status and priority", "in_progress", "medium", "testing", 1, "admin"),
        ("[SANDBOX] Break something", "Then reset by deleting data/sandbox", "todo", "high", "testing", -1, "user"),
    ],
    # uat (SQLite or MySQL): acceptance testing before a release
    "uat": [
        ("[UAT] Sign-off: login", "Admin and user portals", "done", "high", "testing", -2, "admin"),
        ("[UAT] Sign-off: task CRUD", "Create, edit, delete as admin", "in_progress", "high", "testing", 1, "admin"),
        ("[UAT] Sign-off: read-only user", "User can view but not edit", "todo", "medium", "testing", 3, "user"),
        ("[UAT] Sign-off: reports", "Numbers match the task list", "todo", "medium", "testing", 5, "user"),
    ],
    # prod: the "real" project plan
    "prod": [
        ("Design login screens", "Admin and user portals", "done", "high", "design", -10, "user"),
        ("Set up PostgreSQL schema", "Users, tasks and token tables", "done", "high", "development", -8, "admin"),
        ("Build task CRUD API", "Create, read, update, delete endpoints", "done", "high", "development", -5, "admin"),
        ("OAuth 2.0 login", "Token, refresh, revoke endpoints", "done", "high", "development", -3, "admin"),
        ("Task list UI", "Table with filters and search", "in_progress", "medium", "design", 2, "user"),
        ("Reports page", "Charts by status, priority, category", "in_progress", "medium", "development", 4, "admin"),
        ("Write API documentation", "Endpoints and token flow", "todo", "low", "documentation", 7, "user"),
        ("QA test pass", "Login, logout, permissions", "todo", "medium", "testing", 9, "user"),
        ("Database backups", "Nightly dump of the prod database", "todo", "high", "development", 12, "admin"),
        ("Release v1.0", "Deploy and announce", "todo", "high", "general", 14, "admin"),
    ],
}
