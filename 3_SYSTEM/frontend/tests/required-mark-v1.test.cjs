// [AUNEA-UAT-REQUIRED-MARK-010] START — Obligatoriedad indicator regression
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const root=path.join(__dirname,'..');
const coreCode=require('./contract-source.cjs')('core/state.js');

function makeCtx(){
  const domFields={};
  const ctx={
    console,
    localStorage:{getItem:()=>null,setItem:()=>{}},
    document:{
      getElementById:(id)=>{if(!domFields[id])domFields[id]={innerHTML:''};return domFields[id]},
      querySelectorAll:()=>[],querySelector:()=>null
    },
    confirm:()=>true
  };
  vm.createContext(ctx);
  vm.runInContext(coreCode,ctx);
  vm.runInContext('globalThis.state=state;globalThis.schema=schema;globalThis.REQUIRED_LEGEND_HTML=REQUIRED_LEGEND_HTML;',ctx);
  ctx.__domFields=domFields;
  return ctx;
}

test('requiredMark() is a shaped, keyboard-focusable mark with a real tooltip — never a bare color-only dot',()=>{
  const ctx=makeCtx();
  const html=ctx.requiredMark();
  assert.match(html,/class="required-mark"/);
  assert.match(html,/title="Campo obligatorio"/,'must carry an explanatory tooltip, not rely on the shape/color alone');
  assert.match(html,/tabindex="0"/,'must be reachable by keyboard, not only by mouse hover');
  assert.match(html,/aria-label="Campo obligatorio"/);
  assert.doesNotMatch(html,/required-dot/,'the old bare color-only dot must be fully retired');
});

test('REQUIRED_LEGEND_HTML spells out what the mark means — the mark is never left unexplained on its own',()=>{
  const ctx=makeCtx();
  assert.match(ctx.REQUIRED_LEGEND_HTML,/son obligatorios/);
  assert.match(ctx.REQUIRED_LEGEND_HTML,/required-mark/);
});

test('no file in the runtime references the retired .required-dot class',()=>{
  const jsFiles=fs.readdirSync(root).filter(f=>f.endsWith('.js'));
  jsFiles.forEach(f=>{
    const src=fs.readFileSync(path.join(root,f),'utf8');
    assert.doesNotMatch(src,/required-dot/,`${f} still references the retired required-dot class`);
  });
  const cssSrc=require('./contract-source.cjs')('styles.css');
  assert.doesNotMatch(cssSrc,/\.required-dot\{/);
  assert.match(cssSrc,/\.required-mark\{/);
});
// [AUNEA-UAT-REQUIRED-MARK-010] END
