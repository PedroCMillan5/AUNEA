"""Persistencia en PostgreSQL (esquema propio `capture`)."""
import os
from datetime import datetime, timezone

from sqlalchemy import (Column, DateTime, ForeignKey, Integer, MetaData, String, Table, create_engine,
                        text)
from sqlalchemy.dialects.postgresql import JSONB

SCHEMA = "capture"
metadata = MetaData(schema=SCHEMA)


def now():
    return datetime.now(timezone.utc)


engagements = Table(
    "engagements", metadata,
    Column("engagement_id", String, primary_key=True),
    Column("status", String, nullable=False),            # DRAFT | CONFIRMED
    Column("document", JSONB, nullable=False),            # expediente sin derived/baseline/confirmation
    Column("latest_snapshot_version", Integer),
    Column("invalidated_snapshot_version", Integer),      # confirmación que dejó de valer al editar
    Column("created_at", DateTime(timezone=True), nullable=False, default=now),
    Column("updated_at", DateTime(timezone=True), nullable=False, default=now, onupdate=now),
)

snapshots = Table(
    "snapshots", metadata,
    Column("engagement_id", String, ForeignKey(f"{SCHEMA}.engagements.engagement_id"), primary_key=True),
    Column("version", Integer, primary_key=True),
    Column("snapshot", JSONB, nullable=False),            # DiagnosticSnapshot completo y válido
    Column("confirmed_at", DateTime(timezone=True), nullable=False, default=now),
)


def make_engine(url: str | None = None):
    url = url or os.environ.get("DATABASE_URL", "postgresql+psycopg://aunea@localhost:5432/aunea")
    engine = create_engine(url, future=True)
    with engine.begin() as conn:
        conn.execute(text(f"CREATE SCHEMA IF NOT EXISTS {SCHEMA}"))
    metadata.create_all(engine)
    return engine
