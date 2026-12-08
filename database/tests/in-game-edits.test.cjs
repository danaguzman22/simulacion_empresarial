const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const {createRequire}=require('node:module');const base=path.resolve(__dirname,'../../apps/web'),req=createRequire(base+'/package.json'),ts=req('typescript');
const cache=new Map();
function load(file){file=path.resolve(file);if(cache.has(file))return cache.get(file);const exports={};cache.set(file,exports);
 vm.runInNewContext(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,{exports,Error,Object,String,Number,Array,Map,Set,BigInt,JSON,Date,
  require:name=>name.startsWith('@/')?load(base+'/src/'+name.slice(2)+'.ts'):name.startsWith('.')?load(path.resolve(path.dirname(file),name+'.ts')):(()=>{throw new Error('unexpected import '+name)})()});return exports;}
const game=load(base+'/src/features/games/domain/game.ts'),card=load(base+'/src/features/cards/domain/card.ts'),record=load(base+'/src/features/records/domain/record.ts');

// #155 (D-59): the name suggested for the next game.
assert.equal(game.nextGameName('Partida prueba'),'Partida prueba (2)');
assert.equal(game.nextGameName('Partida prueba (2)'),'Partida prueba (3)');
assert.equal(game.nextGameName('  Partida prueba (9) '),'Partida prueba (10)');
assert.equal(game.nextGameName('Partida (reinicio)'),'Partida (2)','old "(reinicio)" names become numbered');
assert(game.nextGameName('x'.repeat(200)).length<=game.gameNameMax);
console.log('PASS next game name: (2), then (3), never longer than the limit');

// Name and description: trimmed; empty name or too long refused; empty description is null.
assert.deepEqual({...game.validateGameDetails('  Nueva  ','  ')},{name:'Nueva',description:null});
assert.deepEqual({...game.validateGameDetails('A','Texto')},{name:'A',description:'Texto'});
assert.match(game.validateGameDetails('   ','').error,/nombre/);
assert.match(game.validateGameDetails('x'.repeat(161),'').error,/160/);
assert.match(game.validateGameDetails('A','x'.repeat(2001)).error,/2000/);
assert.match(game.validateGameDetails(5,'').error,/inválidos/);
console.log('PASS game details: trimmed, name required, limits checked');

// Delete only for a game that never started.
assert.equal(game.canDeleteGame('draft',null,false),true);assert.equal(game.canDeleteGame('ready',null,false),true);
for(const status of ['active','paused','evaluation','completed'])assert.equal(game.canDeleteGame(status,null,false),false);
assert.equal(game.canDeleteGame('draft',new Date(),false),false,'started and reset back to draft');
assert.equal(game.canDeleteGame('draft',null,true),false,'a reset game was played');
console.log('PASS delete: only draft or ready games that never started');

// The database codes of the live card rules, in Spanish.
for(const code of ['ROLE_CARD_LIVE_FIELD_FROZEN','ROLE_CARD_LIVE_ABILITY_STRUCTURE','ROLE_CARD_LIVE_ABILITY_LIMIT_BELOW_USED','ROLE_CARD_LIVE_REVEAL_LIMIT_BELOW_USED','ROLE_CARD_LIVE_ACTOR']){
 const message=card.liveCardErrorMessage(new Error('Failed query',{cause:new Error(code)}));assert(message&&!/ROLE_CARD/.test(message),code);}
assert.equal(card.liveCardErrorMessage(new Error('otra cosa')),null);
console.log('PASS live card errors: every database code has a Spanish message');

// Registros: values as readable text.
assert.equal(record.describeCardValue('Texto'),'Texto');assert.equal(record.describeCardValue(''),'Sin contenido');assert.equal(record.describeCardValue([]),'Ninguno');
assert.equal(record.describeCardValue([{name:'Visión',useLimit:2,useScope:'round'},{name:'Escudo',useLimit:null}]),'Visión (2 por período) · Escudo (sin límite)');
assert.equal(record.describeCardValue([{name:'Fuerza',value:2}]),'Fuerza: 2');
assert(record.describeCardValue('x'.repeat(900)).length<=600);
console.log('PASS Registros: card values as one readable line');

// The Observer: private fields appear as "modificado", without values (the server sends none).
const at='2026-12-07T10:00:00.000Z';
const source={periodLabel:'Semana',status:'active',periods:[],actors:[{id:'m',displayName:'Ana'}],actorRoles:[{id:'m',role:'master'}],definitions:[],rules:[],changes:[],situations:[],executions:[],ruleChanges:[],roundChanges:[],starts:[],lifecycle:[],
 cardChanges:[{id:'1',actorId:'m',createdAt:at,transactionId:'t1',cardId:'c',card:'Finanzas',field:'secret_objective',before:null,after:null,hidden:true},{id:'2',actorId:'m',createdAt:at,transactionId:'t1',cardId:'c',card:'Finanzas',field:'name',before:'A',after:'B',hidden:false}],
 detailChanges:[{id:'3',actorId:'m',createdAt:at,transactionId:'t2',field:'name',before:'Vieja',after:'Nueva'}]};
const events=record.composeRecords(source).events;
const edit=events.find(e=>e.kind==='card_edit');assert.equal(edit.title,'Ficha de Finanzas modificada');assert.equal(edit.actor,'Ana (Master)');assert.equal(edit.effects.length,2,'one event per save');
assert.equal(edit.effects.find(e=>e.name==='Objetivo secreto').after,record.hiddenValue);
const detail=events.find(e=>e.id==='detail:t2');assert.equal(detail.title,'Nombre de la partida modificado');assert.equal(detail.effects[0].after,'Nueva');
console.log('PASS Registros: one event per saved card or game; hidden fields only say "modificado"');

// Restrictions: the Observer receives only the public ones; a change of private ones only says "modificado".
const priv={name:'PRIV-R',description:'oculta',condition:'',visibility:'private'},pub={name:'Pública',description:'visible',condition:'',visibility:'public'};
let seen=record.observerCardChange('restrictions',[],[priv,pub]);assert.equal(seen.hidden,false);assert.equal(JSON.stringify(seen).includes('PRIV-R'),false);assert.equal(seen.after.length,1);
seen=record.observerCardChange('restrictions',[pub],[pub,priv]);assert.equal(seen.hidden,true);assert.equal(seen.after,null);
seen=record.observerCardChange('secret_objective','a','b');assert.equal(seen.hidden,true);assert.equal(seen.before,null);
seen=record.observerCardChange('description','a','b');assert.equal(seen.hidden,false);assert.equal(seen.after,'b');
console.log('PASS Observer: private restrictions never sent; only public ones, or "modificado"');
