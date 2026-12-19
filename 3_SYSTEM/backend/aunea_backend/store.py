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
from .study_versions import SCHEMA as STUDY_SCHEMA, SQLiteStudyVersions, require_writer
from .utils import stable_hash
from . import capture_repository as bindings
from .models import EngagementInput, DiagnosticOutput, ScenarioResult

class SQLiteStore:
    """Replaceable persistence adapter for AUNEA Internal runtime snapshots."""
    def __init__(self, path: str | Path = "aunea_runtime.db"):
        self.path=str(path)
        self._init()
        self.versions = SQLiteStudyVersions(self._connect)

    def _connect(self):
        con=sqlite3.connect(self.path)
        con.row_factory=sqlite3.Row
        return con

    def _init(self):
        with self._connect() as con:
            con.executescript(STUDY_SCHEMA + bindings.SCHEMA + '''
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
            CREATE TABLE IF NOT EXISTS review_bindings (
              engagement_id TEXT NOT NULL, review_id TEXT NOT NULL, binding TEXT NOT NULL,
              PRIMARY KEY (engagement_id,review_id)
            );
            CREATE TABLE IF NOT EXISTS implementation_decisions (
              engagement_id TEXT PRIMARY KEY, project_id TEXT NOT NULL UNIQUE,
              review_id TEXT NOT NULL, decision_hash TEXT NOT NULL,
              decided_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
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

    # FN-940005
    def register_capture(self, binding):
        with self._connect() as con:
            return bindings.bind_capture(con, binding)

    # FN-940006
    def check_capture(self, source, **options):
        with self._connect() as con:
            return bindings.check_input(con, source, **options)

    # FN-940010
    def check_design_source(self, request):
        with self._connect() as con:
            con.execute('BEGIN')
            bindings.require_design_source(con, request)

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
            bindings.check_input(con, value)
            self._write_input(con, value)

    def get_engagement(self, engagement_id: str) -> EngagementInput | None:
        with self._connect() as con:
            row=con.execute('SELECT payload_json FROM engagements WHERE engagement_id=?',(engagement_id,)).fetchone()
        return EngagementInput.model_validate_json(row['payload_json']) if row else None

    def save_output(self, out: DiagnosticOutput, source: EngagementInput | None = None, *, revision=None):
        payload=json.dumps(out.model_dump(mode="json"),ensure_ascii=False,sort_keys=True)
        with self._connect() as con:
            con.execute("BEGIN IMMEDIATE")
            require_writer(con, out.engagement_id)
            current = bindings.require_current_capture(con, out.engagement_id, out.input_snapshot_hash)
            if revision != current:
                raise ValueError(bindings.CONFLICT)
            if current is not None:
                con.execute('INSERT OR IGNORE INTO capture_results VALUES(?)', (current,))
            if source is not None and (source.engagement_id != out.engagement_id
                                       or stable_hash(source.model_dump()) != out.input_snapshot_hash):
                raise ValueError("El origen del diagnóstico no coincide con su resultado.")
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
            bindings.require_current_capture(con, base.engagement_id, base.input_snapshot_hash, ready=True)
            key = (base.engagement_id, base.input_snapshot_hash, base.rule_bundle_version, scenario.scenario_id)
            con.execute("INSERT OR IGNORE INTO scenario_outputs VALUES (?,?,?,?,?)",
                        (*key, scenario.model_dump_json()))
            row = con.execute("SELECT payload_json FROM scenario_outputs WHERE engagement_id=? "
                              "AND input_hash=? AND rule_bundle_version=? AND scenario_id=?", key).fetchone()
            saved = ScenarioResult.model_validate_json(row[0])
            if saved != scenario.model_copy(update={"scenario_name":saved.scenario_name}):
                raise ValueError("Ha cambiado la base de la comparación. Revisa el diagnóstico.")
            return saved

    def matches_scenario(self, base: DiagnosticOutput, scenario: ScenarioResult) -> bool:
        with self._connect() as con:
            return self._matches_scenario(con, base, scenario)

    def _matches_scenario(self, con, base, scenario):
        if scenario == base.optimal_scenario:
            return True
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
            con.execute('BEGIN')
            current = bindings.active_binding(con, engagement_id)
            row=con.execute('''SELECT input_hash,output_json FROM diagnostic_outputs
              WHERE engagement_id=? ORDER BY created_at DESC, rowid DESC LIMIT 1''',(engagement_id,)).fetchone()
        if row and current and (not current['ready'] or current['reviewed_hash'] != row['input_hash']):
            return None
        return DiagnosticOutput.model_validate_json(row['output_json']) if row else None

    # [AUNEA-BE-REVIEW-604] START — Immutable review register
    # PURPOSE: serialize approvals, reject stale revisions and allow identical retries.
    # SOURCE: DEC-041/053/055. INPUTS: technical references and SHA-256 digest.
    # OUTPUTS: active review version. SIDE_EFFECTS: append to SQLite on approval only.
    # CHANGE_RISK: HIGH.
    def _active_review(self, con, diagnostic, review_id, binding, scenario):
        """Check again under the transaction that will accept the operation."""
        key = diagnostic.engagement_id
        bindings.require_current_capture(con, key, diagnostic.input_snapshot_hash, ready=True)
        latest = con.execute("""SELECT output_json FROM diagnostic_outputs
            WHERE engagement_id=? ORDER BY created_at DESC, rowid DESC LIMIT 1""", (key,)).fetchone()
        source = con.execute("SELECT payload_json FROM engagements WHERE engagement_id=?", (key,)).fetchone()
        if (not latest or DiagnosticOutput.model_validate_json(latest[0]) != diagnostic or not source
                or stable_hash(EngagementInput.model_validate_json(source[0]).model_dump()) != diagnostic.input_snapshot_hash):
            raise ValueError("El diagnóstico cambió durante la revisión.")
        if scenario is not None and not self._matches_scenario(con, diagnostic, scenario):
            raise ValueError("El escenario cambió durante la revisión.")
        if binding:
            known = con.execute("""SELECT binding FROM review_bindings
                WHERE engagement_id=? AND review_id=?""", (key, review_id)).fetchone()
            if known and known[0] != binding:
                raise ValueError("Las referencias del estudio cambiaron desde la aprobación.")
        return con.execute("""SELECT review_id,version,fingerprint FROM output_approvals
            WHERE engagement_id=? ORDER BY version DESC LIMIT 1""", (key,)).fetchone()

    def check_approval(self, diagnostic, review_id, version, fingerprint, *, register=False,
                       binding=None, scenario=None):
        with self._connect() as con:
            con.execute("BEGIN IMMEDIATE" if register else "BEGIN")
            key = diagnostic.engagement_id
            if register:
                require_writer(con, key)
            previous = self._active_review(con, diagnostic, review_id, binding, scenario)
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
            if binding:
                con.execute("INSERT INTO review_bindings(engagement_id,review_id,binding) VALUES (?,?,?)",
                            (key, review_id, binding))
            return version
    # [AUNEA-BE-REVIEW-604] END

    # [AUNEA-BE-DECISION-614] START — Atomic, idempotent project reference
    # SOURCE: DEC-041/054/055. INPUTS: verified source references. OUTPUT: stable project ID.
    # SIDE_EFFECTS: append a single technical receipt, no CRM records or project content. CHANGE_RISK: HIGH.
    def register_implementation(self, diagnostic, review_id, approval, binding, decision_hash, scenario):
        key = diagnostic.engagement_id
        with self._connect() as con:
            con.execute("BEGIN IMMEDIATE")
            require_writer(con, key)
            current = self._active_review(con, diagnostic, review_id, binding, scenario)
            if not current or current["review_id"] != review_id or current["fingerprint"] != approval:
                raise ValueError("La revisión aprobada cambió antes de registrar la decisión.")
            row = con.execute("SELECT * FROM implementation_decisions WHERE engagement_id=?", (key,)).fetchone()
            if row and row["decision_hash"] != decision_hash:
                raise ValueError("Ya existe un proyecto para otra decisión de este estudio. Recupera la versión vigente.")
            if not row:
                con.execute("""INSERT INTO implementation_decisions
                    (engagement_id,project_id,review_id,decision_hash) VALUES (?,?,?,?)""",
                    (key, "PRJ-" + secrets.token_hex(16), review_id, decision_hash))
                row = con.execute("SELECT * FROM implementation_decisions WHERE engagement_id=?", (key,)).fetchone()
            return {"engagement_id": key, "project_id": row["project_id"],
                    "review_id": row["review_id"], "decided_at": row["decided_at"]}
    # [AUNEA-BE-DECISION-614] END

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
