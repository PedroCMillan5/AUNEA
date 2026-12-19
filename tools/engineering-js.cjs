// [AUNEA-GOV-ENGINEERING-JS-794] START — Enumerar definiciones y llamadas directas sin ejecutar los módulos.
// SOURCE: Fase 0 v1.0 §0.2–0.4 REVIEW. CHANGE_RISK: MEDIUM.
'use strict';
const fs=require('node:fs');
const acorn=require('internal/deps/acorn/acorn/dist/acorn');
const files=JSON.parse(fs.readFileSync(0,'utf8'));
const records={};
// FN-940169
function walk(node,parent,owner,defs){
  if (!node || typeof node!=='object') return;
  if (Array.isArray(node)){
    for(const child of node) walk(child,parent,owner,defs);
    return;
  }
  if (/^(FunctionExpression|FunctionDeclaration|ArrowFunctionExpression)$/.test(node.type)){
    const name=node.id?.name || parent.id?.name || parent.key?.name || parent.left?.property?.name || null;
    owner={name,line:node.loc.start.line,end:node.loc.end.line,calls:[]};
    defs.push(owner);
  }
  if(owner && node.type==='CallExpression' && node.callee.type==='Identifier'){
    owner.calls.push(node.callee.name);
  }
  for(const [key,value] of Object.entries(node)){
    if(key!=='loc') walk(value,node,owner,defs);
  }
}
for(const path of files){
  const source=fs.readFileSync(path,'utf8'),comments=[];
  const root=acorn.parse(source,{ecmaVersion:'latest',locations:true,allowHashBang:true,onComment:comments});
  const defs=[];
  walk(root,null,null,defs);
  const markers={};
  for(const comment of comments){
    if(comment.type==='Line' && /^FN-\d{6}$/.test(comment.value.trim()))
      markers[comment.loc.start.line]=comment.value.trim();
  }
  records[path]={defs,markers};
}
process.stdout.write(JSON.stringify(records));
// [AUNEA-GOV-ENGINEERING-JS-794] END
