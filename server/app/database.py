"""Database connection and initialization."""

import sqlite3
from pathlib import Path

DB_DIR = Path(__file__).resolve().parent.parent / "data"
DB_PATH = DB_DIR / "pm.db"

_migrations = []


def register_migration(version: int, name: str):
    """Decorator to register a migration function."""
    def decorator(func):
        _migrations.append((version, name, func))
        return func
    return decorator


def get_connection() -> sqlite3.Connection:
    DB_DIR.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(DB_PATH))
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL")
    conn.execute("PRAGMA foreign_keys=ON")
    return conn


def run_migrations(conn: sqlite3.Connection):
    conn.execute("""
        CREATE TABLE IF NOT EXISTS _migrations (
            version INTEGER PRIMARY KEY,
            name TEXT NOT NULL,
            applied_at TEXT NOT NULL DEFAULT (datetime('now'))
        )
    """)
    applied = {row[0] for row in conn.execute("SELECT version FROM _migrations").fetchall()}

    for version, name, func in sorted(_migrations, key=lambda m: m[0]):
        if version not in applied:
            print(f"Running migration {version}: {name}")
            with conn:
                func(conn)
                conn.execute("INSERT INTO _migrations (version, name) VALUES (?, ?)", (version, name))

    print("Migrations complete.")


# ===== Migration 001 =====

@register_migration(1, "init_tables")
def _m001(conn: sqlite3.Connection):
    conn.executescript("""
        CREATE TABLE persons (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            role TEXT NOT NULL DEFAULT '',
            resource_team TEXT,
            capacity_per_week REAL NOT NULL DEFAULT 5,
            status TEXT NOT NULL DEFAULT 'available' CHECK(status IN ('available','busy','away')),
            ext_data TEXT NOT NULL DEFAULT '{}',
            created_at TEXT NOT NULL DEFAULT (datetime('now')),
            updated_at TEXT NOT NULL DEFAULT (datetime('now'))
        );

        CREATE TABLE sources (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            type TEXT NOT NULL CHECK(type IN ('excel','csv','manual')),
            config TEXT NOT NULL DEFAULT '{}',
            created_at TEXT NOT NULL DEFAULT (datetime('now'))
        );

        CREATE TABLE tasks (
            id TEXT PRIMARY KEY,
            title TEXT NOT NULL,
            description TEXT NOT NULL DEFAULT '',
            source_id TEXT,
            source_original_id TEXT,
            category TEXT NOT NULL DEFAULT 'other' CHECK(category IN ('requirement','bug','alert','cleanup','other')),
            workload_estimate REAL,
            delivery_date TEXT,
            actual_delivery_date TEXT,
            progress INTEGER NOT NULL DEFAULT 0 CHECK(progress >= 0 AND progress <= 100),
            status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','in_progress','completed','blocked','cancelled')),
            priority TEXT NOT NULL DEFAULT 'medium' CHECK(priority IN ('critical','high','medium','low')),
            difficulty TEXT NOT NULL DEFAULT 'unknown' CHECK(difficulty IN ('easy','medium','hard','unknown')),
            difficulty_note TEXT,
            target_version TEXT,
            next_step TEXT,
            needs_pm_help TEXT NOT NULL DEFAULT 'no' CHECK(needs_pm_help IN ('no','coordinate','decision','resource')),
            help_target TEXT,
            help_request TEXT,
            assignee_id TEXT,
            investment_ratio REAL,
            contributors TEXT NOT NULL DEFAULT '[]',
            tags TEXT NOT NULL DEFAULT '[]',
            ext_data TEXT NOT NULL DEFAULT '{}',
            created_at TEXT NOT NULL DEFAULT (datetime('now')),
            updated_at TEXT NOT NULL DEFAULT (datetime('now')),
            FOREIGN KEY (source_id) REFERENCES sources(id) ON DELETE SET NULL,
            FOREIGN KEY (assignee_id) REFERENCES persons(id) ON DELETE SET NULL
        );

        CREATE INDEX idx_tasks_source ON tasks(source_id);
        CREATE INDEX idx_tasks_assignee ON tasks(assignee_id);
        CREATE INDEX idx_tasks_status ON tasks(status);
        CREATE INDEX idx_tasks_category ON tasks(category);
        CREATE INDEX idx_tasks_delivery_date ON tasks(delivery_date);

        CREATE TABLE import_logs (
            id TEXT PRIMARY KEY,
            source_id TEXT NOT NULL,
            timestamp TEXT NOT NULL DEFAULT (datetime('now')),
            records_imported INTEGER NOT NULL DEFAULT 0,
            records_failed INTEGER NOT NULL DEFAULT 0,
            status TEXT NOT NULL DEFAULT 'success' CHECK(status IN ('success','partial','failed')),
            error_detail TEXT,
            FOREIGN KEY (source_id) REFERENCES sources(id) ON DELETE CASCADE
        );
    """)


