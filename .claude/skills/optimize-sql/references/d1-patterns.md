# D1 patterns

Names are illustrative. Use the real schema.

## Indexes
Match the query: equality columns first, then the range or sort column.

```sql
CREATE INDEX IF NOT EXISTS idx_objects_level_chunk ON objects (level_id, chunk_x, chunk_y);
EXPLAIN QUERY PLAN SELECT id, x, y FROM objects WHERE level_id = ? AND chunk_x = ? AND chunk_y = ?;
PRAGMA optimize;
```

- A multi-column index is used from its leftmost column onward.
- A partial index (`WHERE deleted_at IS NULL`) suits queries that always carry that condition.
- `SEARCH ... USING INDEX` is good. `SCAN` or `USE TEMP B-TREE` deserves a look.

## Common problems
| Problem | Fix |
|---|---|
| `SELECT *` | Select needed columns |
| `OFFSET` paging on large tables | Keyset: `WHERE seq > ? ORDER BY seq LIMIT ?` |
| `ORDER BY RANDOM()` | Pick by a random key |
| `LIKE '%term%'` | FTS5, or a prefix search |
| Function on an indexed column | Compare the raw column to a computed value |
| Query inside a loop | One `IN (...)` query or `db.batch()` |
| `COUNT(*)` on every request | Maintain a counter |

## Batch writes
`db.batch()` runs statements as one transaction. D1 allows 100 bound parameters per query, so chunk multi-row inserts and `IN` lists.

```js
const Statement = Env.DB.prepare("INSERT INTO objects (level_id, object_id, x, y) VALUES (?, ?, ?, ?)")

await Env.DB.batch(
	PlacedObjects.map((PlacedObject) =>
		Statement.bind(LevelId, PlacedObject.ObjectId, PlacedObject.X, PlacedObject.Y)
	)
)
```

## References
- https://developers.cloudflare.com/d1/best-practices/use-indexes/
- https://developers.cloudflare.com/d1/platform/limits/
