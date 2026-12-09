import os
from pathlib import Path
from sqlalchemy import create_engine, inspect, text
from sqlalchemy.orm import declarative_base, sessionmaker

BASE_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = BASE_DIR / "data"
DATA_DIR.mkdir(parents=True, exist_ok=True)
UPLOAD_DIR = BASE_DIR / "uploads"
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)


def _resolve_database_url() -> str:
    raw = os.environ.get("DATABASE_URL", "").strip()
    if not raw:
        return f"sqlite:///{DATA_DIR / 'loyalty.db'}"
    if raw.startswith("postgres://"):
        return "postgresql+psycopg://" + raw[len("postgres://"):]
    if raw.startswith("postgresql://"):
        return "postgresql+psycopg://" + raw[len("postgresql://"):]
    return raw


SQLALCHEMY_DATABASE_URL = _resolve_database_url()
IS_SQLITE = SQLALCHEMY_DATABASE_URL.startswith("sqlite")

engine_kwargs = {"pool_pre_ping": True}
if IS_SQLITE:
    engine_kwargs["connect_args"] = {"check_same_thread": False}

engine = create_engine(SQLALCHEMY_DATABASE_URL, **engine_kwargs)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


def run_safe_migrations() -> None:
    """Safely add new columns to existing SQLite/PostgreSQL tables without data loss."""
    inspector = inspect(engine)
    tables = set(inspector.get_table_names())

    with engine.begin() as conn:
        if "merchants" in tables:
            cols = {c["name"]: c for c in inspector.get_columns("merchants")}
            if "is_super_admin" not in cols:
                conn.execute(text("ALTER TABLE merchants ADD COLUMN is_super_admin BOOLEAN NOT NULL DEFAULT FALSE"))
            if "plan_name" not in cols:
                conn.execute(text("ALTER TABLE merchants ADD COLUMN plan_name VARCHAR(40) NOT NULL DEFAULT 'trial'"))
            if "subscription_status" not in cols:
                conn.execute(text("ALTER TABLE merchants ADD COLUMN subscription_status VARCHAR(20) NOT NULL DEFAULT 'active'"))
            if "trial_ends_at" not in cols:
                col_type = "TIMESTAMP" if IS_SQLITE else "TIMESTAMPTZ"
                conn.execute(text(f"ALTER TABLE merchants ADD COLUMN trial_ends_at {col_type}"))
            if "notes" not in cols:
                conn.execute(text("ALTER TABLE merchants ADD COLUMN notes VARCHAR(255)"))

        if "customers" in tables:
            cols = {c["name"]: c for c in inspector.get_columns("customers")}
            if "phone" not in cols:
                conn.execute(text("ALTER TABLE customers ADD COLUMN phone VARCHAR(30)"))
            if not IS_SQLITE and cols.get("email", {}).get("nullable") is False:
                conn.execute(text("ALTER TABLE customers ALTER COLUMN email DROP NOT NULL"))


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
