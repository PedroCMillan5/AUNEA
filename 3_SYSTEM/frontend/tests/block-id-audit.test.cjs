// [AUNEA-UAT-BLOCK-INDEX-010] START — Repo-wide Block_ID / CODE_BLOCK_INDEX.md audit
// PURPOSE: Scan the full vigent runtime (frontend JS/CSS/HTML, frontend tests, backend Python, build/launcher configs, CI workflows) for [AUNEA-...] START/END markers and cross-check them against CODE_BLOCK_INDEX.md, catching unbalanced markers, cross-file duplicate IDs, unindexed code IDs and orphaned index rows.
// SOURCE: CODE_CONVENTIONS.md §5-7; PROJECT_RULES.md Rule 11.
// INPUTS: 3_SYSTEM/frontend/**/*.js + styles.css + index.html + tests/*.test.cjs; 3_SYSTEM/backend/aunea_backend/*.py + Dockerfile + pyproject.toml; .github/workflows/*.yml; CODE_BLOCK_INDEX.md.
// OUTPUTS: pass/fail assertions with file+line diagnostics.
// SIDE_EFFECTS: none (read-only).
// CHANGE_RISK: HIGH.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const frontendDir = path.resolve(__dirname, '..');
const repoRoot = path.resolve(frontendDir, '..', '..');
const backendPkgDir = path.join(repoRoot, '3_SYSTEM', 'backend', 'aunea_backend');
const backendDir = path.join(repoRoot, '3_SYSTEM', 'backend');
const indexPath = path.join(repoRoot, 'CODE_BLOCK_INDEX.md');

// Match actual comment declarations, not quoted marker strings in test fixtures.
const MARKER_RE = /^\s*(?:\/\/|\/\*+|#|<!--)\s*\[(AUNEA-[A-Z0-9-]+)\]\s*(START|END)\b/gm;

// The runtime is organised in layers (core/services/domain/ui/pages/uat), so this walks the
// frontend tree instead of a flat directory. Block_IDs survive the move; their file column does not.
function listFrontendJs(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === 'tests' || entry.name === 'data') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...listFrontendJs(full));
    else if (entry.name.endsWith('.js')) out.push(full);
  }
  return out;
}

function listScanFiles() {
  const files = listFrontendJs(frontendDir);
  files.push(path.join(frontendDir, 'scripts/qa-session90-b02-b03.cjs'));
  for (const f of fs.readdirSync(frontendDir)) if (f.endsWith('.css')) files.push(path.join(frontendDir, f)); // hojas partidas
  files.push(path.join(frontendDir, 'index.html'));
  const testsDir = path.join(frontendDir, 'tests');
  for (const f of fs.readdirSync(testsDir)) {
    if (f.endsWith('.test.cjs') || ['runtime-navigation.cjs','runtime-project.cjs','internal-work-fixture.cjs', 'design-fixture.cjs', 'completion-fixture.cjs', 'assistant-fixture.cjs','runtime-fixture.cjs','gate-fixture.cjs','contract-source.cjs','uat-browser-smoke.cjs','tobe-flujo-navegador.cjs','ui-l4-l5-browser.cjs','pg11-browser-journey.cjs','pg11-dom-journey.cjs','pg12-browser-acceptance.cjs','three-cases-end-to-end.cjs'].includes(f))
      files.push(path.join(testsDir, f));
  }
  for (const f of fs.readdirSync(backendPkgDir)) {
    if (f.endsWith('.py')) files.push(path.join(backendPkgDir, f));
  }
  // Python backend tests also own stable UAT Block_IDs and must be indexed.
  const backendTestsDir = path.join(backendDir, 'tests');
  for (const f of fs.readdirSync(backendTestsDir)) {
    if (f.endsWith('.py')) files.push(path.join(backendTestsDir, f));
  }
  // PowerShell operator QA scripts also own governed Block_ID responsibilities.
  const operatorScripts = path.join(backendDir, 'scripts');
  if (fs.existsSync(operatorScripts)) {
    for (const f of fs.readdirSync(operatorScripts)) {
      if (f.endsWith('.ps1')) files.push(path.join(operatorScripts, f));
    }
  }
  files.push(path.join(backendDir, 'Dockerfile'));
  files.push(path.join(backendDir, 'pyproject.toml'));
  const workflowsDir = path.join(repoRoot, '.github', 'workflows');
  if (fs.existsSync(workflowsDir)) {
    for (const f of fs.readdirSync(workflowsDir)) {
      if (f.endsWith('.yml') || f.endsWith('.yaml')) files.push(path.join(workflowsDir, f));
    }
  }
  // F1/F2 technical audits also contain governed Block_ID responsibilities.
  const auditToolsDir = path.join(repoRoot, 'tools');
  if (fs.existsSync(auditToolsDir)) {
    for (const name of fs.readdirSync(auditToolsDir)) {
      if (name.endsWith('.cjs') || name.endsWith('.py')) files.push(path.join(auditToolsDir, name));
    }
  }
  return files.filter(f => fs.existsSync(f));
}

