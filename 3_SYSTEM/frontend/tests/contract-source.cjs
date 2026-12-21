// [AUNEA-UAT-CONTRACT-SOURCE-776] START — Cargar los módulos de cada contrato para pruebas VM.
'use strict';
// A source oracle for isolated VM tests. Runtime and browser tests load the manifest directly.
const fs=require('node:fs'),path=require('node:path');
const groups={
  "styles.css": [
    "styles.css",
    "styles-shared-components.css"
  ],
  "ui-system.css": [
    "ui-system.css",
    "ui-system-proc-style.css",
    "ui-system-page-companies.css",
    "ui-system-asis-ux.css",
    "ui-system-risk-final.css",
    "ui-system-pg05-discovery.css",
    "ui-system-pg09-final.css",
    "ui-system-engine-gates.css",
    "ui-system-pg10-time.css",
    "ui-system-pg11-ai.css",
    "ui-system-pg11-human.css",
    "ui-system-pg11-original.css",
    "ui-system-pg11-ux.css",
    "ui-system-pg11-global.css",
    "ui-system-pg11-artifact.css",
    "ui-system-pg11-review.css",
    "ui-system-pg11-origin.css",
    "ui-system-pg11-ux-2.css",
    "ui-system-pg11-visual.css",
    "ui-system-pg11-opportunity.css",
    "ui-system-pg11-section.css"
  ],
  "uat/endtoend-cases.js": [
    "uat/endtoend-cases.js",
    "uat/endtoend-cases-seed.js",
    "uat/endtoend-cases-invoice.js"
  ],
  "services/study-sync.js": [
    "services/study-sync.js",
    "services/study-sync-core.js"
  ],
  "services/persistence.js": [
    "services/persistence.js",
    "services/persistence-sync.js",
    "services/persistence-recovery.js"
  ],
  "pages/internal-work-events.js": [
    "pages/internal-work-events.js",
    "pages/internal-work-events-actions.js",
    "pages/internal-work-events-inspector.js",
    "pages/internal-work-events-autosave.js",
    "pages/internal-work-events-flow.js",
    "pages/internal-work-events-decisions.js",
    "pages/internal-work-events-flow-edit.js"
  ],
  "pages/tobe-review.js": [
    "pages/tobe-review.js",
    "pages/tobe-review-inline.js"
  ],
  "pages/tobe-flow.js": [
    "pages/tobe-flow.js",
    "pages/tobe-flow-inspector.js",
    "pages/tobe-flow-optimization.js"
  ],
  "pages/diagnostic-stages.js": [
    "pages/diagnostic-stages.js",
    "pages/diagnostic-stages-pg01.js",
    "pages/diagnostic-stages-stage.js",
    "pages/diagnostic-stages-pg09.js"
  ],
  "pages/results.js": [
    "pages/results.js",
    "pages/results-baseline.js",
    "pages/results-workspace.js",
    "pages/results-trace.js"
  ],
  "pages/session-display.js": [
    "pages/session-display.js",
    "pages/session-display-results.js"
  ],
  "pages/tobe-global.js": [
    "pages/tobe-global.js",
    "pages/tobe-global-overview.js"
  ],
  "pages/comparison.js": [
    "pages/comparison.js",
    "pages/comparison-view.js",
    "pages/comparison-impact.js"
  ],
  "ui/shell.js": [
    "ui/shell.js",
    "ui/shell-bind.js"
  ],
  "ui/renderer.js": [
    "ui/renderer.js",
    "ui/renderer-duplicates.js",
    "ui/renderer-controls.js",
    "ui/renderer-bind.js",
    "ui/renderer-primitives.js"
  ],
  "core/state.js": [
    "core/state.js",
    "core/state-answers.js",
    "core/state-nav.js",
    "core/state-ui.js",
    "core/state-study.js"
  ],
  "domain/economics.js": [
    "domain/economics.js",
    "domain/economics-overlap.js",
    "domain/economics-capture.js"
  ],
  "domain/no-reask.js": [
    "domain/no-reask.js",
    "domain/no-reask-reuse.js",
    "domain/no-reask-derived.js",
    "domain/no-reask-render.js"
  ],
  "domain/tobe-transactions.js": [
    "domain/tobe-transactions.js",
    "domain/tobe-transactions-workbench.js",
    "domain/tobe-transactions-preview.js",
    "domain/tobe-transactions-open.js"
  ],
  "domain/internal-ai-pilot.js": [
    "domain/internal-ai-pilot.js",
    "domain/internal-ai-pilot-global-support.js",
    "domain/internal-ai-pilot-global.js",
    "domain/internal-ai-pilot-draft.js",
    "domain/internal-ai-pilot-audit.js",
    "domain/internal-ai-pilot-panels.js",
    "domain/internal-ai-pilot-steps.js",
    "domain/internal-ai-pilot-review.js",
    "domain/internal-ai-pilot-register.js"
  ],
  "domain/process.js": [
    "domain/process.js",
    "domain/process-controls.js",
    "domain/process-step-modal.js",
    "domain/process-friction-modal.js",
    "domain/process-graph.js",
    "domain/process-graph-draw.js",
    "domain/process-asis-overview.js",
    "domain/process-asis-layers.js",
    "domain/process-asis-review.js",
    "domain/process-consultant-pages.js",
    "domain/process-finding-actions.js"
  ],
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
    "pages/tobe-hours.js",
    "pages/tobe-decision-source.js",
    "pages/tobe-inspector-parts.js",
    "pages/tobe-inspector.js",
    "pages/tobe-reconcile.js",
    "pages/tobe-context.js",
    "pages/tobe-navigation.js",
    "pages/tobe-assistant.js",
    "pages/tobe-capacity.js",
    "pages/tobe.js",
    "pages/tobe-process-flow.js"
  ],
  "domain/process-lifecycle.js": [
    "domain/process-supersede.js",
    "domain/process-integrity.js",
    "domain/process-consistency.js",
    "domain/process-lifecycle.js",
    "domain/process-editor-lease.js"
  ],
  "domain/analysis-workbench.js": [
    "domain/analysis-workbench.js",
    "domain/solution-options.js",
    "domain/analysis-workbench-values.js",
    "domain/analysis-workbench-points.js",
    "domain/analysis-workbench-coverage.js"
  ],
  "pages/results-official.js": [
    "pages/price-same-base.js",
    "pages/results-official.js",
    "pages/results-official-implementation.js",
    "pages/results-official-options.js",
    "pages/scenarios-readiness.js",
    "pages/scenarios-business-case.js",
    "pages/scenarios-comparison.js",
    "pages/results-official-decision.js",
    "pages/results-official-quote.js"
  ],
  "services/engine-adapter.js": [
    "services/engine-gate-contract.js",
    "services/engine-gate-review.js",
    "services/engine-input.js",
    "services/engine-adapter.js"
  ]
};
// Un carve que no se registre aqui deja a las pruebas reconstruyendo un modulo al que le faltan
// trozos, y ninguna falla: fue lo que paso con pages/tobe-capacity.js. Esta comprobacion exige que
// cada grupo cubra todos los modulos del manifiesto que comparten su raiz.
// Comparten raiz pero no son carves de tobe.js: eran modulos propios antes del reparto, con su
// propio bloque, y quien los necesita los carga aparte.
const aparte=new Set(['pages/tobe-review.js','pages/tobe-flow.js','pages/tobe-global.js',
  // Partes de los modulos propios anteriores, no de tobe.js.
  'pages/tobe-review-inline.js','pages/tobe-flow-inspector.js','pages/tobe-flow-optimization.js','pages/tobe-global-overview.js',
  // Comparten la raiz domain/process pero eran modulos propios antes de partir process.js.
  'domain/process-suggestions.js','domain/process-supersede.js','domain/process-integrity.js',
  'domain/process-consistency.js','domain/process-lifecycle.js','domain/process-editor-lease.js',
  'pages/results-analysis.js','pages/results-official.js']);

function missingFromGroups(){
  const manifest=JSON.parse(fs.readFileSync(path.join(__dirname,'..','module-manifest.json'),'utf8'));
  const paths=manifest.modules.map(m=>m.path);
  const faltan=[];
  for(const [clave,files] of Object.entries(groups)){
    const raiz=clave.replace(/\.js$/,'');
    const dentro=new Set(files);
    for(const p of paths){
      // Un modulo que ya pertenece a otro grupo (results-official-* frente a results.js) no esta perdido.
      const deOtro=Object.entries(groups).some(([k,lista])=>k!==clave&&lista.includes(p));
      if((p===clave||p.startsWith(raiz+'-'))&&!dentro.has(p)&&!aparte.has(p)&&!deOtro)
        faltan.push(clave+' no incluye '+p);
    }
  }
  return faltan;
}

module.exports=function contractSource(file){
  const files=groups[file]||[file];
  return files.map(p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8')).join('\n');
};
module.exports.missingFromGroups=missingFromGroups;
module.exports.groups=groups;
// [AUNEA-UAT-CONTRACT-SOURCE-776] END