@register_migration(2, "add_next_step_and_needs_pm_help")
def _m002(conn: sqlite3.Connection):
    existing_columns = {
        row["name"] for row in conn.execute("PRAGMA table_info(tasks)").fetchall()
    }

    if "next_step" not in existing_columns:
        conn.execute("ALTER TABLE tasks ADD COLUMN next_step TEXT")

    if "needs_pm_help" not in existing_columns:
        conn.execute("""
            ALTER TABLE tasks ADD COLUMN needs_pm_help TEXT NOT NULL DEFAULT 'no'
            CHECK(needs_pm_help IN ('no','coordinate','decision','resource'))
        """)


@register_migration(3, "add_target_version_help_fields_and_resource_team")
def _m003(conn: sqlite3.Connection):
    task_columns = {
        row["name"] for row in conn.execute("PRAGMA table_info(tasks)").fetchall()
    }
    person_columns = {
        row["name"] for row in conn.execute("PRAGMA table_info(persons)").fetchall()
    }

    if "target_version" not in task_columns:
        conn.execute("ALTER TABLE tasks ADD COLUMN target_version TEXT")

    if "help_target" not in task_columns:
        conn.execute("ALTER TABLE tasks ADD COLUMN help_target TEXT")

    if "help_request" not in task_columns:
        conn.execute("ALTER TABLE tasks ADD COLUMN help_request TEXT")

    if "resource_team" not in person_columns:
        conn.execute("ALTER TABLE persons ADD COLUMN resource_team TEXT")


@register_migration(4, "add_task_contributors")
def _m004(conn: sqlite3.Connection):
    task_columns = {
        row["name"] for row in conn.execute("PRAGMA table_info(tasks)").fetchall()
    }

    if "contributors" not in task_columns:
        conn.execute("ALTER TABLE tasks ADD COLUMN contributors TEXT NOT NULL DEFAULT '[]'")


@register_migration(5, "add_project_and_workload_actual")
def _m005(conn: sqlite3.Connection):
    task_columns = {
        row["name"] for row in conn.execute("PRAGMA table_info(tasks)").fetchall()
    }

    if "project" not in task_columns:
        conn.execute("ALTER TABLE tasks ADD COLUMN project TEXT")

    if "workload_actual" not in task_columns:
        conn.execute("ALTER TABLE tasks ADD COLUMN workload_actual REAL")

    conn.execute("CREATE INDEX IF NOT EXISTS idx_tasks_project ON tasks(project)")


@register_migration(6, "add_blocked_by")
def _m006(conn: sqlite3.Connection):
    task_columns = {
        row["name"] for row in conn.execute("PRAGMA table_info(tasks)").fetchall()
    }

    if "blocked_by" not in task_columns:
        conn.execute("ALTER TABLE tasks ADD COLUMN blocked_by TEXT")


@register_migration(7, "add_risk_status_and_audit_logs")
def _m007(conn: sqlite3.Connection):
    task_columns = {
        row["name"] for row in conn.execute("PRAGMA table_info(tasks)").fetchall()
    }

    if "risk_status" not in task_columns:
        conn.execute("""
            ALTER TABLE tasks ADD COLUMN risk_status TEXT NOT NULL DEFAULT 'open'
            CHECK(risk_status IN ('open','acknowledged','resolved'))
        """)

    if "risk_ack_note" not in task_columns:
        conn.execute("ALTER TABLE tasks ADD COLUMN risk_ack_note TEXT")

    conn.execute("""
        CREATE TABLE IF NOT EXISTS audit_logs (
            id TEXT PRIMARY KEY,
            entity_type TEXT NOT NULL,
            entity_id TEXT NOT NULL,
            action TEXT NOT NULL,
            changes TEXT NOT NULL DEFAULT '{}',
            operator TEXT NOT NULL DEFAULT 'system',
            created_at TEXT NOT NULL DEFAULT (datetime('now'))
        )
    """)
    conn.execute("CREATE INDEX IF NOT EXISTS idx_audit_logs_entity ON audit_logs(entity_type, entity_id)")
    conn.execute("CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON audit_logs(created_at)")
