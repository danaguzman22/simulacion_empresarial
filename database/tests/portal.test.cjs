const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {createRequire}=require('node:module');const base=path.resolve(__dirname,'../../apps/web'),ts=createRequire(base+'/package.json')('typescript');
const mod={};vm.runInNewContext(ts.transpileModule(fs.readFileSync(base+'/src/features/students/domain/portal.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,{exports:mod});
const {gameCard,defaultPortalGame,portalLocation,portalHref,firstName}=mod;const plain=x=>JSON.parse(JSON.stringify(x));
// Pilot front (#37, #40): each status, its colored label and the one big button.
assert.deepEqual(plain(gameCard('active')),{label:'Activa',tone:'active',action:{kind:'enter',label:'Ingresar',tab:'ficha'}});
assert.equal(gameCard('paused').label,'En pausa');assert.equal(gameCard('paused').action.kind,'enter');
assert.deepEqual(plain(gameCard('completed')),{label:'Finalizada',tone:'completed',action:{kind:'result',label:'Ver resultado',tab:'dashboard'}});
for(const s of ['draft','ready'])assert.deepEqual(plain(gameCard(s)),{label:'En preparación',tone:'draft',action:{kind:'pending'}});
assert.equal(gameCard('evaluation').action.kind,'enter');assert.equal(gameCard('cancelled').action.kind,'none');
// "Mi ficha" and "Dashboard" outside a game: the newest running game, else paused, evaluation, finished; never a draft.
const A='11111111-1111-1111-1111-111111111111',B='22222222-2222-2222-2222-222222222222',C='33333333-3333-3333-3333-333333333333';
assert.equal(defaultPortalGame([{id:A,status:'draft'},{id:B,status:'completed'},{id:C,status:'active'}]),C);
assert.equal(defaultPortalGame([{id:A,status:'completed'},{id:B,status:'paused'}]),B);
assert.equal(defaultPortalGame([{id:A,status:'draft'},{id:B,status:'ready'}]),null);
// Where the person is, and which game the game tabs open (the one on screen wins).
assert.deepEqual(plain(portalLocation('/alumno',C)),{active:'partidas',gameId:C});
// #176: on Mis instituciones the bottom bar marks Cuenta.
for(const p of ['/instituciones','/instituciones/unirme','/instituciones/solicitudes'])assert.deepEqual(plain(portalLocation(p,C)),{active:'cuenta',gameId:C},p);
assert.deepEqual(plain(portalLocation(`/alumno/partidas/${A}/ficha`,C)),{active:'ficha',gameId:A});
assert.deepEqual(plain(portalLocation(`/alumno/partidas/${A}/dashboard`,C)),{active:'dashboard',gameId:A});
assert.deepEqual(plain(portalLocation(`/alumno/partidas/${A}`,null)),{active:'ficha',gameId:A});
assert.deepEqual(plain(portalLocation('/alumno/cuenta',C)),{active:'cuenta',gameId:C});
assert.equal(portalHref('ficha',null),null,'no game: the tab is disabled');assert.equal(portalHref('dashboard',A),`/alumno/partidas/${A}/dashboard`);
assert.equal(portalHref('partidas',null),'/alumno');assert.equal(portalHref('cuenta',null),'/alumno/cuenta');
assert.equal(firstName('  Lucía  Paz '),'Lucía');assert.equal(firstName('ana@x.com'),'ana@x.com');
console.log('PASS portal: status labels and buttons, default game for the tabs, current tab and game, links');
