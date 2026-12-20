// [AUNEA-TEST-RELEASE-MANIFEST-951] START — El manifiesto de versión dice lo que hay en el repositorio.
// PURPOSE: que RELEASE_MANIFEST.json no vuelva a ir decenas de commits por detrás (D17).
// SOURCE: tools/aunea-release.cjs. INPUTS: el árbol de trabajo. OUTPUTS: falla si una cifra derivada no coincide.
// SIDE_EFFECTS: ninguno. CHANGE_RISK: LOW.
'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const path=require('path'),{spawnSync}=require('child_process');

test('las cifras del manifiesto de versión coinciden con el repositorio', ()=>{
  const r=spawnSync(process.execPath,[path.resolve(__dirname,'../../../tools/aunea-release.cjs'),'--comprobar'],{encoding:'utf8'});
  assert.equal(r.status,0,r.stderr);
});

test('la versión sigue en REVIEW y nunca se declara PRODUCTION', ()=>{
  const m=require('../../../RELEASE_MANIFEST.json');
  assert.equal(m.status,'REVIEW');
  assert.equal(m.never,'PRODUCTION');
});
// [AUNEA-TEST-RELEASE-MANIFEST-951] END
