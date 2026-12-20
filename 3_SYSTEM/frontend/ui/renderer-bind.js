// [AUNEA-FE-RENDERER-BIND-839] START — Delegación de eventos y enlace del renderizador canónico.

if(typeof document!=='undefined'&&typeof document.addEventListener==='function'&&!document.__auneaCanonicalDelegatedBound){
  document.__auneaCanonicalDelegatedBound=true;
  document.addEventListener('click',ev=>{
    const option=ev.target.closest?.('[data-aunea-select-option]');
    if(option){
      ev.preventDefault();ev.stopPropagation();
      const id=option.dataset.auneaSelectOption,input=document.getElementById(id),box=option.closest('details.aunea-select');
      if(input){
        input.value=option.dataset.value||'';
        box?.querySelectorAll('[data-aunea-select-option]').forEach(x=>x.classList.toggle('selected',x===option));
        const label=box?.querySelector('summary span');if(label)label.textContent=option.dataset.label||option.textContent||'';
        if(box)box.open=false;
        input.dispatchEvent(new Event('change',{bubbles:true}));
      }
      return;
    }
    const btn=ev.target.closest?.('[data-create-contact-for-field]');
    if(!btn)return;
    ev.preventDefault();ev.stopPropagation();
    if(typeof addContactForEngagementField==='function')addContactForEngagementField(btn.dataset.createContactForField);
  });
  document.addEventListener('input',ev=>{
    const search=ev.target.closest?.('[data-aunea-select-search]');
    if(!search)return;
    const box=search.closest('details.aunea-select'),term=search.value.trim().toLocaleLowerCase('es');
    box?.querySelectorAll('[data-aunea-select-option]').forEach(btn=>{
      const contextHidden=btn.hasAttribute('data-context-catalog-extra')&&box.dataset.contextExpanded!=='1';
      btn.style.display=contextHidden?'none':(!term||String(btn.dataset.label||btn.textContent||'').toLocaleLowerCase('es').includes(term)?'':'none');
    });
  });
  document.addEventListener('toggle',ev=>{
    const box=ev.target?.matches?.('details.aunea-select')?ev.target:null;
    if(!box||!box.open)return;
    document.querySelectorAll('details.aunea-select[open]').forEach(other=>{if(other!==box)other.open=false});
    const search=box.querySelector('[data-aunea-select-search]');if(search){search.value='';box.querySelectorAll('[data-aunea-select-option]').forEach(btn=>{const contextHidden=btn.hasAttribute('data-context-catalog-extra')&&box.dataset.contextExpanded!=='1';btn.style.display=contextHidden?'none':''});setTimeout(()=>search.focus(),0)}
  },true);
  document.addEventListener('click',ev=>{
    if(ev.target.closest?.('details.aunea-select'))return;
    document.querySelectorAll('details.aunea-select[open]').forEach(box=>box.open=false);
  });
  document.addEventListener('keydown',ev=>{if(ev.key==='Escape')document.querySelectorAll('details.aunea-select[open]').forEach(box=>box.open=false)});
  document.addEventListener('change',ev=>{
    const el=ev.target.closest?.('[data-other-toggle]');
    if(!el)return;
    const fid=el.dataset.otherToggle,wrap=document.querySelector(`[data-detail-wrap="${fid}"]`);
    if(!wrap)return;
    if(!el.checked&&String(getAnswerDetail(fid)||'').trim()){
      el.checked=true;el.disabled=true;wrap.hidden=false;wrap.style.display='';
      if(typeof toast==='function')toast('Borra el texto de Otro antes de desmarcarlo.');
      return;
    }
    wrap.hidden=!el.checked;
    wrap.style.display=el.checked?'':'none';
    if(!el.checked)setAnswerDetail(fid,'');
  });
  document.addEventListener('change',ev=>{
    const el=ev.target.closest?.('[data-seasonality-select]');
    if(!el)return;
    const fid=el.dataset.seasonalitySelect,wrap=document.querySelector(`[data-seasonality-detail="${fid}"]`);
    if(!wrap)return;
    const material=['PREDICTABLE','IRREGULAR','STRONG'].includes(String(el.value||''));
    wrap.hidden=!material;wrap.style.display=material?'':'none';
    if(!material)setAnswerDetail(fid,'');
  });
  document.addEventListener('change',ev=>{
    const el=ev.target.closest?.('[data-conditional-other-select]');
    if(!el)return;
    const fid=el.dataset.conditionalOtherSelect,wrap=document.querySelector(`[data-detail-wrap="${fid}"]`);
    if(!wrap)return;
    const isOther=String(el.value)===String(el.dataset.otherValue||'OTHER');
    wrap.hidden=!isOther;wrap.style.display=isOther?'':'none';
    if(!isOther)setAnswerDetail(fid,'');
  });
}

