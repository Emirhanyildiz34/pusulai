"""Migrate content data from local yks.db (SQLite) to PostgreSQL (e.g. Neon).

Usage (from backend directory):
    .\.venv\Scripts\python.exe scripts/migrate_sqlite_to_postgres.py --postgres-url "postgresql://..."
"""

import argparse
import asyncio
from datetime import date, datetime, timezone
import sqlite3
from pathlib import Path

from sqlalchemy import text
from sqlalchemy.ext.asyncio import create_async_engine

BACKEND_DIR = Path(__file__).resolve().parent.parent
SQLITE_PATH = BACKEND_DIR / "yks.db"

# Foreign-key safe insertion order for content tables
CONTENT_TABLES = [
    "subjects",
    "topics",
    "questions",
    "micro_notes",
    "daily_bites",
    "daily_challenges",
]

SEQUENCE_TABLES = [
    "subjects",
    "topics",
    "questions",
    "micro_notes",
    "daily_bites",
    "daily_challenges",
]


def normalize_asyncpg_url(url: str) -> str:
    from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit
    if url.startswith("postgres://"):
        url = url.replace("postgres://", "postgresql+asyncpg://", 1)
    elif url.startswith("postgresql://"):
        url = url.replace("postgresql://", "postgresql+asyncpg://", 1)
    parts = urlsplit(url)
    q = []
    for k, v in parse_qsl(parts.query, keep_blank_values=True):
        if k == "channel_binding":
            continue
        if k == "sslmode":
            q.append(("ssl", v))
        else:
            q.append((k, v))
    return urlunsplit((parts.scheme, parts.netloc, parts.path, urlencode(q), parts.fragment))


def coerce_value(val, data_type: str):
    if val is None:
        return None
    dt = data_type.lower()
    if dt == "boolean":
        return bool(val)
    if dt == "date" and isinstance(val, str):
        return date.fromisoformat(val[:10])
    if "timestamp" in dt and isinstance(val, str):
        s = val.replace("Z", "+00:00")
        try:
            d = datetime.fromisoformat(s)
        except ValueError:
            d = datetime.strptime(val[:19], "%Y-%m-%d %H:%M:%S")
        if "with time zone" in dt and d.tzinfo is None:
            d = d.replace(tzinfo=timezone.utc)
        return d
    return val


async def migrate(pg_url: str, batch_size: int = 500) -> None:
    pg_url = normalize_asyncpg_url(pg_url)
    sqlite_con = sqlite3.connect(str(SQLITE_PATH))
    sqlite_con.row_factory = sqlite3.Row
    sqlite_cur = sqlite_con.cursor()

    engine = create_async_engine(pg_url, echo=False)
    async with engine.begin() as conn:
        for table in CONTENT_TABLES:
            rows = sqlite_cur.execute(f"SELECT * FROM {table}").fetchall()
            if not rows:
                print(f"[SKIP] {table}: 0 rows")
                continue

            # Discover existing columns & types in Postgres so we only insert matching ones
            pg_cols_res = await conn.execute(
                text(
                    "SELECT column_name, data_type FROM information_schema.columns "
                    "WHERE table_schema = 'public' AND table_name = :t"
                ),
                {"t": table},
            )
            pg_col_types = {r[0]: r[1] for r in pg_cols_res.fetchall()}
            sqlite_cols = list(rows[0].keys())
            cols = [c for c in sqlite_cols if c in pg_col_types]
            if not cols:
                print(f"[SKIP] {table}: no matching columns in PostgreSQL")
                continue

            col_list = ", ".join(f'"{c}"' for c in cols)
            placeholders = ", ".join(f":{c}" for c in cols)
            insert_sql = text(
                f'INSERT INTO "{table}" ({col_list}) VALUES ({placeholders}) ON CONFLICT DO NOTHING'
            )

            for i in range(0, len(rows), batch_size):
                batch = [
                    {c: coerce_value(row[c], pg_col_types[c]) for c in cols}
                    for row in rows[i : i + batch_size]
                ]
                await conn.execute(insert_sql, batch)

            print(f"[OK]   {table}: {len(rows)} rows processed")

        # Reset integer primary key sequences so future inserts don't collide
        for table in SEQUENCE_TABLES:
            try:
                await conn.execute(
                    text(
                        f"SELECT setval(pg_get_serial_sequence('\"{table}\"', 'id'), "
                        f"COALESCE((SELECT MAX(id) FROM \"{table}\"), 1), true)"
                    )
                )
            except Exception as e:
                print(f"[WARN] sequence reset skipped for {table}: {e}")

    await engine.dispose()
    sqlite_con.close()
    print("\nMigration completed successfully.")


def main() -> None:
    parser = argparse.ArgumentParser(description="Migrate yks.db content tables to PostgreSQL.")
    parser.add_argument("--postgres-url", required=True, help="PostgreSQL connection string (Neon URL)")
    args = parser.parse_args()
    asyncio.run(migrate(args.postgres_url))


if __name__ == "__main__":
    main()
