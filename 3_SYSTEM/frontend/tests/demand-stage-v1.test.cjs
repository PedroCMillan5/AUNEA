// [AUNEA-UAT-DEMAND-STAGE-020] START — S03 Demanda, volumen y servicio · REVIEW
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
const stages=require('./contract-source.cjs')('pages/diagnostic-stages.js'),renderer=require('./contract-source.cjs')('ui/renderer.js'),css=require('./contract-source.cjs')('ui-system.css');
test('numeric capture never persists NaN or an empty unit-only ghost answer',()=>{assert.match(renderer,/const safeNumericValue=el=>/);assert.match(renderer,/Number\.isFinite\(native\)/);assert.match(renderer,/Number\.isFinite\(fallback\)\?fallback:null/);assert.match(renderer,/if\(value===''&&!mode\)\{setAnswer\(fid,''\);return\}/)});
// [AUNEA-UAT-DEMAND-STAGE-020] END

// [AUNEA-UAT-DEMAND-SLA-LAYOUT-146] START — SLA meaning and demand layout regression.
// [AUNEA-UAT-DEMAND-SLA-LAYOUT-146] END
