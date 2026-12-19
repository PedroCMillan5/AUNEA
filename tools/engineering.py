# [AUNEA-GOV-ENGINEERING-795] START — Medición del alcance efectivo y regresiones.
# PURPOSE: Distinguir deuda, controles parciales y aceptación completa.
# SOURCE: Fase 0 v1.0 REVIEW, apartados 0.1–0.6.
# INPUTS: Fuentes, inventario y reserva de identidades. OUTPUTS: Informe y código de salida.
# SIDE_EFFECTS: Lectura local y análisis de sintaxis en Node. CHANGE_RISK: HIGH.
import argparse
import ast
import collections
import graphlib
import hashlib
import io
import json
from pathlib import Path
import re
import subprocess
import tokenize

ROOT = Path(__file__).resolve().parents[1]
CONFIG = ROOT / 'docs/audit/engineering.json'
SCOPE = ['3_SYSTEM/backend', '3_SYSTEM/frontend', 'tools', '.github/workflows']


# FN-940170
def physical(text):
    text = text.replace('\r\n', '\n').replace('\r', '\n')
    return text.count('\n') + int(bool(text) and not text.endswith('\n'))


# FN-940171
def python_defs(source):
    definitions, markers = [], {}
    for token in tokenize.generate_tokens(io.StringIO(source).readline):
        if token.type == tokenize.COMMENT and re.fullmatch(r'#\s*FN-\d{6}', token.string):
            markers[str(token.start[0])] = token.string[1:].strip()
    for node in ast.walk(ast.parse(source)):
        if not isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef, ast.Lambda)):
            continue
        start = min([node.lineno] + [d.lineno for d in getattr(node, 'decorator_list', [])])
        calls, pending = [], list(ast.iter_child_nodes(node))
        while pending:
            child = pending.pop()
            if isinstance(child, (ast.FunctionDef, ast.AsyncFunctionDef, ast.Lambda, ast.ClassDef)):
                continue
            if isinstance(child, ast.Call) and isinstance(child.func, ast.Name):
                calls.append(child.func.id)
            elif isinstance(child, ast.Call) and isinstance(child.func, ast.Attribute):
                calls.append(ast.unparse(child.func))
            pending.extend(ast.iter_child_nodes(child))
        definitions.append(dict(name=getattr(node, 'name', None), line=start, end=node.end_lineno, calls=calls))
    return dict(defs=definitions, markers=markers)


# FN-940172
def measure(registry, lengths):
    seen, estimates, errors = set(), {}, []
    for key, entry in registry['components'].items():
        if not re.fullmatch('CMP-[0-9]{6}', key) or not entry['paths'] or not entry['purpose']:
            errors.append('Ficha incompleta ' + key)
        total = 0
        for path in entry['paths']:
            if path in seen or path not in lengths:
                errors.append('Propiedad duplicada o ruta ausente ' + path)
            seen.add(path)
            total += lengths.get(path, 0)
        estimates[key] = total
        if total > 300:
            errors.append(f'{key} excede 300 con {total}')
    for path, ceiling in registry['legacy'].items():
        if path in seen or path not in lengths:
            errors.append('Clasificación inconsistente ' + path)
        seen.add(path)
        if lengths.get(path, 0) > ceiling:
            errors.append('Crece la deuda ' + path)
    errors.extend('Sin clasificar ' + p for p in sorted(set(lengths) - seen))
    return estimates, errors


# FN-940173
def identify(path, parsed, text, errors):
    markers = dict(parsed['markers'])
    by_line = collections.Counter(d['line'] for d in parsed['defs'])
    blocks, stack = {}, []
    for number, line in enumerate(text.split('\n'), 1):
        marker = re.match(r'^\s*(?://|#) \[(AUNEA-[A-Z0-9-]+)\] (START|END)', line)
        if marker and marker[2] == 'START':
            stack.append(marker[1])
        if marker and marker[2] == 'END' and stack and stack[-1] == marker[1]:
            stack.pop()
        blocks[number] = stack[-1] if stack else None
    for d in parsed['defs']:
        d.update(path=path, block=blocks[d['line']])
        preceding = str(d['line'] - 1)
        if preceding in markers and by_line[d['line']] == 1 and d['name']:
            d['id'] = markers.pop(preceding)
            if not d['block']:
                errors.append('Sin bloque ' + d['id'])
    errors.extend(f'Marca ambigua {path} {key}' for key in markers)


