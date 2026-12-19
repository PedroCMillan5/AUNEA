// [AUNEA-UAT-ENGINEERING-796] START — Detectar retrocesos sin certificar la fase.
const assert=require('node:assert/strict');
const test=require('node:test');
const {spawnSync}=require('node:child_process');
const cwd=require('node:path').resolve(__dirname,'../../..');
// FN-940176
function guard(){
  const result=spawnSync('python',['-B','tools/engineering.py','--regression'],{cwd,encoding:'utf8'});
  assert.equal(result.status,0,String(result.error||result.stderr)+result.stdout);
}
// FN-940177
function boundaries(){
  const source=`
import sys
sys.path.insert(0,'tools')
from engineering import physical, measure, links
assert [physical(s) for s in ['', 'a', 'a\\r\\n', 'a\\rb', 'a\\n\\n']] == [0,1,1,2,2]
unit = dict(paths=['a','b'], purpose='Ejemplo')
config = dict(components={'CMP-000001':unit}, legacy={})
assert not measure(config,dict(a=200,b=100))[1]
assert measure(config,dict(a=200,b=101))[1]
assert measure(config,dict(a=200,b=100,c=1))[1]
config['components']['CMP-000002'] = unit
assert measure(config,dict(a=200,b=100))[1]
defs = {'a':dict(component='A', name='open_case', calls=['save_case']),
        'b':dict(component='B', name='save_case', calls=['open_case'])}
contract = dict(links=[('a','b','call')], traces={})
errors = []
links(contract, defs, {}, errors)
assert not errors and defs['b']['consumers'] == ['a']
contract['links'].append(('b','a','call'))
links(contract, defs, {}, errors)
assert 'Ciclo' in errors[0]
defs['a']['calls'] = []
errors.clear()
links(contract, defs, {}, errors)
assert 'ausente' in errors[0]
`;
  const result=spawnSync('python',['-B','-c',source],{cwd,encoding:'utf8'});
  assert.equal(result.status,0,result.stderr);
}
test('F0 conserva el inventario, las reservas y el límite de cada componente incorporado',guard);
test('F0 suma los archivos y rechaza doble propiedad, rutas desconocidas y 301 líneas',boundaries);

// 2026-12-19: un carve que no se registre en el mapa de contratos deja a las pruebas reconstruyendo
// un modulo incompleto sin que ninguna falle. Paso con pages/tobe-capacity.js y nadie se entero.
test('el mapa de contratos cubre todos los modulos de cada familia repartida',()=>{
  assert.deepEqual(require('./contract-source.cjs').missingFromGroups(),[],
    'hay modulos del manifiesto fuera de su grupo: las pruebas que lo reconstruyen verian menos codigo del que hay');
});
// [AUNEA-UAT-ENGINEERING-796] END
