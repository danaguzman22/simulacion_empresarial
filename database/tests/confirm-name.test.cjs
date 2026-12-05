const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const {createRequire}=require('node:module');const base=path.resolve(__dirname,'../../apps/web'),req=createRequire(base+'/package.json'),ts=req('typescript');
const cache=new Map();
function load(file){file=path.resolve(file);if(cache.has(file))return cache.get(file);const exports={};cache.set(file,exports);
 vm.runInNewContext(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,{exports,Error,Object,String,Number,
  require:name=>name.startsWith('@/')?load(base+'/src/'+name.slice(2)+'.ts'):name.startsWith('.')?load(path.resolve(path.dirname(file),name+'.ts')):(()=>{throw new Error('unexpected import '+name)})()});return exports;}
const {normalizeConfirmName,confirmNameMatches}=load(base+'/src/components/shared/confirm-name.ts');

// #107: deleting or resetting a game is confirmed by typing its name; case and extra spaces do not matter.
assert.equal(confirmNameMatches('Partida prueba','Partida prueba'),true);
for(const typed of ['partida PRUEBA','  Partida   prueba ','PARTIDA\tPRUEBA','Partida prueba\n'])assert.equal(confirmNameMatches(typed,'Partida prueba'),true,JSON.stringify(typed));
assert.equal(confirmNameMatches('Campaña de iniciación','Campaña de iniciación'),true,'composed and decomposed accents are the same name');
assert.equal(confirmNameMatches('Ñandú','ñandú'),true);
for(const typed of ['Partida','Partida prueba 2','Partida prueva','Partidaprueba','','   ',null,undefined,42,{}])assert.equal(confirmNameMatches(typed,'Partida prueba'),false,JSON.stringify(typed));
assert.equal(confirmNameMatches('Campana de iniciacion','Campaña de iniciación'),false,'a missing accent or ñ is a different name');
assert.equal(confirmNameMatches('','   '),false,'an empty name never confirms');
assert.equal(normalizeConfirmName('  Hola   MUNDO '),'hola mundo');assert.equal(normalizeConfirmName(null),'');
console.log('PASS confirm by name: case, spaces and accent encoding ignored; any other difference refuses');
