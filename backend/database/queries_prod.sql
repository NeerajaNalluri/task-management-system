-- ============================================================
--  PROD queries  -  database: task_management_prod
-- ============================================================
-- In DBeaver: click the  taskmgr-prod  connection, open an SQL editor (Ctrl+]),
-- paste this file, put the cursor inside ONE query and press Ctrl+Enter.
-- (Ctrl+Enter runs only the query under the cursor.)
-- The prod connection asks you to confirm before running, and auto-commit is off.
--
-- Same database from the command line:
--   docker exec -it taskmgr-prod-db-1 psql -U postgres -d task_management_prod
-- Website for this data: http://localhost:3000  (green PROD badge)
--
-- This file only READS data. To change prod data, use the website.


-- 0) CHECK FIRST: am I on PROD?  Must say  task_management_prod
SELECT current_database() AS database,
       CASE WHEN current_database() = 'task_management_prod'
            THEN 'OK - this is PROD (read carefully, change nothing)'
            ELSE 'STOP - this is NOT prod, switch connection' END AS check_result;

-- 0b) Optional safety: make this SQL editor read-only until you disconnect.
--     After running it, any INSERT/UPDATE/DELETE here is refused.
SET SESSION CHARACTERISTICS AS TRANSACTION READ ONLY;

-- 1) Everything at a glance: how many rows in each table (prod starts with 10 tasks, 2 users)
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

-- 4) Project progress: totals and completion rate (same numbers as the Reports page)
SELECT COUNT(*) AS total,
       COUNT(*) FILTER (WHERE status = 'todo') AS todo,
       COUNT(*) FILTER (WHERE status = 'in_progress') AS in_progress,
       COUNT(*) FILTER (WHERE status = 'done') AS done,
       ROUND(100.0 * COUNT(*) FILTER (WHERE status = 'done') / NULLIF(COUNT(*), 0)) AS completion_percent
FROM tasks;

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

-- 7) Tasks due in the next 7 days
SELECT id, title, due_date, status
FROM tasks
WHERE due_date BETWEEN CURRENT_DATE AND CURRENT_DATE + 7
  AND status <> 'done'
ORDER BY due_date;

-- 8) High-priority tasks that are not done
SELECT t.id, t.title, t.status, t.due_date, u.username AS assigned_to
FROM tasks t
LEFT JOIN users u ON u.id = t.assigned_to
WHERE t.priority = 'high'
  AND t.status <> 'done'
ORDER BY t.due_date;

-- 9) Tasks per category, with how many are done
SELECT category,
       COUNT(*) AS total,
       COUNT(*) FILTER (WHERE status = 'done') AS done
FROM tasks
GROUP BY category
ORDER BY total DESC;

-- 10) Recent activity: what changed in the last 7 days
SELECT id, title, status, updated_at
FROM tasks
WHERE updated_at >= NOW() - INTERVAL '7 days'
ORDER BY updated_at DESC;

-- 11) Logged-out (revoked) tokens, newest first
SELECT id, jti, revoked_at
FROM token_blocklist
ORDER BY revoked_at DESC;

-- 12) OAuth clients (secrets are hashed; public clients have none)
SELECT client_id, name,
       CASE WHEN client_secret_hash IS NULL THEN 'public' ELSE 'confidential' END AS type,
       allowed_scopes, grant_types
FROM oauth_clients
ORDER BY id;
