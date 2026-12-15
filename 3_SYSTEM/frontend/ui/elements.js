// [AUNEA-FE-UI-ELEMENTS-010] START — Hoja única de elementos de campo (DS-020 FORM CONTROL)
// PURPOSE: Un solo sitio donde se define cada elemento de campo de AUNEA Internal. Las pantallas no construyen
//          campos propios: piden el elemento por su tipo, y el tipo sale del contrato de datos.
// SOURCE: CATALOGO_COMPONENTES_AUNEA DS-020; contracts/aunea-diagnostic.schema.json (copia en data/).
// INPUTS: definición del campo (del contrato o explícita), valor con la forma del contrato.
// OUTPUTS: HTML con las clases de la hoja de estilos (sección DS-020 de ui-system.css) y lectura del valor.
// SIDE_EFFECTS: listeners delegados del desplegable (uno para toda la aplicación).
// CHANGE_RISK: HIGH.
//
// Diez tipos de elemento. Cualquier campo de AUNEA es uno de ellos; lo que varía son sus opciones.
//   texto · texto_largo · numero · cantidad · fecha · eleccion · eleccion_multiple · referencia · tabla · calculado
// Opciones comunes: label, help, required, error, disabled, detail (texto que acompaña a la opción elegida),
// evidence (tipo de evidencia del dato), unknown (permite «No disponible»).
const UI_ELEMENT_TYPES = Object.freeze({
  texto: 'Texto corto', texto_largo: 'Texto largo', numero: 'Número', cantidad: 'Cantidad con unidad',
  fecha: 'Fecha', eleccion: 'Elección única', eleccion_multiple: 'Elección múltiple', referencia: 'Referencia',
  tabla: 'Tabla de filas', calculado: 'Calculado'
});
// Las cantidades del contrato y cómo se escriben. Un único elemento «cantidad» las cubre todas.
const UI_QUANTITIES = Object.freeze({
  Duration: {value: 'value', unit: {key: 'unit', options: [['MIN', 'min'], ['H', 'h'], ['D', 'días']]}},
  VolumePerPeriod: {value: 'value', prefix: 'casos', period: 'period'},
  Rate: {value: 'value', mode: {key: 'mode', options: [['PERCENT', '%'], ['COUNT', 'casos']]}, period: 'period', periodWhen: {mode: 'COUNT'}},
  MoneyPerPeriod: {value: 'eur', prefix: '€', period: 'period', mechanism: 'mechanism'}
});
const UI_SEGMENTED_MAX = 4;     // hasta 4 opciones se muestran como botones; más, como desplegable
const UI_SEARCH_MIN = 12;       // a partir de 12 opciones el desplegable lleva buscador

