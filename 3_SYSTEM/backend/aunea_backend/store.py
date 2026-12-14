# [AUNEA-BE-STORE-010] START — SQLite persistence adapter
# PURPOSE: Persist engagements, diagnostic outputs and engine runs so recovery/audit survives process restarts. Replaceable adapter behind the same interface used by Orchestrator.
# SOURCE: REQ-ENG-001; DEC-034.
# INPUTS: EngagementInput, DiagnosticOutput, engine run metadata.
# OUTPUTS: stored/retrieved EngagementInput/DiagnosticOutput; list of engine_runs rows.
# SIDE_EFFECTS: SQLite file writes (engagements, diagnostic_outputs, engine_runs tables).
# CHANGE_RISK: HIGH.
from __future__ import annotations
import json, sqlite3
import secrets
from pathlib import Path
from typing import Any
from .study_versions import SCHEMA as STUDY_SCHEMA, require_writer
from .models import EngagementInput, DiagnosticOutput, ScenarioResult

class SQLiteStore:
    """Replaceable persistence adapter for AUNEA Internal runtime snapshots."""
    def __init__(self, path: str | Path = "aunea_runtime.db"):
        self.path=str(path)
        self._init()

    def _connect(self):
        con=sqlite3.connect(self.path)
        con.row_factory=sqlite3.Row
        return con

    def _init(self):
        with self._connect() as con:
            con.executescript(STUDY_SCHEMA + '''
            CREATE TABLE IF NOT EXISTS engagements (
              engagement_id TEXT PRIMARY KEY,
              payload_json TEXT NOT NULL,
              updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
            );
            CREATE TABLE IF NOT EXISTS diagnostic_outputs (
              engagement_id TEXT NOT NULL,
              input_hash TEXT NOT NULL,
              rule_bundle_version TEXT NOT NULL,
              output_json TEXT NOT NULL,
              created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
              PRIMARY KEY (engagement_id, input_hash, rule_bundle_version)
            );
            CREATE TABLE IF NOT EXISTS diagnostic_revisions (
              engagement_id TEXT NOT NULL, input_hash TEXT NOT NULL,
              rule_bundle_version TEXT NOT NULL, economic_version INTEGER NOT NULL,
              source_json TEXT NOT NULL, output_json TEXT NOT NULL,
              created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
              PRIMARY KEY (engagement_id,input_hash,rule_bundle_version,economic_version)
            );
            CREATE TABLE IF NOT EXISTS scenario_outputs (
              engagement_id TEXT NOT NULL, input_hash TEXT NOT NULL,
              rule_bundle_version TEXT NOT NULL, scenario_id TEXT NOT NULL,
              payload_json TEXT NOT NULL,
              PRIMARY KEY (engagement_id,input_hash,rule_bundle_version,scenario_id)
            );
            CREATE TABLE IF NOT EXISTS output_approvals (
              engagement_id TEXT NOT NULL, review_id TEXT NOT NULL, version INTEGER NOT NULL,
              fingerprint TEXT NOT NULL, approved_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
              PRIMARY KEY (engagement_id,review_id), UNIQUE(engagement_id,version)
            );
            CREATE TABLE IF NOT EXISTS recovery_copies (
              locator TEXT PRIMARY KEY,
              ciphertext BLOB NOT NULL,
              created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
            );
            CREATE TABLE IF NOT EXISTS engine_runs (
              id INTEGER PRIMARY KEY AUTOINCREMENT,
              engagement_id TEXT,
              engine TEXT NOT NULL,
              input_hash TEXT NOT NULL,
              output_hash TEXT NOT NULL,
              status TEXT NOT NULL,
              created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
            );
            ''')

    def _write_input(self, con, value: EngagementInput):
        payload = value.model_dump_json()
        con.execute("""INSERT INTO engagements(engagement_id,payload_json,updated_at)
            VALUES(?,?,CURRENT_TIMESTAMP)
            ON CONFLICT(engagement_id) DO UPDATE SET
            payload_json=excluded.payload_json,updated_at=CURRENT_TIMESTAMP""",
            (value.engagement_id, payload))

    def save_engagement(self, value: EngagementInput):
        with self._connect() as con:
            con.execute("BEGIN IMMEDIATE")
            require_writer(con, value.engagement_id)
            self._write_input(con, value)

    def get_engagement(self, engagement_id: str) -> EngagementInput | None:
        with self._connect() as con:
            row=con.execute('SELECT payload_json FROM engagements WHERE engagement_id=?',(engagement_id,)).fetchone()
        return EngagementInput.model_validate_json(row['payload_json']) if row else None

    def save_output(self, out: DiagnosticOutput, source: EngagementInput | None = None):
        payload=json.dumps(out.model_dump(mode="json"),ensure_ascii=False,sort_keys=True)
        with self._connect() as con:
            con.execute("BEGIN IMMEDIATE")
            require_writer(con, out.engagement_id)
            if source is not None:
                con.execute("""INSERT OR IGNORE INTO diagnostic_revisions
                    (engagement_id,input_hash,rule_bundle_version,economic_version,source_json,output_json)
                    VALUES(?,?,?,?,?,?)""",
                    (out.engagement_id, out.input_snapshot_hash, out.rule_bundle_version,
                     out.economic_result.contract_version or 1, source.model_dump_json(), payload))
                self._write_input(con, source)
            con.execute('''INSERT OR REPLACE INTO diagnostic_outputs(engagement_id,input_hash,rule_bundle_version,output_json)
              VALUES(?,?,?,?)''',(out.engagement_id,out.input_snapshot_hash,out.rule_bundle_version,payload))

    def save_scenario(self, base: DiagnosticOutput, scenario: ScenarioResult):
        with self._connect() as con:
            con.execute("BEGIN IMMEDIATE")
            require_writer(con, base.engagement_id)
            con.execute("INSERT OR REPLACE INTO scenario_outputs VALUES (?,?,?,?,?)",
                        (base.engagement_id, base.input_snapshot_hash, base.rule_bundle_version,
                         scenario.scenario_id, scenario.model_dump_json()))

    def matches_scenario(self, base: DiagnosticOutput, scenario: ScenarioResult) -> bool:
        if scenario == base.optimal_scenario:
            return True
        with self._connect() as con:
            row = con.execute("""SELECT payload_json FROM scenario_outputs
                WHERE engagement_id=? AND input_hash=? AND rule_bundle_version=? AND scenario_id=?""",
                (base.engagement_id, base.input_snapshot_hash, base.rule_bundle_version,
                 scenario.scenario_id)).fetchone()
        return bool(row and ScenarioResult.model_validate_json(row[0]) == scenario)

    def latest_output(self, engagement_id: str) -> DiagnosticOutput | None:
        # CURRENT_TIMESTAMP has second-level precision in SQLite. Multiple diagnoses can be persisted
        # in the same second, so created_at alone is not a deterministic recency key. rowid reflects
        # the actual insertion/replacement order for this table and breaks those ties without changing
        # the persisted business contract or introducing a schema migration.
        with self._connect() as con:
            row=con.execute('''SELECT output_json FROM diagnostic_outputs
              WHERE engagement_id=? ORDER BY created_at DESC, rowid DESC LIMIT 1''',(engagement_id,)).fetchone()
        return DiagnosticOutput.model_validate_json(row['output_json']) if row else None

    # [AUNEA-BE-REVIEW-604] START — Immutable review register
    # PURPOSE: serialize approvals, reject stale revisions and allow identical retries.
    # SOURCE: DEC-041/053/055. INPUTS: technical references and SHA-256 digest.
    # OUTPUTS: active review version. SIDE_EFFECTS: append to SQLite on approval only.
    # CHANGE_RISK: HIGH.
    def check_approval(self, diagnostic, review_id, version, fingerprint, *, register=False):
        with self._connect() as con:
            con.execute("BEGIN IMMEDIATE" if register else "BEGIN")
            key = diagnostic.engagement_id
            if register:
                require_writer(con, key)
            latest = con.execute("""SELECT output_json FROM diagnostic_outputs
                WHERE engagement_id=? ORDER BY created_at DESC, rowid DESC LIMIT 1""", (key,)).fetchone()
            if not latest or DiagnosticOutput.model_validate_json(latest[0]) != diagnostic:
                raise ValueError("El diagnóstico cambió durante la revisión.")
            previous = con.execute("""SELECT review_id,version,fingerprint FROM output_approvals
                WHERE engagement_id=? ORDER BY version DESC LIMIT 1""", (key,)).fetchone()
            if previous and tuple(previous) == (review_id, version, fingerprint):
                return version
            if not register:
                raise ValueError("La revisión o el permiso de precio no coincide con la última aprobación.")
            if previous and version <= previous["version"]:
                raise ValueError("Existe otra aprobación de esta versión o una posterior. Recupera el estudio vigente.")
            try:
                con.execute("""INSERT INTO output_approvals(engagement_id,review_id,version,fingerprint)
                    VALUES(?,?,?,?)""", (key,review_id,version,fingerprint))
            except sqlite3.IntegrityError as exc:
                raise ValueError("La revisión ya está cerrada. Crea una nueva versión.") from exc
            return version
    # [AUNEA-BE-REVIEW-604] END

    def add_run(self, engagement_id: str | None, engine: str, input_hash: str, output_hash: str, status: str="COMPLETED"):
        with self._connect() as con:
            con.execute('INSERT INTO engine_runs(engagement_id,engine,input_hash,output_hash,status) VALUES(?,?,?,?,?)',(engagement_id,engine,input_hash,output_hash,status))

    def list_runs(self, engagement_id: str | None=None) -> list[dict[str,Any]]:
        with self._connect() as con:
            if engagement_id:
                rows=con.execute('SELECT * FROM engine_runs WHERE engagement_id=? ORDER BY id',(engagement_id,)).fetchall()
            else:
                rows=con.execute('SELECT * FROM engine_runs ORDER BY id').fetchall()
        return [dict(r) for r in rows]
    # [AUNEA-BE-RECOVERY-601] START — Immutable technical checkpoints
    # PURPOSE: store browser-encrypted recovery data separately from live operations.
    # SOURCE: DEC-041/055, Phase 1. INPUTS: authenticated ciphertext only.
    # OUTPUTS: unguessable locator or encrypted bytes. SIDE_EFFECTS: append to SQLite.
    # CHANGE_RISK: HIGH.
    def save_recovery_copy(self, ciphertext: bytes) -> str:
        locator = secrets.token_hex(32)
        with self._connect() as con:
            con.execute("INSERT INTO recovery_copies(locator,ciphertext) VALUES(?,?)",
                        (locator, ciphertext))
        return locator

    def recovery_copy(self, locator: str) -> bytes | None:
        with self._connect() as con:
            row = con.execute("SELECT ciphertext FROM recovery_copies WHERE locator=?", (locator,)).fetchone()
            return row[0] if row else None
    # [AUNEA-BE-RECOVERY-601] END
# [AUNEA-BE-STORE-010] END
