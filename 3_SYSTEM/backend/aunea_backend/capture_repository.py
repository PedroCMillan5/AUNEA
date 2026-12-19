# [AUNEA-BE-CAPTURE-REPOSITORY-752] START — SQLite adapter for the PG09/PG10 binding
# PURPOSE: Check the writer, version and review before calculation and inside the output transaction.
# SOURCE: DEC-041/055, study_versions. INPUTS: closed study and previous revision.
# OUTPUTS: current binding or conflict. SIDE_EFFECTS: append technical fingerprints only. CHANGE_RISK: CRITICAL.
from .capture_binding import CONFLICT, CaptureBinding, capture_digests
from .study_versions import require_writer
from .utils import stable_hash

SCHEMA = """
CREATE TABLE IF NOT EXISTS capture_bindings (
    seq INTEGER PRIMARY KEY,
    study TEXT NOT NULL, version INTEGER NOT NULL,
    capture_hash TEXT NOT NULL, reviewed_hash TEXT
);
CREATE INDEX IF NOT EXISTS capture_binding_current ON capture_bindings(study, seq DESC);
CREATE TABLE IF NOT EXISTS capture_results (
    seq INTEGER PRIMARY KEY REFERENCES capture_bindings(seq)
);
"""


# FN-940002
def active_binding(con, study):
    return con.execute('SELECT *, EXISTS(SELECT 1 FROM capture_results r WHERE r.seq=b.seq) AS ready '
                       'FROM capture_bindings b WHERE study=? ORDER BY seq DESC LIMIT 1', (study,)).fetchone()


# FN-940003
def bind_capture(con, binding):
    frozen, reviewed = capture_digests(binding)
    study = binding.source.engagement_id
    con.execute('BEGIN IMMEDIATE')
    require_writer(con, study)
    current = active_binding(con, study)
    if current:
        if binding.version < current['version']:
            raise ValueError(CONFLICT)
        if binding.version == current['version']:
            if frozen != current['capture_hash']:
                raise ValueError(CONFLICT)
            # A read-only AS-IS request never revokes an existing review.
            if reviewed is None or reviewed == current['reviewed_hash']:
                return current['seq'], current['reviewed_hash']
        if binding.previous != current['seq']:
            raise ValueError(CONFLICT)
    cursor = con.execute('INSERT INTO capture_bindings(study,version,capture_hash,reviewed_hash) VALUES(?,?,?,?)',
                         (study, binding.version, frozen, reviewed))
    return cursor.lastrowid, reviewed


# FN-940004
def require_current_capture(con, study, digest, *, ready=False):
    current = active_binding(con, study)
    if current and (current['reviewed_hash'] != digest or (ready and not current['ready'])):
        raise ValueError(CONFLICT)
    return current['seq'] if current else None


# FN-940008
def check_input(con, source, *, analysis=False, official=False):
    study = source.engagement_id
    if official:
        require_writer(con, study)
    current = active_binding(con, study)
    if not current:
        # Keep the standalone API for inputs without a browser capture.
        if official and '_engine_gate_trace' in source.questionnaire_answers:
            raise ValueError(CONFLICT)
        return None
    if analysis and not current['reviewed_hash']:
        frozen, _ = capture_digests(CaptureBinding(source=source, version=current['version']))
        if frozen != current['capture_hash']:
            raise ValueError(CONFLICT)
    elif current['reviewed_hash'] != stable_hash(source.model_dump()):
        raise ValueError(CONFLICT)
    return current['seq']


# FN-940009
def require_design_source(con, request):
    study = request.engagement.engagement_id
    current = active_binding(con, study)
    if not current:
        if '_engine_gate_trace' in request.engagement.questionnaire_answers:
            raise ValueError(CONFLICT)
        return
    diagnostic = request.diagnostic
    require_current_capture(con, study, diagnostic.input_snapshot_hash, ready=True)
    if current['version'] != request.snapshot_version:
        raise ValueError(CONFLICT)
    row = con.execute('SELECT output_json FROM diagnostic_outputs WHERE engagement_id=? '
                      'AND input_hash=? AND rule_bundle_version=?',
                      (study, diagnostic.input_snapshot_hash, diagnostic.rule_bundle_version)).fetchone()
    if not row or type(diagnostic).model_validate_json(row[0]) != diagnostic:
        raise ValueError('El diagnóstico de PG11 difiere del resultado oficial de PG10.')
# [AUNEA-BE-CAPTURE-REPOSITORY-752] END