let uiCatalog = {contract: null, master: null};
function uiSetCatalog(contract, master){uiCatalog = {contract, master}}
function uiEsc(v){return String(v ?? '').replace(/[&<>"']/g, m => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[m]))}
function uiDef(name){return uiCatalog.contract?.$defs?.[name] || null}
function uiRefName(node){return node?.$ref ? node.$ref.split('/').pop() : null}

// ------------------------------------------------------------------ opciones
function uiOptionsFor(node){
  const branches = node?.anyOf || node?.oneOf;
  if(branches)return branches.flatMap(b => b.const !== undefined ? [{value: b.const, label: b.title || b.const}] : uiOptionsFor(b));
  const name = uiRefName(node) || uiRefName(node?.allOf?.[0]);
  const def = name ? uiDef(name) : node;
  if(def?.allOf?.length === 1 && !def.enum)return uiOptionsFor(def.allOf[0]);
  const values = def?.enum || [];
  const labels = (uiCatalog.master?.option_sets?.[name]?.options || []);
  return values.map(v => ({value: v, label: labels.find(o => String(o.value) === String(v))?.label || v}));
}
function uiPeriodOptions(){return uiOptionsFor({$ref: '#/$defs/OS_PERIOD'})}
function uiEvidenceOptions(){return uiOptionsFor({$ref: '#/$defs/OS_EVIDENCE_TYPE'})}

// ------------------------------------------------------------------ tipo de elemento desde el contrato
// Única regla para decidir el elemento de un campo. Ninguna pantalla decide por su cuenta.
// «Un valor o un caso especial» (oneOf con const): el caso especial no cambia el tipo, se ofrece como alternativa.
function uiSplitSpecials(node){
  const branches = node?.oneOf || node?.anyOf;
  if(!branches)return {main: node, specials: []};
  const specials = branches.filter(b => b.const !== undefined).map(b => ({value: b.const, label: b.title || b.const}));
  const rest = branches.filter(b => b.const === undefined);
  if(rest.length === 1)return {main: {...rest[0], 'x-field-id': node['x-field-id']}, specials};
  return {main: node, specials: []};          // varias listas: una sola elección con todas las opciones
}
function uiElementType(node){
  if(!node)return 'texto';
  if(node.readOnly)return 'calculado';
  if(node.allOf?.length === 1 && !node.properties)return uiElementType({...node.allOf[0], 'x-field-id': node['x-field-id']});
  const {main, specials} = uiSplitSpecials(node);
  if(specials.length)return uiElementType(main);
  if((node.anyOf || node.oneOf) && (node.anyOf || node.oneOf).every(b => b.const !== undefined || uiDef(uiRefName(b))?.enum))return 'eleccion';
  if(node['x-ref'])return 'referencia';
  const name = uiRefName(node);
  if(name && UI_QUANTITIES[name])return 'cantidad';
  if(name === 'PersonRef')return 'referencia';
  if(name){const d = uiDef(name); if(d?.enum)return 'eleccion'; return uiElementType(d)}
  if(node.enum || node.oneOf?.some(x => x.$ref))return 'eleccion';
  if(node.type === 'array'){
    const it = node.items || {};
    if(it['x-ref'] || uiRefName(it) === 'PersonRef')return 'referencia';
    if(uiRefName(it) && uiDef(uiRefName(it))?.enum)return 'eleccion_multiple';
    if(it.type === 'object' && it.properties?.code && Object.keys(it.properties).every(k => ['code', 'detail', 'rank'].includes(k)))return 'eleccion_multiple';
    return 'tabla';
  }
  if(node.type === 'object' && node.properties?.code && Object.keys(node.properties).every(k => ['code', 'detail'].includes(k)))return 'eleccion';
  if(node.type === 'object' && node.properties)return 'tabla';                     // grupo: una sola fila fija
  if(['number', 'integer'].includes(node.type))return 'numero';
  if(node.format === 'date' || node.format === 'date-time')return 'fecha';
  if(node.type === 'string' || (Array.isArray(node.type) && node.type.includes('string')))return (node.maxLength || 0) > 300 ? 'texto_largo' : 'texto';
  return 'texto';
}

// Especificación del elemento para un campo del contrato: «Process.volume», «Step.tool»…
// `refs` da las listas de las referencias: {steps:[{value,label}], frictions:[…], contacts:[…]}.
// «Root.constraints» es un campo de primer nivel del documento (no está dentro de ninguna sección).
function uiSpecFor(path, extra = {}, refs = {}){
  const [defName, prop] = path.split('.');
  const def = defName === 'Root' ? uiCatalog.contract : uiDef(defName), node = def?.properties?.[prop];
  if(!node)throw new Error(`Campo desconocido en el contrato: ${path}`);
  const fid = node['x-field-id'] || uiDef(uiRefName(node.items))?.['x-field-id'];        // o el de la lista de objetos que contiene
  const masterField = fid ? (uiCatalog.master?.fields || []).find(f => f.Field_ID === fid.split('+')[0]) : null;
  const base = def.readOnly ? {type: 'calculado', node} : uiSpecFromNode(node, refs);     // Derived y Baseline: solo lectura
  return {...base, id: path, fid, required: (def.required || []).includes(prop),
    label: masterField?.Pregunta_o_etiqueta_ES || node.title || node.description || prop,
    help: masterField?.Ejemplo_ES ? `Ejemplo: ${masterField.Ejemplo_ES}` : '', ...extra};
}
function uiSpecFromNode(original, refs = {}){
  const type = uiElementType(original), split = type === 'eleccion' ? {main: original, specials: []} : uiSplitSpecials(original);
  const node = split.main, spec = {type, node};
  if(split.specials.length)spec.specials = split.specials;
  if(type === 'eleccion'){
    const codeNode = node.properties?.code || node;
    spec.options = uiOptionsFor(codeNode.oneOf ? codeNode.oneOf[0] : codeNode);
    spec.detail = !!node.properties?.detail;
  }
  if(type === 'eleccion_multiple'){
    const it = node.items;
    spec.options = uiOptionsFor(it.properties?.code || it);
    spec.detail = !!it.properties?.detail;
    spec.objects = it.type === 'object';
    spec.max = node.maxItems;
    spec.ordered = !!it.properties?.rank;                    // se marca en orden de importancia
  }
  if(type === 'cantidad'){spec.quantity = uiRefName(node); spec.evidence = !!uiDef(spec.quantity)?.properties?.evidence}
  if(type === 'referencia'){
    spec.source = node['x-ref'] || node.items?.['x-ref'] || 'contacts';
    spec.multiple = node.type === 'array';
    spec.ordered = !!node['x-ordered'];
    spec.max = node.maxItems;
    spec.items = refs[spec.source] || [];
    if(uiRefName(node) === 'PersonRef')spec.source = 'contacts';
  }
  if(type === 'tabla'){
    spec.single = node.type === 'object';
    const raw = spec.single ? node : node.items, item = uiDef(uiRefName(raw)) || raw, props = item?.properties || {};
    spec.columns = Object.entries(props).map(([key, n]) => ({...uiSpecFromNode(n, refs), key, required: (item.required || []).includes(key),
      label: n.title || n.description || key}));
    // Columna cuyas opciones dependen de otra (if/then del contrato): «Opción» según el «Tipo» de la fila.
    for(const rule of item?.allOf || []){
      const [[srcKey, cond]] = Object.entries(rule.if?.properties || {x: {}});
      for(const [key, n] of Object.entries(rule.then?.properties || {})){
        const col = spec.columns.find(c => c.key === key);
        if(!col || cond?.const === undefined)continue;
        Object.assign(col, {type: 'eleccion', detail: false, dependsOn: srcKey, cases: {...col.cases, [cond.const]: uiOptionsFor(n)}});
        col.options = col.cases[cond.const];
        spec.groupBy = srcKey; spec.groupOption = key;     // se puede presentar agrupada por la columna de la que depende
      }
    }
  }
  return spec;
}

// ------------------------------------------------------------------ piezas
// Desplegable único de AUNEA (el mismo en CRM, sesión y modales).
function auneaSelectControl(id, opts, val, {extra = '', placeholder = 'Selecciona…', searchable = false} = {}){
  const normalized = (opts || []).map(x => ({value: String(x.value ?? ''), label: String(x.label ?? x.value ?? '')}));
  const selected = normalized.find(x => x.value === String(val ?? '')), shown = selected?.label || placeholder;
  return `<div class="canonical-aunea-select"><input type="hidden" id="${uiEsc(id)}" value="${uiEsc(val ?? '')}" ${extra}><details class="aunea-select" data-aunea-select="${uiEsc(id)}"><summary><span>${uiEsc(shown)}</span><i aria-hidden="true"></i></summary><div class="aunea-select-menu" role="listbox">${searchable ? `<div class="aunea-select-search"><input type="search" data-aunea-select-search="${uiEsc(id)}" placeholder="Buscar…"></div>` : ''}${normalized.map(o => `<button type="button" role="option" class="${o.value === String(val ?? '') ? 'selected' : ''}" data-aunea-select-option="${uiEsc(id)}" data-value="${uiEsc(o.value)}" data-label="${uiEsc(o.label)}">${uiEsc(o.label)}</button>`).join('')}</div></details></div>`;
}
function uiSelect(id, options, value, {part = 'value', placeholder} = {}){
  return auneaSelectControl(`${id}__${part}`, options, value, {extra: `data-el-part="${part}"`, placeholder, searchable: options.length >= UI_SEARCH_MIN});
}
function uiSegmented(id, options, value, part = 'value'){
  return `<div class="segmented" role="radiogroup">${options.map(o => `<button type="button" class="segment${String(value) === String(o.value) ? ' active' : ''}" role="radio" aria-checked="${String(value) === String(o.value)}" data-el-part="${part}" data-el-segment="${uiEsc(o.value)}">${uiEsc(o.label)}</button>`).join('')}</div>`;
}
function uiInput(id, value, {part = 'value', type = 'text', placeholder = '', min} = {}){
  return `<input type="${type}" id="${uiEsc(id)}__${part}" data-el-part="${part}" value="${uiEsc(value ?? '')}"${placeholder ? ` placeholder="${uiEsc(placeholder)}"` : ''}${min !== undefined ? ` min="${min}" step="any"` : ''}>`;
}

// Lo opcional no ocupa sitio: un enlace lo despliega. Si ya tiene valor, se ve.
function uiReveal(label, inner, open){
  return open ? inner : `<button type="button" class="el-link" data-el-reveal>${uiEsc(label)}</button><div class="el-revealed" hidden>${inner}</div>`;
}
// Evidencia del dato: una etiqueta pequeña que se cambia con un clic; no se rellena por defecto.
function uiEvidenceCompact(id, value, part = 'evidence'){
  const label = uiEvidenceOptions().find(o => String(o.value) === String(value ?? ''))?.label || 'sin indicar';
  return `<div class="el-evidence">${uiReveal(`Evidencia: ${label}`, `<span class="unit-label">Evidencia</span>${uiSelect(id, uiEvidenceOptions(), value, {part, placeholder: 'Tipo de evidencia'})}`, false)}</div>`;
}
function uiDetailInput(id, part, value, other){
  const input = `<div class="detail-wrap">${uiInput(id, value, {part, placeholder: other ? 'Especifica cuál' : 'Detalle'})}</div>`;
  return uiReveal('+ añadir detalle', input, !!value || other);
}
function uiRanks(s, v){
  const list = (v || []).map(x => (x && typeof x === 'object') ? x : {code: x});
  const sorted = s.ordered && list.some(x => x.rank !== undefined) ? [...list].sort((a, b) => (a.rank ?? 99) - (b.rank ?? 99)) : list;
  return new Map(sorted.map((x, i) => [String(x.code ?? x.contact_id), {...x, rank: i + 1}]));
}
// Una restricción por fila se presenta agrupada por tipo solo si no se pierde nada: dentro de cada tipo, el mismo
// detalle y la misma evidencia en todas sus filas (lo habitual). Si no, se muestra la tabla completa.
function uiGroupable(s, rows){
  if(!s.groupBy || s.columns.some(c => ![s.groupBy, s.groupOption, 'detail', 'evidence'].includes(c.key)))return false;
  const by = new Map(), bare = new Map();
  for(const r of rows || []){
    // Un tipo sin opción junto a otras filas del mismo tipo con opción no se puede representar agrupado.
    const k = r[s.groupBy], sig = JSON.stringify([r.detail ?? null, r.evidence ?? null]), noOpt = r[s.groupOption] === undefined;
    if(bare.has(k) && (bare.get(k) || noOpt))return false;
    bare.set(k, noOpt);
    if(by.has(k) && by.get(k) !== sig)return false;
    by.set(k, sig);
  }
  return true;
}

// ------------------------------------------------------------------ controles por tipo
const UI_CONTROLS = {
  texto: (s, v) => uiInput(s.id, v, {placeholder: s.placeholder || ''}),
  texto_largo: (s, v) => `<textarea id="${uiEsc(s.id)}__value" data-el-part="value" rows="3">${uiEsc(v ?? '')}</textarea>`,
  numero: (s, v) => `<div class="compound-control">${uiInput(s.id, v, {type: 'number', min: 0})}${s.unitLabel ? `<span class="unit-label">${uiEsc(s.unitLabel)}</span>` : ''}</div>`,
  fecha: (s, v) => uiInput(s.id, (v || '').slice(0, 10), {type: 'date'}),
  cantidad: (s, v) => {
    const q = UI_QUANTITIES[s.quantity], val = v || {};
    const parts = [uiInput(s.id, val[q.value], {type: 'number', min: 0, placeholder: 'Valor'})];
    if(q.prefix)parts.push(`<span class="unit-label">${uiEsc(q.prefix)}</span>`);
    if(q.unit)parts.push(uiSelect(s.id, q.unit.options.map(([value, label]) => ({value, label})), val[q.unit.key], {part: q.unit.key, placeholder: 'Unidad'}));
    if(q.mode)parts.push(uiSegmented(s.id, q.mode.options.map(([value, label]) => ({value, label})), val[q.mode.key] || q.mode.options[0][0], q.mode.key));
    if(q.period){
      const hidden = q.periodWhen && (val.mode || 'PERCENT') !== q.periodWhen.mode;
      parts.push(`<span class="el-period"${hidden ? ' hidden' : ''}><span class="unit-label">por</span>${uiSelect(s.id, uiPeriodOptions(), val[q.period], {part: q.period, placeholder: 'Periodo'})}</span>`);
    }
    let html = `<div class="compound-control">${parts.join('')}</div>`;
    if(q.mechanism)html += `<div class="detail-wrap">${uiInput(s.id, val.mechanism, {part: 'mechanism', placeholder: 'Mecanismo: por qué se pierde este dinero'})}</div>`;
    return html;
  },
  eleccion: (s, v) => {
    const code = (v && typeof v === 'object') ? v.code : v, detail = (v && typeof v === 'object') ? v.detail : '';
    const control = s.options.length <= UI_SEGMENTED_MAX ? uiSegmented(s.id, s.options, code) : uiSelect(s.id, s.options, code);
    return control + (s.detail ? uiDetailInput(s.id, 'detail', detail, String(code) === 'OTHER') : '');
  },
  eleccion_multiple: (s, v) => {
    const chosen = uiRanks(s, v);
    const chips = s.options.map(o => {
      const c = chosen.get(String(o.value)), cid = `${s.id}__opt_${o.value}`;
      const rank = s.ordered && c ? `<span class="el-rank">${c.rank}</span>` : '';
      return `<div class="choice"><input type="checkbox" id="${uiEsc(cid)}" data-el-part="value" value="${uiEsc(o.value)}"${c ? ` checked${s.ordered ? ` data-el-rank="${c.rank}"` : ''}` : ''}><label for="${uiEsc(cid)}">${rank}${uiEsc(o.label)}</label></div>`;
    }).join('');
    const picked = s.options.filter(o => chosen.has(String(o.value)));
    const wrap = o => `<div class="detail-wrap el-option-detail"><span class="unit-label">${uiEsc(o.label)}</span>${uiInput(s.id, chosen.get(String(o.value)).detail, {part: `detail__${o.value}`, placeholder: String(o.value) === 'OTHER' ? 'Especifica cuál' : 'Detalle'})}</div>`;
    // Los detalles con valor (o «Otro») se ven; los demás, tras un único «+ añadir detalle».
    const shown = picked.filter(o => chosen.get(String(o.value)).detail || String(o.value) === 'OTHER'), folded = picked.filter(o => !shown.includes(o));
    const details = s.detail ? shown.map(wrap).join('') + (folded.length ? uiReveal('+ añadir detalle', folded.map(wrap).join(''), false) : '') : '';
    const hint = [s.ordered ? 'Marca en orden de importancia.' : '', s.max ? `Máximo ${s.max}.` : ''].filter(Boolean).join(' ');
    return `<div class="choice-grid${s.ordered ? ' el-ordered' : ''}"${s.ordered ? ' data-el-ordered' : ''}${s.max ? ` data-el-max="${s.max}"` : ''}>${chips}</div>${details}${hint ? `<div class="field-help">${uiEsc(hint)}</div>` : ''}`;
  },
  referencia: (s, v) => {
    const opts = s.items || [];
    if(s.multiple)return UI_CONTROLS.eleccion_multiple({...s, options: opts, detail: false}, (v || []).map(x => (x && typeof x === 'object') ? x.contact_id : x));
    const isPerson = s.source === 'contacts';
    const val = isPerson && v && typeof v === 'object' ? (v.contact_id || (v.role ? '__ROLE__' : '')) : v;
    const list = isPerson ? [...opts, {value: '__ROLE__', label: 'Aún no hay contacto: indicar solo el rol'}] : opts;
    return uiSelect(s.id, list, val, {placeholder: opts.length ? 'Selecciona…' : 'Sin elementos todavía'})
      + (isPerson ? `<div class="detail-wrap"${val === '__ROLE__' ? '' : ' hidden'}>${uiInput(s.id, v?.role, {part: 'role', placeholder: 'Rol (p. ej. Responsable de cuentas a pagar)'})}</div>` : '');
  },
  tabla: (s, v) => {
    const cell = (c, id, val, row = {}) => {
      if(!c.dependsOn)return `<div class="el el-${c.type}" data-el="${uiEsc(id)}" data-el-type="${c.type}">${UI_CONTROLS[c.type]({...c, id}, val)}</div>`;
      const options = c.cases[row[c.dependsOn]];
      const control = options ? UI_CONTROLS.eleccion({...c, id, options}, val) : `<div class="field-help">${uiEsc(row[c.dependsOn] ? 'Sin opciones para este tipo: usa el detalle.' : 'Elige antes la columna anterior.')}</div>`;
      return `<div class="el el-eleccion" data-el="${uiEsc(id)}" data-el-type="eleccion" data-el-depends="${uiEsc(c.dependsOn)}">${control}</div>`;
    };
    if(!s.single && uiGroupable(s, v))return UI_CONTROLS.agrupada(s, v);
    if(s.single)return `<div class="form-grid el-group" data-el-row="0">${s.columns.map(c => `<div class="field"><label>${uiEsc(c.label)}${c.required ? '<span class="required-mark">*</span>' : ''}</label>${cell(c, `${s.id}__0__${c.key}`, (v || {})[c.key])}</div>`).join('')}</div>`;
    const rows = Array.isArray(v) ? v : [];
    const cols = s.columns || [];
    const head = cols.map(c => `<th>${uiEsc(c.label)}</th>`).join('');
    const body = rows.map((row, i) => `<tr data-el-row="${i}">${cols.map(c => `<td>${cell(c, `${s.id}__${i}__${c.key}`, row[c.key], row)}</td>`).join('')}<td><button type="button" class="btn btn-small btn-outline" data-el-remove-row aria-label="Quitar fila">Quitar</button></td></tr>`).join('');
    // Plantilla de fila vacía: «Añadir fila» la copia con el siguiente número, sin código propio de la pantalla.
    const template = `<template data-el-row-template><tr data-el-row="__N__">${cols.map(c => `<td>${cell(c, `${s.id}__${'__N__'}__${c.key}`, undefined)}</td>`).join('')}<td><button type="button" class="btn btn-small btn-outline" data-el-remove-row aria-label="Quitar fila">Quitar</button></td></tr></template>`;
    // Una plantilla por cada caso de las columnas dependientes: al cambiar el «Tipo», la celda se sustituye por la de su caso.
    const cases = cols.filter(c => c.dependsOn).flatMap(c => ['', ...Object.keys(c.cases)].map(k =>
      `<template data-el-case-for="${uiEsc(c.key)}" data-el-case="${uiEsc(k)}">${cell(c, `${s.id}__${'__N__'}__${c.key}`, undefined, {[c.dependsOn]: k || undefined})}</template>`)).join('');
    return `<table class="el-table"><thead><tr>${head}<th></th></tr></thead><tbody>${body}</tbody></table>${rows.length ? '' : '<div class="field-help el-empty">Sin filas.</div>'}${template}${cases}<button type="button" class="btn btn-small" data-el-add-row>${uiEsc(s.addLabel || 'Añadir fila')}</button>`;
  },
  // Tabla con columna dependiente presentada por grupos: se marcan los tipos y, dentro de cada uno, sus opciones.
  agrupada: (s, v) => {
    const typeCol = s.columns.find(c => c.key === s.groupBy), optCol = s.columns.find(c => c.key === s.groupOption);
    const rows = Array.isArray(v) ? v : [], by = new Map();
    rows.forEach(r => {if(!by.has(r[s.groupBy]))by.set(r[s.groupBy], []); by.get(r[s.groupBy]).push(r)});
    const chips = typeCol.options.map(o => {
      const cid = `${s.id}__grp_${o.value}`;
      return `<div class="choice"><input type="checkbox" id="${uiEsc(cid)}" data-el-part="group" value="${uiEsc(o.value)}"${by.has(o.value) ? ' checked' : ''}><label for="${uiEsc(cid)}">${uiEsc(o.label)}</label></div>`;
    }).join('');
    const blocks = typeCol.options.filter(o => by.has(o.value)).map(o => {
      const list = by.get(o.value), options = optCol.cases[o.value] || [], picked = new Set(list.map(r => String(r[s.groupOption] ?? '')));
      const opts = options.length ? `<div class="choice-grid">${options.map(x => {
        const cid = `${s.id}__${o.value}__opt_${x.value}`;
        return `<div class="choice"><input type="checkbox" id="${uiEsc(cid)}" data-el-part="opt__${uiEsc(o.value)}" value="${uiEsc(x.value)}"${picked.has(String(x.value)) ? ' checked' : ''}><label for="${uiEsc(cid)}">${uiEsc(x.label)}</label></div>`}).join('')}</div>` : '';
      return `<div class="el-group-block" data-el-group="${uiEsc(o.value)}"><div class="el-group-title">${uiEsc(o.label)}</div>${opts}`
        + `<div class="el-group-extra">${uiDetailInput(s.id, `detail__${o.value}`, list[0].detail, false)}${uiEvidenceCompact(s.id, list[0].evidence, `evidence__${o.value}`)}</div></div>`;
    }).join('');
    return `<div class="choice-grid">${chips}</div>${blocks}`;
  },
  calculado: (s, v) => {
    const empty = v === undefined || v === null || v === '' || (Array.isArray(v) && !v.length);
    const shown = empty ? 'Se calcula al completar los datos de los que depende.' : Array.isArray(v) ? v.map(x => uiEsc(typeof x === 'object' ? (x.label || JSON.stringify(x)) : x)).join(' · ') : uiEsc(typeof v === 'object' ? JSON.stringify(v) : v);
    return `<div class="readonly-box"><span class="el-badge">Calculado</span> ${shown}</div>`;
  }
};

// ------------------------------------------------------------------ el elemento completo
// Etiqueta, obligatoriedad, control, ayuda, evidencia, «No disponible» y error: siempre en el mismo orden.
function uiField(spec, value){
  if(!UI_CONTROLS[spec.type])throw new Error(`Tipo de elemento desconocido: ${spec.type}`);
  const specials = [...(spec.specials || []), ...(spec.unknown ? [{value: 'UNKNOWN', label: 'No disponible'}] : [])];
  const special = specials.find(x => x.value === value);
  const unknown = !!special;
  const cls = ['field', 'el', `el-${spec.type}`, spec.full || ['texto_largo', 'tabla', 'eleccion_multiple'].includes(spec.type) ? 'full' : '', spec.error ? 'field-pending' : '', spec.disabled ? 'el-disabled' : '', unknown ? 'el-unknown' : ''].filter(Boolean).join(' ');
  // El ejemplo, las aclaraciones y el código del campo van en la ayuda «?»; debajo del control solo los hallazgos.
  const notes = (spec.notes || []).filter(n => n.text), aside = notes.filter(n => n.key === 'clarification'), findings = notes.filter(n => n.key !== 'clarification');
  const popId = `help_${String(spec.id).replace(/[^a-zA-Z0-9_-]/g, '_')}`;
  const helpBody = [spec.help ? `<div>${uiEsc(spec.help)}</div>` : '', ...aside.map(n => `<div>${uiEsc(n.text)}</div>`), spec.fid ? `<div class="internal-only">Código: ${uiEsc(spec.fid)}</div>` : ''].join('');
  const helpIcon = helpBody ? `<button type="button" class="help-icon" data-help-toggle="${uiEsc(popId)}" aria-expanded="false" aria-controls="${uiEsc(popId)}" title="Ayuda">?</button><div class="help-popover" id="${uiEsc(popId)}" role="tooltip">${helpBody}</div>` : '';
  const label = `<label${['texto', 'texto_largo', 'numero', 'fecha'].includes(spec.type) ? ` for="${uiEsc(spec.id)}__value"` : ''}>${uiEsc(spec.label)}${spec.required ? '<span class="required-mark" title="Campo obligatorio" aria-label="Campo obligatorio">*</span>' : ''}${spec.fid ? `<span class="canonical-id">${uiEsc(spec.fid)}</span>` : ''}${helpIcon}</label>`;
  const evidence = spec.evidence ? uiEvidenceCompact(spec.id, value?.evidence) : '';
  const control = `<div class="el-control"${special ? ' hidden' : ''}>${UI_CONTROLS[spec.type](spec, special ? undefined : value)}${evidence}</div>`
    + specials.map(x => `<div class="readonly-box el-special" data-el-special="${uiEsc(x.value)}"${special === x ? '' : ' hidden'}>${uiEsc(x.label)}</div>`).join('');
  const unknownBtn = specials.length ? `<div class="el-specials">${specials.map(x => `<button type="button" class="btn btn-small btn-outline el-unknown-toggle${special === x ? ' active' : ''}" data-el-special-toggle="${uiEsc(x.value)}" aria-pressed="${special === x}">${uiEsc(x.label)}</button>`).join('')}</div>` : '';
  const help = findings.map(n => `<div class="field-help clarification-note" data-el-note="${uiEsc(n.key)}">${uiEsc(n.text)}</div>`).join('');
  const error = spec.error ? `<div class="el-error" role="alert">${uiEsc(spec.error)}</div>` : '';
  return `<div class="${cls}" data-el="${uiEsc(spec.id)}" data-el-type="${spec.type}"${spec.fid ? ` data-field="${uiEsc(String(spec.fid).replace('+', ' '))}"` : ''}${spec.disabled ? ' aria-disabled="true"' : ''}>${label}${control}${unknownBtn}${help}${error}</div>`;
}

// ------------------------------------------------------------------ lectura del valor (forma del contrato)
function uiReadField(root, spec){
  const box = root.querySelector(`[data-el="${String(spec.id).replace(/["\\]/g, '\\$&')}"]`);
  if(!box)return undefined;
  const active = box.querySelector(':scope > .el-special:not([hidden])');
  if(active)return active.dataset.elSpecial;
  const part = name => box.querySelector(`[data-el-part="${name}"]:not([type=checkbox]):not(.segment)`)?.value ?? '';
  const seg = name => box.querySelector(`.segment.active[data-el-part="${name}"]`)?.dataset.elSegment ?? '';
  const num = x => x === '' ? undefined : Number(x);
  const clean = o => Object.fromEntries(Object.entries(o).filter(([, x]) => x !== undefined && x !== ''));
  switch(spec.type){
    case 'texto': case 'texto_largo': case 'fecha': return part('value') || undefined;
    case 'numero': return num(part('value'));
    case 'cantidad': {
      const q = UI_QUANTITIES[spec.quantity];
      const out = {[q.value]: num(part('value'))};
      if(q.unit)out[q.unit.key] = part(q.unit.key);
      if(q.mode)out[q.mode.key] = seg(q.mode.key) || q.mode.options[0][0];
      if(q.period && !(q.periodWhen && out.mode !== q.periodWhen.mode))out[q.period] = part(q.period);
      if(q.mechanism)out.mechanism = part('mechanism');
      if(spec.evidence)out.evidence = part('evidence');
      const r = clean(out);
      return r[q.value] === undefined ? undefined : r;
    }
    case 'eleccion': {
      const code = spec.options.length <= UI_SEGMENTED_MAX ? seg('value') : part('value');
      if(!code)return undefined;
      return spec.detail ? clean({code, detail: part('detail')}) : code;
    }
    case 'eleccion_multiple': case 'referencia': {
      if(spec.type === 'referencia' && !spec.multiple){
        const v = part('value');
        if(spec.source !== 'contacts')return v || undefined;
        return v === '__ROLE__' ? clean({role: part('role')}) : (v ? {contact_id: v} : undefined);
      }
      const checked = [...box.querySelectorAll('input[type=checkbox][data-el-part="value"]:checked')];
      if(spec.ordered)checked.sort((a, b) => (Number(a.dataset.elRank) || 99) - (Number(b.dataset.elRank) || 99));
      const codes = checked.map(x => x.value);
      if(!codes.length)return undefined;              // nada marcado = sin dato (no una lista vacía)
      if(spec.type === 'referencia')return spec.source === 'contacts' ? codes.map(contact_id => ({contact_id})) : codes;
      return spec.detail || spec.objects ? codes.map((code, i) => clean({code, rank: spec.ordered ? i + 1 : undefined, detail: part(`detail__${code}`)})) : codes;
    }
    case 'tabla': {
      if(box.querySelector('[data-el-part="group"]')){
        const out = [];
        for(const g of box.querySelectorAll('input[type=checkbox][data-el-part="group"]:checked')){
          const type = g.value, common = {detail: part(`detail__${type}`), evidence: part(`evidence__${type}`)};
          const opts = [...box.querySelectorAll(`input[type=checkbox][data-el-part="opt__${type}"]:checked`)].map(x => x.value);
          (opts.length ? opts : [undefined]).forEach(option => out.push(clean({[spec.groupBy]: type, [spec.groupOption]: option, ...common})));
        }
        return out;
      }
      const rows = [...box.querySelectorAll('[data-el-row]')].map(tr => {
        const row = {};
        for(const c of spec.columns){
          const options = c.dependsOn ? c.cases[row[c.dependsOn]] || [] : c.options;
          const v = uiReadField(tr, {...c, options, id: `${spec.id}__${tr.dataset.elRow}__${c.key}`});
          if(v !== undefined)row[c.key] = v;
        }
        return row;
      });
      return spec.single ? (Object.keys(rows[0] || {}).length ? rows[0] : undefined) : rows;
    }
    default: return undefined;
  }
}

// ------------------------------------------------------------------ comportamiento común (delegado, una vez)
if(typeof document !== 'undefined' && typeof document.addEventListener === 'function' && !document.__auneaElementsBound){
  document.__auneaElementsBound = true;
  // Si cambia una columna de la que depende otra de la misma fila, esa celda se cambia por la plantilla de su caso.
  const refreshDependents = input => {
    const cellBox = input.closest('[data-el]'), tr = input.closest('tr[data-el-row]');
    if(!cellBox || !tr)return;
    const key = cellBox.dataset.el.split('__').pop(), table = tr.closest('[data-el-type="tabla"]');
    tr.querySelectorAll(`[data-el-depends="${key}"]`).forEach(dep => {
      const depKey = dep.dataset.el.split('__').pop();
      const value = input.dataset.elSegment ?? input.value;
      const tpl = [...table.querySelectorAll(`template[data-el-case-for="${depKey}"]`)].find(t => t.dataset.elCase === value)
        || table.querySelector(`template[data-el-case-for="${depKey}"][data-el-case=""]`);
      if(tpl)dep.outerHTML = tpl.innerHTML.replaceAll('__N__', tr.dataset.elRow);
    });
  };
  const changed = el => {refreshDependents(el); el.dispatchEvent(new Event('change', {bubbles: true}))};
  document.addEventListener('click', ev => {
    const option = ev.target.closest?.('[data-aunea-select-option]');
    if(option){
      ev.preventDefault(); ev.stopPropagation();
      const input = document.getElementById(option.dataset.auneaSelectOption), box = option.closest('details.aunea-select');
      if(input){
        input.value = option.dataset.value || '';
        box?.querySelectorAll('[data-aunea-select-option]').forEach(x => x.classList.toggle('selected', x === option));
        const label = box?.querySelector('summary span'); if(label)label.textContent = option.dataset.label || option.textContent || '';
        if(box)box.open = false;
        const role = input.closest('[data-el]')?.querySelector('[data-el-part="role"]')?.closest('.detail-wrap');
        if(role)role.hidden = input.value !== '__ROLE__';
        changed(input);
      }
      return;
    }
    const reveal = ev.target.closest?.('[data-el-reveal]');
    if(reveal){
      const next = reveal.nextElementSibling; reveal.hidden = true;
      if(next){next.hidden = false; next.querySelector('input,textarea,summary')?.focus?.()}
      return;
    }
    const toggle = ev.target.closest?.('[data-el-special-toggle]');
    if(toggle){
      const box = toggle.closest('[data-el]'), on = !toggle.classList.contains('active');
      box.querySelectorAll(':scope > .el-specials [data-el-special-toggle]').forEach(b => {const me = on && b === toggle; b.classList.toggle('active', me); b.setAttribute('aria-pressed', String(me))});
      box.querySelectorAll(':scope > .el-special').forEach(x => {x.hidden = !(on && x.dataset.elSpecial === toggle.dataset.elSpecialToggle)});
      box.querySelector(':scope > .el-control').hidden = on;
      box.classList.toggle('el-unknown', on);
      changed(toggle);
      return;
    }
    const add = ev.target.closest?.('[data-el-add-row]');
    if(add){
      const box = add.closest('[data-el]'), tbody = box.querySelector('.el-table tbody'), tpl = box.querySelector(':scope [data-el-row-template]');
      const next = Math.max(-1, ...[...tbody.children].map(tr => Number(tr.dataset.elRow))) + 1;
      tbody.insertAdjacentHTML('beforeend', tpl.innerHTML.replaceAll('__N__', String(next)));
      box.querySelector(':scope .el-empty')?.remove();
      changed(add);
      return;
    }
    const remove = ev.target.closest?.('[data-el-remove-row]');
    if(remove){const tr = remove.closest('tr'), box = tr.closest('[data-el]'); tr.remove(); changed(box); return}
    const seg = ev.target.closest?.('.el .segment');
    if(seg){
      seg.parentElement.querySelectorAll('.segment').forEach(b => {const on = b === seg; b.classList.toggle('active', on); b.setAttribute('aria-checked', String(on))});
      const period = seg.closest('[data-el-type="cantidad"]')?.querySelector('.el-period');
      if(period && seg.dataset.elPart === 'mode')period.hidden = seg.dataset.elSegment !== 'COUNT';
      changed(seg);
      return;
    }
    if(!ev.target.closest?.('details.aunea-select'))document.querySelectorAll('details.aunea-select[open]').forEach(box => box.open = false);
  });
  document.addEventListener('change', ev => {
    const cb = ev.target, grid = cb?.closest?.('[data-el-ordered]');
    if(!grid || cb.type !== 'checkbox')return;
    const on = [...grid.querySelectorAll('input[type=checkbox]:checked')], max = Number(grid.dataset.elMax) || 0;
    if(cb.checked && max && on.length > max){cb.checked = false; ev.stopImmediatePropagation(); return}
    if(cb.checked)cb.dataset.elRank = String(Math.max(0, ...on.filter(x => x !== cb).map(x => Number(x.dataset.elRank) || 0)) + 1);
    else delete cb.dataset.elRank;
    on.filter(x => x.checked).sort((a, b) => Number(a.dataset.elRank) - Number(b.dataset.elRank)).forEach((x, i) => {x.dataset.elRank = String(i + 1)});
  }, true);
  document.addEventListener('input', ev => {
    const search = ev.target.closest?.('[data-aunea-select-search]');
    if(!search)return;
    const box = search.closest('details.aunea-select'), term = search.value.trim().toLocaleLowerCase('es');
    box?.querySelectorAll('[data-aunea-select-option]').forEach(btn => {btn.hidden = !!term && !String(btn.dataset.label || btn.textContent || '').toLocaleLowerCase('es').includes(term)});
  });
  document.addEventListener('toggle', ev => {
    const box = ev.target?.matches?.('details.aunea-select') ? ev.target : null;
    if(!box || !box.open)return;
    document.querySelectorAll('details.aunea-select[open]').forEach(other => {if(other !== box)other.open = false});
    const search = box.querySelector('[data-aunea-select-search]');
    if(search){search.value = ''; box.querySelectorAll('[data-aunea-select-option]').forEach(btn => btn.hidden = false); setTimeout(() => search.focus(), 0)}
  }, true);
  document.addEventListener('keydown', ev => {if(ev.key === 'Escape')document.querySelectorAll('details.aunea-select[open]').forEach(box => box.open = false)});
}
// [AUNEA-FE-UI-ELEMENTS-010] END
