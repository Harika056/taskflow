-- Reproducible benchmark for the (assignee_id, status) index on the tasks table.
-- Usage: psql -d <database> -f bench.sql        (it drops and recreates tables "users" and "tasks")
\set ON_ERROR_STOP on
\timing off
DROP TABLE IF EXISTS tasks, users CASCADE;

CREATE TABLE users (
  id bigserial PRIMARY KEY, name varchar(255) NOT NULL, email varchar(255) NOT NULL UNIQUE,
  password_hash varchar(255) NOT NULL, role varchar(20) NOT NULL, created_at timestamptz NOT NULL DEFAULT now());

CREATE TABLE tasks (
  id bigserial PRIMARY KEY, title varchar(255) NOT NULL, description varchar(4000),
  status varchar(20) NOT NULL, priority varchar(20) NOT NULL,
  project_id bigint, assignee_id bigint REFERENCES users(id), created_by_id bigint NOT NULL REFERENCES users(id),
  due_date date, created_at timestamptz NOT NULL, updated_at timestamptz NOT NULL);

INSERT INTO users (name, email, password_hash, role)
SELECT 'User ' || g, 'user' || g || '@bench.dev', 'x', 'MEMBER' FROM generate_series(1, 200) g;

INSERT INTO tasks (title, description, status, priority, assignee_id, created_by_id, due_date, created_at, updated_at)
SELECT 'Task ' || g, 'Seed row ' || g,
       (ARRAY['TODO','IN_PROGRESS','IN_REVIEW','DONE'])[1 + floor(random()*4)::int],
       (ARRAY['LOW','MEDIUM','HIGH'])[1 + floor(random()*3)::int],
       1 + floor(random()*200)::bigint, 1,
       current_date + (floor(random()*60) - 30)::int,
       now() - (random() * interval '180 days'), now()
FROM generate_series(1, 100000) g;

VACUUM ANALYZE;

-- One "list page" as the API runs it: the page query plus the count query, for a random assignee and status.
CREATE OR REPLACE FUNCTION bench_list(iterations int) RETURNS TABLE(avg_ms numeric, p95_ms numeric) LANGUAGE plpgsql AS $$
DECLARE
  statuses text[] := ARRAY['TODO','IN_PROGRESS','IN_REVIEW','DONE'];
  t0 timestamptz; a bigint; s text; n bigint; i int; times numeric[] := '{}';
BEGIN
  FOR i IN 1..(iterations + 300) LOOP
    a := 1 + floor(random()*200)::bigint; s := statuses[1 + floor(random()*4)::int];
    t0 := clock_timestamp();
    EXECUTE 'SELECT id, title, status, priority, due_date FROM tasks WHERE assignee_id = $1 AND status = $2 ORDER BY created_at DESC, id DESC LIMIT 50' USING a, s;
    EXECUTE 'SELECT count(*) FROM tasks WHERE assignee_id = $1 AND status = $2' INTO n USING a, s;
    IF i > 300 THEN  -- first 300 are warm-up
      times := times || (extract(epoch FROM clock_timestamp() - t0) * 1000)::numeric;
    END IF;
  END LOOP;
  RETURN QUERY SELECT round(avg(x), 3), round((percentile_cont(0.95) WITHIN GROUP (ORDER BY x))::numeric, 3) FROM unnest(times) x;
END $$;

\echo '=== WITHOUT index (3 rounds of 3000 list pages) ==='
SELECT * FROM bench_list(3000); SELECT * FROM bench_list(3000); SELECT * FROM bench_list(3000);
EXPLAIN (ANALYZE, BUFFERS, COSTS OFF) SELECT id FROM tasks WHERE assignee_id = 42 AND status = 'TODO' ORDER BY created_at DESC, id DESC LIMIT 50;

CREATE INDEX idx_tasks_assignee_status ON tasks (assignee_id, status);
ANALYZE tasks;

\echo '=== WITH index idx_tasks_assignee_status (3 rounds of 3000 list pages) ==='
SELECT * FROM bench_list(3000); SELECT * FROM bench_list(3000); SELECT * FROM bench_list(3000);
EXPLAIN (ANALYZE, BUFFERS, COSTS OFF) SELECT id FROM tasks WHERE assignee_id = 42 AND status = 'TODO' ORDER BY created_at DESC, id DESC LIMIT 50;
