// Test-only compatibility reader: legacy source-oracles retain pre-extraction ordering.
// Not loaded in the application. A future test migration may remove this shim.
'use strict';
const fs=require('node:fs'),path=require('node:path'),root=path.resolve(__dirname,'..');
const read=pathName=>fs.readFileSync(path.join(root,pathName),'utf8');
module.exports=function pg11LegacySourceOracle(){
  let workspace=require('./contract-source.cjs')('pages/tobe.js');
  const transaction='// __AUNEA_PG11_TRANSACTIONS_MODULE__';
  if(workspace.split(transaction).length!==2)throw Error('PG11 transaction boundary is missing or duplicated');
  workspace=workspace.replace(transaction,require('./contract-source.cjs')('domain/tobe-transactions.js'));
  const review='// __AUNEA_PG11_REVIEW_MODULE__';
  if(workspace.split(review).length!==2)throw Error('PG11 review boundary missing or duplicated');
  workspace=workspace.replace(review,require('./contract-source.cjs')('pages/tobe-review.js').trimEnd());
  const futureFlow='// __AUNEA_PG11_FUTURE_FLOW_MODULE__';
  if(workspace.split(futureFlow).length!==2)throw Error('PG11 future flow boundary is missing or duplicated');
  workspace=workspace.replace(futureFlow,require('./contract-source.cjs')('pages/tobe-flow.js').trimEnd());
  const globalView='// __AUNEA_PG11_GLOBAL_VIEW_MODULE__';
  if(workspace.split(globalView).length!==2)throw Error('PG11 global view boundary is missing or duplicated');
  workspace=workspace.replace(globalView,require('./contract-source.cjs')('pages/tobe-global.js').trimEnd());
  let source=require('./contract-source.cjs')('pages/results.js');
  const officialMarker='// __AUNEA_RESULTS_OFFICIAL_PAGES_MODULE__';
  if(source.split(officialMarker).length!==2)throw Error('Official results boundary missing or duplicated');
  const official=read('pages/results-official.js'),
    open='// [AUNEA-FE-RESULTS-OFFICIAL-PAGES-410] START',
    close='// [AUNEA-FE-RESULTS-OFFICIAL-PAGES-410] END';
  if(official.indexOf(open)!==0||!official.includes(close))throw Error('Official results owner block missing');
  const originalBody=official.slice(official.indexOf('\n')+1,official.indexOf(close));
  // 2026-12-19: el bloque 720 se separo a pages/price-same-base.js porque results-official.js ya
  // pasaba de su limite. El oraculo tiene que seguir reconstruyendo la misma superficie, asi que
  // se le anade el cuerpo del hermano: en el navegador los dos scripts son globales igual.
  // 2026-12-20: results-official.js se partio en componentes; el oraculo anade tambien sus partes.
  const officialParts=require('./contract-source.cjs').groups['pages/results-official.js']
    .filter(p=>p!=='pages/results-official.js'&&p!=='pages/price-same-base.js').map(read).join('\n');
  source=source.replace(officialMarker+'\n',originalBody+'\n'+read('pages/price-same-base.js')+'\n'+officialParts);
  const analysis='// __AUNEA_PG10_ANALYSIS_MODULE__';
  if(source.split(analysis).length!==2)throw Error('PG10 analysis boundary missing or duplicated');
  source=source.replace(analysis,read('pages/results-analysis.js').trimEnd());
  for(const [token,body] of [
    ['// __AUNEA_PG11_MODEL_MODULE__\n',read('domain/tobe-model.js')],
    ['// __AUNEA_PG11_WORKSPACE_MODULE__',workspace],
    ['// __AUNEA_INTERNAL_WORK_EVENTS_MODULE__',require('./contract-source.cjs')('pages/internal-work-events.js')]
  ]){
    if(source.split(token).length!==2)throw Error('PG11 source boundary is missing or duplicated: '+token);
    source=source.replace(token,body);
  }
  // Legacy VM tests load the assembled PG11 source without loading the full UI
  // renderer. Include the production shared disclosure helper, not a test stub.
  const renderer=require('./contract-source.cjs')('ui/renderer.js');
  const sharedStart=renderer.indexOf('// [AUNEA-FE-GLOBAL-DISCLOSURE-450] START');
  const sharedEnd=renderer.indexOf('// [AUNEA-FE-GLOBAL-DISCLOSURE-450] END',sharedStart);
  if(sharedStart<0||sharedEnd<sharedStart)throw Error('Production disclosure block is missing');
  source+='\n'+renderer.slice(sharedStart,sharedEnd)+'\n';
  for(const [name,pattern] of [
    ['auneaEmptyMessage',/function auneaEmptyMessage\(message\)\{[\s\S]*?\n\}/],
    ['auneaNoticeMessage',/function auneaNoticeMessage\(tone,message\)\{[\s\S]*?\n\}/]
  ]){
    const helper=renderer.match(pattern)?.[0];
    if(!helper)throw Error('Shared renderer helper missing: '+name);
    source+='\n'+helper+'\n';
  }
  // Keep legacy VM regression contexts aligned with the actual preloaded core/state.js.
  // PG11 03.1 now uses the production semantic hierarchy (L1); no test-only renderer.
  const core=require('./contract-source.cjs')('core/state.js');
  const semanticStart=core.indexOf('// [AUNEA-FE-UI-SEMANTIC-475] START');
  const semanticClose='// [AUNEA-FE-UI-SEMANTIC-475] END';
  const semanticEnd=core.indexOf(semanticClose,semanticStart);
  if(semanticStart<0||semanticEnd<semanticStart)throw Error('Production semantic owner missing');
  source+='\n'+core.slice(semanticStart,semanticEnd+semanticClose.length)+'\n';
  // L3 isolated source oracles use real shared data/inspector owners, never mocks.
  for(const [owner,id] of [
    [renderer,'AUNEA-FE-UI-DATA-L3-481'],
    [core,'AUNEA-FE-UI-REGION-L3-482']
  ]){
    const open='// ['+id+'] START',close='// ['+id+'] END',
      i=owner.indexOf(open),j=owner.indexOf(close,i);
    if(i<0||j<i)throw Error('Production L3 UI owner missing: '+id);
    source+='\n'+owner.slice(i,j+close.length)+'\n';
  }
  return source;
};