// FN-940539
function bindCanonicalRenderer(){
  document.querySelectorAll('[data-owner-reference]').forEach(el=>el.addEventListener('change',()=>{
    const fid=el.dataset.ownerReference,wrap=document.querySelector(`[data-owner-other-wrap="${fid}"]`);
    if(wrap)wrap.style.display=el.value==='OTHER'?'':'none';
    if(el.value!=='OTHER')setAnswerDetail(fid,'');
    if(typeof refreshCaptureProgress==='function')refreshCaptureProgress();
  }));

  document.querySelectorAll('[data-detail-answer]').forEach(el=>el.addEventListener('input',()=>{
    const fid=el.dataset.detailAnswer;setAnswerDetail(fid,el.value);
    const toggle=document.querySelector(`[data-other-toggle="${fid}"]`);
    if(toggle){const nonempty=!!el.value.trim();if(nonempty){toggle.checked=true;toggle.disabled=true;}else toggle.disabled=false;}
  }));
  document.querySelectorAll('[data-linked-step-single]').forEach(el=>el.addEventListener('change',()=>{
    const e=currentEng(),fid=el.dataset.linkedStepSingle,d=answerDetails(e);
    d[fid]=el.value||'';e.updatedAt=now();markDirty('Ámbito de paso actualizado');
    if(typeof refreshCaptureProgress==='function')refreshCaptureProgress();
  }));
  document.querySelectorAll('[data-linked-step-multi]').forEach(el=>el.addEventListener('change',()=>{
    const e=currentEng(),fid=el.dataset.linkedStepMulti,d=answerDetails(e);
    d[fid]=[...document.querySelectorAll(`[data-linked-step-multi="${fid}"]:checked`)].map(x=>x.value);
    e.updatedAt=now();markDirty('Ámbito de pasos actualizado');
    if(typeof refreshCaptureProgress==='function')refreshCaptureProgress();
  }));
  document.querySelectorAll('[data-linked-step-single]').forEach(el=>el.addEventListener('change',()=>{
    const e=currentEng(),fid=el.dataset.linkedStepSingle,d=answerDetails(e);
    d[fid]=el.value||'';
    if(fid==='DF074__step'){delete d.DF074__steps;delete e.answers?.DF074__steps;}
    e.updatedAt=now();markDirty('Ámbito de paso actualizado');if(typeof refreshCaptureProgress==='function')refreshCaptureProgress();
  }));
  document.querySelectorAll('[data-linked-step-multi]').forEach(el=>el.addEventListener('change',()=>{
    const e=currentEng(),fid=el.dataset.linkedStepMulti,d=answerDetails(e);
    d[fid]=[...document.querySelectorAll(`[data-linked-step-multi="${fid}"]:checked`)].map(x=>x.value);
    if(Object.prototype.hasOwnProperty.call(e.answers||{},fid))delete e.answers[fid];
    e.updatedAt=now();markDirty('Ámbito de pasos actualizado');if(typeof refreshCaptureProgress==='function')refreshCaptureProgress();
  }));
  document.querySelectorAll('[data-multi="DF086"]').forEach(el=>el.addEventListener('change',()=>{
    const fid='DF086';
    let selected=[...document.querySelectorAll(`[data-multi="${fid}"]:checked`)].map(x=>x.value);
    if(selected.length>5){
      el.checked=false;
      selected=[...document.querySelectorAll(`[data-multi="${fid}"]:checked`)].map(x=>x.value);
      setAnswer(fid,selected);
      if(typeof toast==='function')toast('Selecciona como máximo 5 resultados.');
    }
    const e=currentEng(),details=answerDetails(e),before=selectedValues(details[`${fid}_priority`]);
    const ordered=[...before.filter(v=>selected.includes(v)),...selected.filter(v=>!before.includes(v))];
    const next=ordered.slice(0,Math.min(3,selected.length));
    if(JSON.stringify(before)!==JSON.stringify(next)){details[`${fid}_priority`]=next;e.updatedAt=now();markDirty('Prioridades DF086 actualizadas');}
    render();
  }));
  document.querySelectorAll('[data-priority-move]').forEach(btn=>btn.onclick=()=>{
    const fid=btn.dataset.priorityMove,e=currentEng(),selected=selectedValues(e?.answers?.[fid]);
    const ordered=prioritySelectionOrder(fid,selected,e),value=btn.dataset.priorityValue;
    const from=ordered.indexOf(value),to=from+Number(btn.dataset.priorityDirection||0);
    if(from<0||to<0||to>=ordered.length)return;
    [ordered[from],ordered[to]]=[ordered[to],ordered[from]];
    answerDetails(e)[`${fid}_priority`]=ordered.slice(0,Math.min(3,selected.length));
    e.updatedAt=now();markDirty(`Prioridad ${fid} reordenada`);render();
  });
  document.querySelectorAll('[data-permission-segment]').forEach(btn=>btn.onclick=()=>{
    const fid=btn.dataset.permissionSegment,value=btn.dataset.value||'';
    setAnswer(fid,value);
    if(value!=='YES')setAnswerDetail(fid,'');
    render();
  });
  document.querySelectorAll('[data-nextstep-action]').forEach(el=>el.addEventListener('change',()=>{const fid=el.dataset.nextstepAction;answerDetails(currentEng())[`${fid}__action`]=el.value;syncNextStep(fid);render()}));
  document.querySelectorAll('[data-nextstep-other]').forEach(el=>el.addEventListener('input',()=>{const fid=el.dataset.nextstepOther;answerDetails(currentEng())[`${fid}__other`]=el.value;syncNextStep(fid)}));
  document.querySelectorAll('[data-date-es]').forEach(el=>{
    el.addEventListener('input',()=>el.setCustomValidity(''));
    el.addEventListener('change',()=>{
      const fid=el.dataset.dateEs,date=parseSpanishDate(el.value);
      if(date===null){
        el.setCustomValidity('Introduce una fecha válida con el formato dd/mm/aaaa.');
        el.reportValidity();return;
      }
      el.setCustomValidity('');el.value=date?formatDateEs(date):'';
      const native=document.querySelector('[data-date-es-native="'+fid+'"]');if(native)native.value=date;
      if(el.dataset.dateEsTarget==='nextstep'){
        answerDetails(currentEng())[fid+'__date']=date;syncNextStep(fid);
      }else setAnswer(fid,date);
    });
  });
  document.querySelectorAll('[data-date-es-open]').forEach(btn=>btn.onclick=()=>{
    const native=document.querySelector('[data-date-es-native="'+btn.dataset.dateEsOpen+'"]');
    if(!native)return;
    try{if(typeof native.showPicker==='function')native.showPicker();else native.click()}
    catch(_err){native.focus();native.click()}
  });
  document.querySelectorAll('[data-date-es-native]').forEach(native=>native.addEventListener('change',()=>{
    const visible=document.querySelector('[data-date-es="'+native.dataset.dateEsNative+'"]');
    if(visible){visible.value=native.value?formatDateEs(native.value):'';visible.dispatchEvent(new Event('change',{bubbles:true}))}
  }));

  const safeNumericValue=el=>{
    if(!el||String(el.value??'').trim()==='')return '';
    const native=Number(el.valueAsNumber);
    if(Number.isFinite(native))return native;
    const fallback=Number(String(el.value).replace(',','.'));
    return Number.isFinite(fallback)?fallback:null;
  };
  document.querySelectorAll('[data-sla-mode]').forEach(el=>el.addEventListener('change',()=>{
    const fid=el.dataset.slaMode,wrap=document.querySelector(`[data-sla-value-wrap="${fid}"]`);
    if(!wrap)return;
    const none=el.value==='NONE';
    wrap.hidden=none;
    if(none){
      const valueEl=document.querySelector(`[data-number-value="${fid}"]`);
      const unitEl=document.querySelector(`[data-number-unit="${fid}"]`);
      if(valueEl)valueEl.value='';
      if(unitEl)unitEl.value='';
    }
  }));
  document.querySelectorAll('[data-percent-count-unit]').forEach(el=>el.addEventListener('change',()=>{
    const fid=el.dataset.percentCountUnit,wrap=document.querySelector(`[data-count-period-wrap="${fid}"]`),period=document.querySelector(`[data-number-period="${fid}"]`);
    const count=el.value==='count';
    if(wrap)wrap.hidden=!count;
    if(!count&&period)period.value='';
  }));
  const numberFids=[...new Set([...document.querySelectorAll('[data-number-value],[data-number-unit],[data-number-period],[data-number-mode]')].map(x=>x.dataset.numberValue||x.dataset.numberUnit||x.dataset.numberPeriod||x.dataset.numberMode))];
  numberFids.forEach(fid=>{const sync=()=>{
    const valueEl=document.querySelector(`[data-number-value="${fid}"]`),value=safeNumericValue(valueEl),unit=document.querySelector(`[data-number-unit="${fid}"]`)?.value??'',rawPeriod=document.querySelector(`[data-number-period="${fid}"]`)?.value??'',period=unit==='percent'?'':rawPeriod,mode=document.querySelector(`[data-number-mode="${fid}"]`)?.value??'';
    if(value===null)return;
    if(fid==='DF021'){setAnswer(fid,value);return}
    if(value===''&&!mode){setAnswer(fid,'');return}
    const semanticEmpty=mode==='UNKNOWN'||mode==='NONE',normalizedValue=mode==='ZERO'?0:semanticEmpty?'':value,normalizedUnit=semanticEmpty?'':unit,normalizedPeriod=semanticEmpty?'':period;
    if(semanticEmpty&&valueEl)valueEl.value='';
    setAnswer(fid,{value:normalizedValue,unit:normalizedUnit,period:normalizedPeriod,mode});
  };document.querySelectorAll(`[data-number-value="${fid}"]`).forEach(el=>el.addEventListener('input',sync));document.querySelectorAll(`[data-number-unit="${fid}"],[data-number-period="${fid}"],[data-number-mode="${fid}"]`).forEach(el=>el.addEventListener('change',sync))});
  document.querySelectorAll('[data-set-unknown]').forEach(b=>b.onclick=()=>{const fid=b.dataset.setUnknown;setAnswer(fid,currentEng()?.answers?.[fid]==='UNKNOWN'?'':'UNKNOWN');render()});
  const pairFids=[...new Set([...document.querySelectorAll('[data-pair-field]')].map(x=>x.dataset.pairField))];pairFids.forEach(fid=>document.querySelectorAll(`[data-pair-field="${fid}"]`).forEach(el=>el.addEventListener('change',()=>{const p={};document.querySelectorAll(`[data-pair-field="${fid}"]`).forEach(x=>p[x.dataset.pairPart]=x.value);setAnswer(fid,p)})));
  document.querySelectorAll('[data-duplicate-signal-draft]').forEach(btn=>btn.onclick=()=>{
    const e=currentEng(),fid='DF051',to=btn.dataset.duplicateSignalDraft;
    if(!e||!to)return;
    const drafts=duplicateEntryDraftRows(e,fid,e.answers?.[fid]);
    const idx=drafts.findIndex(x=>String(x.to)===String(to)&&!duplicateEntryComplete(x));
    const suggested=duplicateEntrySuggestedDraft(e,to);
    if(idx<0)saveDuplicateEntryDraftRows(e,fid,[...drafts,suggested]);
    else{
      const existing=drafts[idx];
      const merged={...existing,data:existing.data||suggested.data,from:existing.from||suggested.from,to};
      if(JSON.stringify(merged)!==JSON.stringify(existing)){
        drafts[idx]=merged;saveDuplicateEntryDraftRows(e,fid,drafts);
      }
    }
    render();
  });
  document.querySelectorAll('[data-duplicate-add]').forEach(btn=>btn.onclick=()=>{const fid=btn.dataset.duplicateAdd,e=currentEng();if(!e)return;const drafts=duplicateEntryDraftRows(e,fid,e.answers?.[fid]);saveDuplicateEntryDraftRows(e,fid,[...drafts,{data:'',from:'',to:''}]);render()});
  document.querySelectorAll('[data-duplicate-part]').forEach(el=>el.addEventListener(el.tagName==='INPUT'?'input':'change',()=>{const e=currentEng(),fid='DF051',rows=duplicateEntryRows(e.answers?.[fid]),i=Number(el.dataset.duplicateIndex);if(!rows[i])return;rows[i]={...rows[i],[el.dataset.duplicatePart]:el.value};setAnswer(fid,rows)}));
  // [AUNEA-FE-PG05-DUPLICATE-UNDO-097] START — Restore confirmed DF051 to its governed draft owner without data loss.
  document.querySelectorAll('[data-duplicate-undo]').forEach(btn=>btn.onclick=()=>{
    const e=currentEng(),fid='DF051',rows=duplicateEntryRows(e.answers?.[fid]);
    const i=Number(btn.dataset.duplicateUndo);
    if(!e||!Number.isInteger(i)||i<0||i>=rows.length)return;
    const [restored]=rows.splice(i,1);
    const drafts=duplicateEntryDraftRows(e,fid,e.answers?.[fid]);
    setAnswer(fid,rows);
    saveDuplicateEntryDraftRows(e,fid,[...drafts,restored]);
    render();
  });
  // [AUNEA-FE-PG05-DUPLICATE-UNDO-097] END
  document.querySelectorAll('[data-duplicate-remove]').forEach(btn=>btn.onclick=()=>{const e=currentEng(),fid='DF051',rows=duplicateEntryRows(e.answers?.[fid]);rows.splice(Number(btn.dataset.duplicateRemove),1);setAnswer(fid,rows);render()});
  document.querySelectorAll('[data-duplicate-draft-part]').forEach(el=>el.addEventListener(el.tagName==='INPUT'?'input':'change',()=>{const e=currentEng(),fid='DF051';if(!e)return;const drafts=duplicateEntryDraftRows(e,fid,e.answers?.[fid]),i=Number(el.dataset.duplicateDraftIndex);if(!drafts[i])return;drafts[i]={...drafts[i],[el.dataset.duplicateDraftPart]:el.value};saveDuplicateEntryDraftRows(e,fid,drafts);const card=el.closest('[data-duplicate-draft-row]'),confirm=card?.querySelector('[data-duplicate-draft-confirm]');if(confirm)confirm.disabled=!duplicateEntryComplete(drafts[i])||String(drafts[i].from)===String(drafts[i].to);if(el.tagName!=='INPUT'){if(typeof __auneaPg05OpenFinding!=='undefined')__auneaPg05OpenFinding='DF051';render()}}));
  // Keep confirmation reachable as the user types, instead of leaving a stale disabled button.
  document.querySelectorAll('[data-duplicate-draft-confirm]').forEach(btn=>btn.onclick=()=>{const e=currentEng(),fid='DF051',drafts=duplicateEntryDraftRows(e,fid,e.answers?.[fid]),i=Number(btn.dataset.duplicateDraftConfirm),row=drafts[i];if(!duplicateEntryComplete(row)||String(row.from)===String(row.to))return toast('Selecciona dos pasos distintos para el origen y el destino.');const stepIds=new Set(activeSteps(e).map(x=>String(x.id)));if(!stepIds.has(String(row.from))||!stepIds.has(String(row.to)))return toast('Selecciona pasos activos para el origen y el destino.');const rows=duplicateEntryRows(e.answers?.[fid]);rows.push(row);drafts.splice(i,1);setAnswer(fid,rows);saveDuplicateEntryDraftRows(e,fid,drafts);render()});
  document.querySelectorAll('[data-duplicate-draft-remove]').forEach(btn=>btn.onclick=()=>{const e=currentEng(),fid='DF051',drafts=duplicateEntryDraftRows(e,fid,e.answers?.[fid]);drafts.splice(Number(btn.dataset.duplicateDraftRemove),1);setAnswer(fid,duplicateEntryRows(e.answers?.[fid]));saveDuplicateEntryDraftRows(e,fid,drafts);render()});
  document.querySelectorAll('[data-duplicate-confirm]').forEach(btn=>btn.onclick=()=>{const e=currentEng(),fid='DF051',rows=duplicateEntryRows(e.answers?.[fid]);rows.push({data:btn.dataset.duplicateData||'',dataKey:btn.dataset.duplicateDataKey||'',from:btn.dataset.duplicateFrom||'',to:btn.dataset.duplicateTo||''});setAnswer(fid,rows);render()});
  document.querySelectorAll('[data-duplicate-dismiss]').forEach(btn=>btn.onclick=()=>{const e=currentEng(),d=answerDetails(e),key='DF051__dismissed',items=new Set(normalizeArray(d[key]));items.add(btn.dataset.duplicateDismiss);d[key]=[...items];e.updatedAt=now();markDirty('Candidato de reintroducción descartado');render()});
  // DF054 actions depend on the current persisted selection: redraw only after change.
  document.querySelectorAll('[data-pg05-finding-editor="DF054"] [data-multi="DF054"]').forEach(el=>el.addEventListener('change',()=>{
    // The ordinary data-multi binding writes to the canonical DF054 answer first.
    if(typeof render==='function')render();
  }));
  document.querySelectorAll('[data-multi][data-exclusive]').forEach(el=>el.addEventListener('change',()=>{
    const fid=el.dataset.multi;
    if(el.checked)document.querySelectorAll(`[data-multi="${fid}"]`).forEach(other=>{if(other!==el)other.checked=false});
    setAnswer(fid,[...document.querySelectorAll(`[data-multi="${fid}"]:checked`)].map(x=>x.value));
  }));
  document.querySelectorAll('[data-multi]:not([data-exclusive])').forEach(el=>el.addEventListener('change',()=>{
    const fid=el.dataset.multi,exclusiveEl=document.querySelector(`[data-multi="${fid}"][data-exclusive]`);
    if(el.checked&&exclusiveEl&&exclusiveEl.checked){
      exclusiveEl.checked=false;
      setAnswer(fid,[...document.querySelectorAll(`[data-multi="${fid}"]:checked`)].map(x=>x.value));
    }
    if(fid==='DF055'){
      const hasSelection=!!document.querySelector('[data-multi="DF055"]:checked');
      if(!hasSelection){
        const e=currentEng(),d=answerDetails(e);delete d.DF055__steps;e.updatedAt=now();markDirty('Pasos afectados DF055 limpiados');
      }
      render();
    }
  }));
}
const __auneaBaseBindForms=bindForms;
bindForms=function(){__auneaBaseBindForms();bindCanonicalRenderer();};
// [AUNEA-FE-RENDERER-BIND-839] END
