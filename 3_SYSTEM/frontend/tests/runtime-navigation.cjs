// [AUNEA-UAT-RUNTIME-NAVIGATION-798] START — Probar la navegación CRM y la sesión
const assert = require('node:assert/strict');
// FN-940178
module.exports=async function verifyNavigation({t,w,d,click,fill,until,schema,railPages,railStages,internalPages,crmPages,reached,fs,path,root}){
  await t.test('VR-02 CRM keeps all relationship pages reachable with an open engagement',()=>{
    click('#nav [data-page="inicio"]');
    for(const page of [...crmPages,'uat','admin']){
      click(`#nav [data-page="${page}"]`);reached.add(page);
      for(const target of crmPages)assert.ok(railPages().includes(target),`${page} -> ${target}`);
      assert.deepEqual(railStages(),[],'CRM must not mix in the diagnostic questionnaire');
      assert.ok(d.querySelector('h1'),page);
    }
    assert.match(d.querySelector('#breadcrumb').textContent,/UAT Runtime empresa/);
    click('#nav [data-page="contactos"]');
    assert.equal(d.querySelector('#breadcrumb').textContent,'CRM · Contactos');
  });
  await t.test('VR-02 Estudios respects PG09 gating and still opens the study',()=>{
    click('#nav [data-page="estudios"]');
    const captured=w.eval('JSON.stringify(currentEng())');
    assert.equal(w.eval('hasConfirmedSnapshot(currentEng())'),false);
    assert.equal(d.querySelector('[data-open-eng-page="resultados"]'),null);
    click('[data-study-actions]');
    assert.ok(d.querySelector('#studyFloatingMenu [data-study-menu-open]'));
    assert.equal(d.querySelector('#studyFloatingMenu [data-study-menu-work]'),null);
    click('#studyFloatingMenu [data-study-menu-open]');
    assert.equal(w.eval('state.activePage'),'diagnostico');
    assert.equal(w.eval('JSON.stringify(currentEng())'),captured);
  });
  await t.test('VR-02 PG01–PG09 keep nine schema steps and exclude CRM/internal work in the Console',()=>{
    const ids=Array.from(w.eval('schema.flow.map(s=>s.Stage_ID)'));
    assert.equal(ids.length,9);
    assert.deepEqual(ids,['S01','S02','S03','S08','S04','S05','S06','S07','S09']);
    const visibleStageIds=ids.filter(id=>!['S04','S05','S06','S07'].includes(id));
    const sessionPages=['inicio','proceso','pasos','fricciones','riesgos','impacto'];
    for(const mode of ['INTERNAL']){
      for(const stage of schema.flow){
        w.eval(`currentEng().stageId='${stage.Stage_ID}';render()`);
        assert.deepEqual(railStages(),visibleStageIds,`${mode} / ${stage.Stage_ID}`);
        assert.deepEqual(railPages(),sessionPages);
        assert.doesNotMatch(d.querySelector('#nav').textContent,/Interacciones|Oportunidades|Trabajo interno|UAT|Configuración/);
        const active=d.querySelector('#nav .nav-step.active');
        if(visibleStageIds.includes(stage.Stage_ID))assert.equal(active?.dataset.stageNav,stage.Stage_ID);
        else assert.equal(active,null,'S04-S07 se trabajan en las páginas AS-IS, no como un segundo rail de etapas');
        assert.equal(w.eval('currentEng().stageId'),stage.Stage_ID);
        assert.ok(d.querySelector('h1'));
      }
      for(const page of ['proceso','pasos','fricciones','riesgos','impacto']){click(`#nav [data-page="${page}"]`);reached.add(page);assert.ok(d.querySelector('h1'),page)}
      assert.deepEqual(railPages(),sessionPages);
      assert.deepEqual(railStages(),visibleStageIds);
      click(`#nav [data-stage-nav="${visibleStageIds[0]}"]`);
    }
  });
  await t.test('PG04 target state keeps Otro conditional and questions 2/3 on full rows',async()=>{
    const html=w.eval(`(()=>{const f=schema.fields.find(x=>x.Field_ID==='DF086');return renderControl(f,[],fieldOptions(f.Option_Set_ID),currentEng())})()`);
    assert.match(html,/value="OTHER"/,'DF086 expone la opción canónica Otro');
    assert.match(html,/data-multi="DF086"/,'la opción Otro escribe sobre DF086');
    assert.match(html,/data-detail-wrap="DF086" style="display:none"/,'el detalle de Otro empieza oculto');
    const css=await fs.readFile(path.join(root,'ui-system.css'),'utf8');
    assert.match(css,/\.field\[data-field="DF087"\],[\s\S]*?\.field\[data-field="DF088"\]\{grid-column:1\/-1\}/,'DF087 y DF088 ocupan filas completas independientes');
  });
  await t.test('PG03 real DOM aligns filled seasonality controls and retains SLA unit when peak period changes',async()=>{
    const before=w.eval('JSON.stringify({stageId:currentEng().stageId,answers:currentEng().answers,details:currentEng().answerDetails,dirty:state.dirty})');
    try{
      w.eval(`(()=>{const e=currentEng();e.stageId='S03';e.answers.DF024='PREDICTABLE';e.answerDetails.DF024='Picos de fin de mes';e.answers.DF025={value:48,unit:'h',mode:''};e.answers.DF026={value:250,unit:'min'};e.answers.DF023={value:170,unit:'case',period:'month'};render()})()`);
      const field=d.querySelector('.field[data-field="DF024"]'),pair=field?.querySelector('.demand-seasonality-pair');
      assert.ok(field?.classList.contains('full'),'DF024 must use the full grid row');
      assert.ok(pair,'seasonality is one paired DOM unit even when prefilled');
      assert.ok(pair.querySelector(':scope > .canonical-aunea-select'),'left-hand select exists');
      assert.ok(pair.querySelector(':scope > .detail-wrap input'),'right-hand detailed cause exists');
      const css=await fs.readFile(path.join(root,'ui-system.css'),'utf8');
      assert.match(css,/\.demand-seasonality-pair\{[\s\S]*?grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
      const slaUnit=d.querySelector('[data-number-unit="DF025"]');
      assert.equal(slaUnit?.value,'h','the owner value 48 h must render with a selected unit');
      assert.match(d.querySelector('[data-sla-value-wrap="DF025"]').textContent,/horas/);
      assert.match(d.querySelector('[data-s03-service-time-compare]').textContent,/inferior al objetivo/);
      const peakPeriod=d.querySelector('[data-aunea-select-option="DF023__period"][data-value="MONTH"]');
      assert.ok(peakPeriod,'peak-period MONTH option exists');
      peakPeriod.click();
      assert.equal(w.eval('currentEng().answers.DF025.unit'),'h','changing DF023 must not erase DF025 unit');
      assert.equal(d.querySelector('[data-number-unit="DF025"]').value,'h');
      assert.ok(d.querySelector('.field[data-field="DF027"]'),'backlog remains in the same canonical stage');
      assert.match(css,/\.field\[data-field="DF027"\]\{grid-column:1\}/);
    }finally{
      w.eval(`(()=>{const e=currentEng(),prior=${before};e.stageId=prior.stageId;e.answers=prior.answers;e.answerDetails=prior.details;state.dirty=prior.dirty;render()})()`);
    }
  });
  await t.test('VR-02 stage labels and order react to schema changes without a second list',()=>{
    w.eval('window.__flowBefore=schema.flow; schema.flow=schema.flow.slice().reverse().map((s,i)=>i===0?{...s,Stage_ES:"Etapa de prueba del schema"}:s); render()');
    try{
      assert.deepEqual(railStages(),Array.from(w.eval("[...schema.flow.map(s=>s.Stage_ID).filter(id=>!['S04','S05','S06','S07','S09'].includes(id)),'S09']")));
      assert.match(d.querySelector('#nav [data-stage-nav="S09"]').textContent,/Etapa de prueba del schema/);
    }finally{w.eval('schema.flow=window.__flowBefore; delete window.__flowBefore; render()');}
  });
  await t.test('VR-02 session can return to CRM and reopen the same study without losing its stage',()=>{
    w.eval("currentEng().stageId='S04';render()");
    const before=w.eval('JSON.stringify(currentEng())');
    click('#nav [data-page="inicio"]');
    click('#nav [data-page="estudios"]');
    click('[data-open-eng]:not([data-open-eng-page])');
    assert.equal(w.eval('JSON.stringify(currentEng())'),before);
    assert.equal(w.eval('currentEng().stageId'),'S04');
    assert.ok(d.querySelector('#nav [data-page="proceso"]'),'S04 se retoma mediante el bloque AS-IS');
    assert.deepEqual(railStages(),['S01','S02','S03','S08','S09']);
    assert.deepEqual(railPages(),['inicio','proceso','pasos','fricciones','riesgos','impacto']);
  });
};
// [AUNEA-UAT-RUNTIME-NAVIGATION-798] END