# FN-940180
def links(registry, indexed, texts, errors):
    graph = collections.defaultdict(set)
    for source, target, kind in registry['links']:
        a, b = indexed[source], indexed[target]
        if kind == 'POST':
            route = registry['route']
            caller = '\n'.join(texts[a['path']].splitlines()[a['line']-1:a['end']])
            decorator = texts[b['path']].splitlines()[b['line']-1]
            linked = (route in caller and "method:'POST'" in caller and
                      decorator == f'@app.post("{route}")')
        else:
            symbol = b['name'] if kind == 'call' else kind + '.' + b['name']
            linked = symbol in a['calls']
        if not linked:
            errors.append(f'Enlace ausente {source} → {target}')
        if a['component'] != b['component']:
            graph[a['component']].add(b['component'])
        a.setdefault('targets', []).append(target)
        b.setdefault('consumers', []).append(source)
    try:
        tuple(graphlib.TopologicalSorter(graph).static_order())
    except graphlib.CycleError as exc:
        errors.append(f'Ciclo en el grafo declarado {exc.args[1]}')
    for operation, trace in registry['traces'].items():
        visited, pending = set(), list(trace['roots'])
        while pending:
            key = pending.pop()
            if key not in visited:
                visited.add(key)
                pending.extend(indexed[key].get('targets', []))
        trace['reachable'] = sorted(visited)
        if not set(trace['required']).issubset(visited):
            errors.append('Recorrido interrumpido ' + operation)
        for key in visited:
            indexed[key].setdefault('impact', {})[operation] = trace['evidence']
        for key in trace['evidence']:
            if '/tests/' not in indexed[key]['path']:
                errors.append('Evidencia inválida ' + key)
    return registry['traces']


# FN-940174
def scan(registry):
    files = set(subprocess.check_output(['git', 'ls-files', '-z', '--', *SCOPE], cwd=ROOT).decode().split('\0')) - {''}
    excluded = set(registry['excluded'])
    paths = sorted(files - excluded)
    texts = {p: (ROOT / p).read_text('utf-8') for p in paths}
    lengths = {p: physical(t) for p, t in texts.items()}
    totals, errors = measure(registry, lengths)
    errors.extend('Exclusión obsoleta ' + p for p in sorted(excluded - files))
    js = [p for p in paths if p.endswith(('.js', '.cjs'))]
    parsed = json.loads(subprocess.check_output(
        ['node', '--expose-internals', 'tools/engineering-js.cjs'], cwd=ROOT, input=json.dumps(js).encode()))
    functions = []
    for path in paths:
        if path.endswith('.py'):
            parsed[path] = python_defs(texts[path])
        if path.endswith(('.js', '.cjs', '.py')):
            identify(path, parsed[path], texts[path], errors)
            functions.extend(parsed[path]['defs'])
    indexed = {}
    owners = {p: k for k, item in registry['components'].items() for p in item['paths']}
    for d in functions:
        d['component'] = owners.get(d['path'])
        if 'id' in d:
            key = d['id']
            if key in indexed or key in registry['retired']:
                errors.append('ID duplicado o retirado ' + key)
            indexed[key] = d
    for key, name in registry['identities'].items():
        if indexed.get(key, {}).get('name') != name:
            errors.append('Identidad ausente o cambio pendiente de revisión ' + key)
    errors.extend('ID sin reserva ' + k for k in sorted(set(indexed) - set(registry['identities'])))
    consumers = collections.defaultdict(list)
    for d in functions:
        for called in set(d['calls']):
            consumers[called].append(d.get('id', f"{d['path']}#{d['line']}"))
    operations = collections.defaultdict(list)
    for key, entry in registry['components'].items():
        for op in entry['operations']:
            operations[op].append(key)
    for d in indexed.values():
        d['possible_consumers'] = sorted(consumers[d['name']])
        d['operations'] = registry['components'].get(d['component'], {}).get('operations', [])
    oversized = {p: n for p, n in lengths.items() if n > 300}
    traces = links(registry, indexed, texts, errors)
    return dict(traces=traces, status='INCOMPLETE', errors=errors, sources=len(paths), components=totals, lengths=lengths,
                oversized=oversized, definitions=len(functions), identities=indexed, operations=operations,
                sha256={p: hashlib.sha256((ROOT / p).read_bytes()).hexdigest() for p in paths},
                pending=['legacy ownership', 'function contracts', 'authorized dependencies and dynamic calls',
                         'operational evidence', 'independent history and required integration checks'])


# FN-940175
def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--regression', action='store_true', help='Solo detectar retrocesos. No certifica F0.')
    parser.add_argument('--json', action='store_true')
    parser.add_argument('--lookup')
    args = parser.parse_args()
    result = scan(json.loads(CONFIG.read_text()))
    if args.lookup:
        match = result['identities'].get(args.lookup) or result['traces'].get(args.lookup) or result['operations'].get(args.lookup)
        if not match:
            raise SystemExit('Referencia sin verificar')
        print(json.dumps(match, ensure_ascii=False, indent=2))
    elif args.json:
        print(json.dumps(result, ensure_ascii=False))
    else:
        print('F0', result['status'], 'sources', result['sources'], 'components', len(result['components']),
              'over300', len(result['oversized']), 'definitions', result['definitions'],
              'identities', len(result['identities']))
        for error in result['errors']:
            print(error)
    if result['errors']:
        return 1
    if args.regression or args.lookup:
        return 0
    return 2 if result['status'] != 'VERIFIED' else 0


if __name__ == '__main__':
    raise SystemExit(main())
# [AUNEA-GOV-ENGINEERING-795] END
