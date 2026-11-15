# Index benchmark results

Measured with `db/bench.sql` on PostgreSQL 16.15, 100,000 task rows, 200 assignees, 4 statuses
(about 120 rows per assignee/status pair). One "list page" = the paged query (`ORDER BY created_at DESC,
id DESC LIMIT 50`) plus its `count(*)` query, for a random assignee and status. Each round is 3,000 list
pages after 300 warm-up pages; three rounds per variant. Run on a shared cloud sandbox, so treat the
absolute numbers as indicative and re-run on your own machine.

| Variant | Average per list page (3 rounds) | p95 (3 rounds) | Plan |
|---|---|---|---|
| No index | 10.6 / 10.9 / 10.8 ms | 16.9 / 17.6 / 16.1 ms | Seq Scan, 99,879 rows filtered out |
| `idx_tasks_assignee_status (assignee_id, status)` | 0.19 / 0.22 / 0.21 ms | 0.28 / 0.37 / 0.32 ms | Bitmap Index Scan |

Roughly a 50x reduction in average time. `EXPLAIN (ANALYZE, BUFFERS)` for one query: 1,567 buffer hits and
5.3 ms without the index, 121 buffer hits and 0.18 ms with it.
