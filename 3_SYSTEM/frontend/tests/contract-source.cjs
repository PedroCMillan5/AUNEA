// [AUNEA-UAT-CONTRACT-SOURCE-776] START — Cargar los módulos de cada contrato para pruebas VM.
'use strict';
// A source oracle for isolated VM tests. Runtime and browser tests load the manifest directly.
const fs=require('node:fs'),path=require('node:path');
const groups={
  "pages/tobe.js": [
    "pages/tobe-save.js",
    "pages/tobe-pending.js",
    "pages/tobe-controls.js",
    "pages/tobe-guidance.js",
    "pages/tobe-selection.js",
    "pages/tobe-ai-apply.js",
    "pages/tobe-checkpoint.js",
    "pages/tobe-decisions.js",
    "pages/tobe-coherence.js",
    "pages/tobe-canvas.js",
    "pages/tobe-integration.js",
    "pages/tobe-time-review.js",
    "pages/tobe-decision-source.js",
    "pages/tobe-inspector.js",
    "pages/tobe-reconcile.js",
    "pages/tobe-context.js",
    "pages/tobe-navigation.js",
    "pages/tobe-assistant.js",
    "pages/tobe.js"
  ],
  "domain/process-lifecycle.js": [
    "domain/process-supersede.js",
    "domain/process-integrity.js",
    "domain/process-consistency.js",
    "domain/process-lifecycle.js",
    "domain/process-editor-lease.js"
  ],
  "services/engine-adapter.js": [
    "services/engine-gate-contract.js",
    "services/engine-gate-review.js",
    "services/engine-input.js",
    "services/engine-adapter.js"
  ]
};
module.exports=function contractSource(file){
  const files=groups[file]||[file];
  return files.map(p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8')).join('\n');
};
// [AUNEA-UAT-CONTRACT-SOURCE-776] END
