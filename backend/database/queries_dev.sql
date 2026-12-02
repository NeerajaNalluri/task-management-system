-- ============================================================
--  DEV queries  -  database: task_management_dev
-- ============================================================
-- In DBeaver: click the  taskmgr-dev  connection, open an SQL editor (Ctrl+]),
-- paste this file, put the cursor inside ONE query and press Ctrl+Enter.
-- (Ctrl+Enter runs only the query under the cursor; Alt+X runs the whole file.)
--
-- Same database from the command line:
--   docker exec -it taskmgr-dev-db-1 psql -U postgres -d task_management_dev
-- Website for this data: http://localhost:3001  (orange DEV badge)


-- 0) CHECK FIRST: am I on DEV?  Must say  task_management_dev
SELECT current_database() AS database,
       CASE WHEN current_database() = 'task_management_dev'
            THEN 'OK - this is DEV'
            ELSE 'STOP - this is NOT dev, switch connection' END AS check_result;

-- 1) Everything at a glance: how many rows in each table (dev starts with 4 tasks, 2 users)
SELECT 'tasks' AS table_name, COUNT(*) AS total_rows FROM tasks
UNION ALL SELECT 'users', COUNT(*) FROM users
UNION ALL SELECT 'oauth_clients', COUNT(*) FROM oauth_clients
UNION ALL SELECT 'token_blocklist', COUNT(*) FROM token_blocklist;

-- 2) All users (password is stored as a hash, so we don't show it)
SELECT id, username, email, role, created_at
FROM users
ORDER BY id;

-- 3) All tasks with the assignee's and creator's names
SELECT t.id,
       t.title,
       t.description,
       t.status,
       t.priority,
       t.category,
       t.due_date,
       a.username AS assigned_to,
       c.username AS created_by,
       t.created_at,
       t.updated_at
FROM tasks t
LEFT JOIN users a ON a.id = t.assigned_to
LEFT JOIN users c ON c.id = t.created_by
ORDER BY t.due_date NULLS LAST, t.id;

-- 4) Number of tasks per status
SELECT status, COUNT(*) AS total
FROM tasks
GROUP BY status
ORDER BY status;

-- 5) Tasks per user
SELECT COALESCE(u.username, 'Unassigned') AS assignee,
       COUNT(*) AS total,
       COUNT(*) FILTER (WHERE t.status = 'done') AS done
FROM tasks t
LEFT JOIN users u ON u.id = t.assigned_to
GROUP BY u.username
ORDER BY total DESC;

-- 6) Overdue tasks (past due date and not done)
SELECT t.id, t.title, t.due_date, t.status, u.username AS assigned_to
FROM tasks t
LEFT JOIN users u ON u.id = t.assigned_to
WHERE t.due_date < CURRENT_DATE
  AND t.status <> 'done'
ORDER BY t.due_date;

-- 7) Tasks per category, with how many are done
SELECT category,
       COUNT(*) AS total,
       COUNT(*) FILTER (WHERE status = 'done') AS done
FROM tasks
GROUP BY category
ORDER BY total DESC;

-- 8) Starter tasks vs tasks you added while testing
--    (starter tasks in dev are titled "[DEV] ...")
SELECT CASE WHEN title LIKE '[DEV]%' THEN 'starter task' ELSE 'added while testing' END AS kind,
       COUNT(*) AS total
FROM tasks
GROUP BY kind;

-- 9) Most recently changed tasks (what did my last test do?)
SELECT id, title, status, updated_at
FROM tasks
ORDER BY updated_at DESC
LIMIT 10;

-- 10) Logged-out (revoked) tokens, newest first
SELECT id, jti, revoked_at
FROM token_blocklist
ORDER BY revoked_at DESC;

-- 11) OAuth clients (secrets are hashed; public clients have none)
SELECT client_id, name,
       CASE WHEN client_secret_hash IS NULL THEN 'public' ELSE 'confidential' END AS type,
       allowed_scopes, grant_types
FROM oauth_clients
ORDER BY id;


-- ------------------------------------------------------------
-- DEV ONLY: reset the tasks back to the 4 starter tasks.
-- Run 12, then restart the dev backend:
--   docker compose --env-file .env.dev restart backend
-- seed.py sees an empty tasks table and adds the 4 [DEV] tasks again.
-- NEVER run this on prod.
-- ------------------------------------------------------------
-- 12) Delete all dev tasks (only runs if this really is the dev database)
DELETE FROM tasks
WHERE current_database() = 'task_management_dev';