// Returns { balanced: [{id,file}], errors: [message,...] }
function scanFile(filePath) {
  const rel = path.relative(repoRoot, filePath);
  const text = fs.readFileSync(filePath, 'utf8');
  const lines = text.split('\n');
  const stack = [];
  const balanced = [];
  const errors = [];
  let m;
  MARKER_RE.lastIndex = 0;
  while ((m = MARKER_RE.exec(text))) {
    const id = m[1];
    const kind = m[2];
    const lineNo = text.slice(0, m.index).split('\n').length;
    if (kind === 'START') {
      stack.push({ id, lineNo });
    } else {
      const top = stack.pop();
      if (!top) {
        errors.push(`${rel}:${lineNo} — END without matching START for ${id}`);
      } else if (top.id !== id) {
        errors.push(`${rel}:${lineNo} — END ${id} does not match innermost open START ${top.id} (opened at line ${top.lineNo})`);
      } else {
        balanced.push({ id, file: rel });
      }
    }
  }
  for (const leftover of stack) {
    errors.push(`${rel}:${leftover.lineNo} — START ${leftover.id} has no matching END`);
  }
  return { balanced, errors };
}

function parseIndex() {
  const text = fs.readFileSync(indexPath, 'utf8');
  const activeRows = new Map(); // id -> file
  const retiredIds = new Set();
  const lines = text.split('\n');
  let inRetiredSection = false;
  for (const line of lines) {
    if (/^##\s*Retired Block_IDs/i.test(line)) { inRetiredSection = true; continue; }
    if (/^##\s/.test(line) && inRetiredSection) { inRetiredSection = false; }
    if (!line.trim().startsWith('|')) continue;
    const cells = line.split('|').map(c => c.trim()).filter((c, i, arr) => !(i === 0 && c === '') && !(i === arr.length - 1 && c === ''));
    if (cells.length < 2) continue;
    if (/^Block_ID$/i.test(cells[0]) || /^---/.test(cells[0])) continue;
    if (inRetiredSection) {
      cells[0].split('/').map(s => s.trim()).forEach(id => { if (/^AUNEA-/.test(id)) retiredIds.add(id); });
      continue;
    }
    if (cells.some(cell => /^ARCHIVED$/i.test(cell))) continue;
    const ids = cells[0].split('/').map(s => s.trim());
    const file = cells[1] || '';
    for (const id of ids) {
      if (/^AUNEA-/.test(id)) activeRows.set(id, file);
    }
  }
  return { activeRows, retiredIds };
}

test('block-id-audit: every marker in the vigent runtime is balanced', () => {
  const allErrors = [];
  for (const f of listScanFiles()) {
    const { errors } = scanFile(f);
    allErrors.push(...errors);
  }
  assert.deepEqual(allErrors, [], `Unbalanced Block_ID markers found:\n${allErrors.join('\n')}`);
});

test('block-id-audit: no Block_ID has its START in more than one file', () => {
  const firstFileById = new Map();
  const dupErrors = [];
  for (const f of listScanFiles()) {
    const { balanced } = scanFile(f);
    for (const { id, file } of balanced) {
      if (!firstFileById.has(id)) firstFileById.set(id, file);
      else if (firstFileById.get(id) !== file) dupErrors.push(`${id} has START markers in both ${firstFileById.get(id)} and ${file}`);
    }
  }
  assert.deepEqual(dupErrors, [], `Cross-file duplicate Block_IDs:\n${dupErrors.join('\n')}`);
});

test('block-id-audit: every live code Block_ID is present in CODE_BLOCK_INDEX.md', () => {
  const { activeRows, retiredIds } = parseIndex();
  const codeIds = new Set();
  for (const f of listScanFiles()) {
    const { balanced } = scanFile(f);
    for (const { id } of balanced) codeIds.add(id);
  }
  const missing = [...codeIds].filter(id => !activeRows.has(id) && !retiredIds.has(id));
  assert.deepEqual(missing, [], `Block_IDs present in code but not indexed in CODE_BLOCK_INDEX.md:\n${missing.join('\n')}`);
});

test('block-id-audit: every active CODE_BLOCK_INDEX.md row has a matching code marker', () => {
  const { activeRows } = parseIndex();
  const codeFilesById = new Map();
  for (const f of listScanFiles()) {
    const { balanced } = scanFile(f);
    for (const { id, file } of balanced) {
      if (!codeFilesById.has(id)) codeFilesById.set(id, new Set());
      codeFilesById.get(id).add(file);
    }
  }
  const orphaned = [];
  const driftedFile = [];
  for (const [id, indexedFile] of activeRows) {
    const foundFiles = codeFilesById.get(id);
    if (!foundFiles || foundFiles.size === 0) { orphaned.push(id); continue; }
    if (indexedFile && ![...foundFiles].some(f => indexedFile.includes(f) || f.includes(indexedFile))) {
      driftedFile.push(`${id}: index says "${indexedFile}", code found in [${[...foundFiles].join(', ')}]`);
    }
  }
  assert.deepEqual(orphaned, [], `CODE_BLOCK_INDEX.md rows with no matching code marker (retire them explicitly if intentional):\n${orphaned.join('\n')}`);
  assert.deepEqual(driftedFile, [], `CODE_BLOCK_INDEX.md "Archivo" column drift:\n${driftedFile.join('\n')}`);
});
// [AUNEA-UAT-BLOCK-INDEX-010] END
