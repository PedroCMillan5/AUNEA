// [AUNEA-UAT-DESIGN-FIXTURE-788] START — Cargar fuentes del sistema visual
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.join(__dirname,'..');
const load=name=>fs.readFileSync(path.join(root,name),'utf8');
const base=require('./contract-source.cjs')('styles.css'),local=require('./contract-source.cjs')('ui-system.css'),
  html=load('index.html'),pg11=require('./pg11-source.cjs')();
const shared=base.match(/\/\* \[AUNEA-FE-SHARED-COMPONENTS-311\] START[\s\S]*?\/\* \[AUNEA-FE-SHARED-COMPONENTS-311\] END \*\//)?.[0];


module.exports={fs,path,root,load,base,local,html,pg11,shared};
// [AUNEA-UAT-DESIGN-FIXTURE-788] END
