const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {createRequire}=require('node:module');const base=path.resolve(__dirname,'../../apps/web'),ts=createRequire(base+'/package.json')('typescript');
const m={};vm.runInNewContext(ts.transpileModule(fs.readFileSync(base+'/src/features/institutions/domain/institution.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,
 {exports:m,require:name=>{if(name==='@/features/preparation/domain/preparation')return {PreparationError:class extends Error{}};throw new Error('unexpected import '+name);}});
const plain=x=>JSON.parse(JSON.stringify(x));
// #170: the Panel notice: nothing without pending requests; singular and plural; one institution, one direct link.
assert.equal(m.pendingRequestsNotice([]),null);
assert.deepEqual(plain(m.pendingRequestsNotice([{id:'a',name:'UTN',count:1}])),{text:'Tenés 1 solicitud de acceso pendiente',links:[{href:'/instituciones/a?seccion=solicitudes',label:'Revisar solicitudes'}]});
const two=m.pendingRequestsNotice([{id:'a',name:'UTN',count:2},{id:'b',name:'Escuela',count:1}]);
assert.equal(two.text,'Tenés 3 solicitudes de acceso pendientes');
assert.deepEqual(plain(two.links),[{href:'/instituciones/a?seccion=solicitudes',label:'Revisar en UTN (2)'},{href:'/instituciones/b?seccion=solicitudes',label:'Revisar en Escuela (1)'}]);
// The detail opens on "solicitudes"; an unknown section, or "empresas" without companies to link, falls back to it.
assert.equal(m.institutionSection(undefined,false),'solicitudes');
for(const s of ['solicitudes','miembros','contactos'])assert.equal(m.institutionSection(s,false),s);
assert.equal(m.institutionSection('empresas',false),'solicitudes');assert.equal(m.institutionSection('empresas',true),'empresas');
for(const s of ['x','',null,['miembros']])assert.equal(m.institutionSection(s,true),'solicitudes');
assert.match(m.requestSentMessage,/^Listo, tu pedido quedó enviado/);
console.log('PASS institution requests: Panel notice (none, singular, plural, direct links) and detail sections');
