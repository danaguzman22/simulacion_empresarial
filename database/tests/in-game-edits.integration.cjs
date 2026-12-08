const fs = require("fs");
const {addRoles}=require('./campaign-roles-fixture.cjs');
const path = require("path");
const vm = require("vm");
const assert = require("node:assert/strict");
const { createRequire } = require("node:module");
const { randomUUID } = require("node:crypto");
const root = path.resolve(__dirname, "../..");
const base = root + "/apps/web";
const localRequire = createRequire(base + "/package.json");
const postgres = localRequire("postgres");
const { drizzle } = localRequire("drizzle-orm/postgres-js");
const ts = localRequire("typescript");
// Only disposable local databases are accepted; never load application credentials.
const url = process.env.PREPARATION_TEST_URL;
if (!url) throw new Error("Set PREPARATION_TEST_URL to a disposable local PostgreSQL database");
const parsed = new URL(url);
if (parsed.hostname !== "127.0.0.1" || !parsed.pathname.startsWith("/preparation_")) throw new Error("Only local preparation_* test databases are allowed");
const sql = postgres(url, { prepare: false, max: 8, onnotice: () => {} });
// #107: deleting or resetting a game needs its name typed; tests pass the real one.
const nameOf = async id => (await sql`select name from games where id=${id}`)[0]?.name;
const db = drizzle(sql);
let sessionActor=null;
const cache = new Map();
function load(file) {
  file = path.resolve(file);
  if (cache.has(file)) return cache.get(file);
  const exports = {};
  cache.set(file, exports);
  const source=fs.readFileSync(file,"utf8");
  const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, jsx: ts.JsxEmit.ReactJSX } }).outputText;
  vm.runInNewContext(code, { exports, Date, console, require: (name) => {
    if (name === "server-only") return {};
    if (name === "next/link") return { default: ({children,...props}) => localRequire("react").createElement("a",props,children) };
    if (name === "next/navigation") return { redirect(){throw new Error("redirect");}, notFound(){throw new Error("not-found");} };
    if (name === "next/cache") return { revalidatePath() {} };
    if (name === "@/features/auth/application/get-authenticated-user-id") return {getAuthenticatedUserId:async()=>sessionActor};
    if (name === "@/db") return { db };
    if (name === "@/db/schema") return load(base + "/src/db/schema/index.ts");
    if (name.startsWith("@/")) return load(base+"/src/"+name.slice(2)+".ts");
    if (name.startsWith(".")) return load(path.resolve(path.dirname(file), name + (fs.existsSync(path.resolve(path.dirname(file), name + ".ts")) ? ".ts" : ".tsx")));
    return localRequire(name);
  } }, { filename: file });
  return exports;
}


// #23 (0039): abilities used from the participant's card, with a quota shared by the department; undo by the Master
// or a Co-Master; the wall and Registros; Reset and De

// #155 (0041, D-55, D-58, D-59): editing a card during the game, its history in Registros, the game name and
// description, no delete of a played game and no reset in evaluation. Server and database checked separately.
async function main() {
 await sql.unsafe('CREATE SCHEMA auth; CREATE TABLE auth.users(id uuid PRIMARY KEY,email text,raw_user_meta_data jsonb);');
 const migrate=async file=>sql.begin(async tx=>{for(const statement of fs.readFileSync(root+'/database/migrations/'+file,'utf8').replace(/^\uFEFF/,'').split('--> statement-breakpoint'))if(statement.trim())await tx.unsafe(statement);});
 for(const file of fs.readdirSync(root+'/database/migrations').filter(f=>f.endsWith('.sql')).sort())await migrate(file);
 await sql.unsafe("ALTER TABLE games ALTER COLUMN goals_required SET DEFAULT false");
 const master=randomUUID(),co=randomUUID(),observer=randomUUID(),company=randomUUID();
 for(const id of [master,co,observer])await sql`INSERT INTO auth.users VALUES(${id},${id+'@test.test'},'{}')`;
 const institution=await require('./institution-fixture.cjs')(sql,[master,co,observer],master);
 await sql`INSERT INTO companies(id,name,created_by,institution_id) VALUES(${company},'Edits',${master},${institution})`;
 const module=name=>load(base+'/src/features/'+name+'.ts');
 const games=module('games/repositories/game.repository'),lifecycle=module('games/repositories/game-lifecycle.repository'),start=module('games/repositories/start-game.repository');
 const prep=module('preparation/repositories/preparation.repository'),manage=module('preparation/repositories/kpi-management.repository'),periods=module('rounds/repositories/period-configuration.repository'),rounds=module('rounds/repositories/round.repository');
 const cards=module('cards/repositories/card.repository'),assignment=module('students/repositories/assignment.repository'),secrets=module('secrets/repositories/reveal.repository');
 const abilities=module('abilities/repositories/ability-use.repository'),recordsRepo=module('records/repositories/records.repository'),recordsDomain=module('records/domain/record');
 const cardActions=load(base+'/src/features/cards/application/card-actions.ts'),detailActions=load(base+'/src/features/games/application/game-details-actions.ts'),lifecycleActions=load(base+'/src/features/games/application/game-lifecycle-actions.ts');
 const [s1,s2]=[randomUUID(),randomUUID()];
 for(const [id,email] of [[s1,'one@test.test'],[s2,'two@test.test']]){await sql`insert into auth.users values(${id},${email},'{}')`;await sql`insert into institution_members(institution_id,profile_id,granted_by) values(${institution},${id},${master})`;}
 const campaign=randomUUID();await sql`INSERT INTO campaigns(id,company_id,name,created_by) VALUES(${campaign},${company},'Campaign',${master})`;
 await addRoles(sql,campaign,[[master,'master'],[co,'co_master'],[observer,'observer']]);
 async function fixture(name,count=2){
  const game=(await games.createGame({campaignId:campaign,profileId:master,name,type:'custom'})).game.id;
  let d=await prep.readPreparation(game,master);
  if(!d.definitions.length){await manage.mutateKpi(master,{gameId:game,operationId:randomUUID(),operation:'create_kpi',definition:{key:'cash'+name.length,name:'Fondos',unit:'ARS',precision:2,required:true,allowsNegative:false,valueType:'numeric',ordinalOptions:[]},expectedRevision:d.revision,catalogToken:d.catalogToken});d=await prep.readPreparation(game,master);}
  await prep.writePreparation(master,{gameId:game,operationId:randomUUID(),operation:'save_values',expectedRevision:d.revision,catalogToken:d.catalogToken,sourceId:null,values:{[d.definitions[0].id]:'1000'}});
  await periods.savePeriodConfiguration(master,{gameId:game,operationId:randomUUID(),expectedRevision:0,count,label:'Semana',durationSeconds:600});
  return game;
 }
 const kit=[
  {name:'Visión',type:'active',description:'Ve',condition:'',useLimit:2,useScope:'game'},
  {name:'Freno',type:'interruption',description:'Frena',condition:'',useLimit:1,useScope:'round'},
  {name:'Escudo',type:'passive',description:'Protege',condition:'',useLimit:null,useScope:null},
 ];
 const scope=game=>({kind:'game',id:game});
 const read=async(game,name,actor=master)=>(await cards.readCards(scope(game),actor)).cards.find(c=>c.name===name);
 const game=await fixture('Partida prueba');
 await cards.saveCard({kind:'campaign',id:campaign},master,{fields:{name:'Finanzas',department:'Finanzas',description:'D',responsibilities:'x',publicInformation:'P',visualIdentity:'💰',privateInformation:'PRIV-1',individualObjective:'O',secretObjective:'SECRET-1'},structure:{configuredModifiers:[],abilities:kit,weaknesses:[],restrictions:[]}});
 const catalogCard=(await cards.readCards({kind:'campaign',id:campaign},master)).cards.find(c=>c.name==='Finanzas');await cards.addCardToGame(game,master,catalogCard.id);
 await assignment.changeAssignment(master,{gameId:game,cardId:(await read(game,'Finanzas')).id,email:'one@test.test',operation:'add',assignmentId:'',expectedRevision:0});
 const d=await prep.readPreparation(game,master);await start.startGame(master,{gameId:game,operationId:randomUUID(),expectedRevision:d.revision,catalogToken:d.catalogToken,expectedPeriodRevision:1});
 const roundOp=async(g,sequence,operation)=>{const r=(await rounds.readRounds(g,master)).rounds.find(x=>x.sequence===sequence);await rounds.mutateRound(master,{gameId:g,roundId:r.id,operation,operationId:randomUUID(),expectedRevision:r.revision});};
 await roundOp(game,1,'start');

 // Who edits during the game: Master and Co-Master; the Observer and participants do not.
 let card=await read(game,'Finanzas');
 assert.equal((await cards.readCards(scope(game),master)).canEdit,false);assert.equal((await cards.readCards(scope(game),master)).canEditLive,true);
 const fields=(over={})=>({name:card.name,department:card.department,description:card.description,responsibilities:card.responsibilities,publicInformation:card.publicInformation,visualIdentity:card.visualIdentity,privateInformation:card.privateInformation,individualObjective:card.individualObjective,secretObjective:card.secretObjective,...over});
 const structure=(abilitiesList=card.abilities)=>({configuredModifiers:card.configuredModifiers??[],abilities:abilitiesList,weaknesses:card.weaknesses,restrictions:card.restrictions});
 const save=(actor,over,abilitiesList)=>cards.saveCard(scope(game),actor,{id:card.id,revision:card.revision,fields:fields(over),structure:structure(abilitiesList)});
 await assert.rejects(save(observer,{name:'Otra'}));await assert.rejects(save(s1,{name:'Otra'}));
 await save(co,{description:'Nueva descripción',secretObjective:'SECRET-2',privateInformation:'PRIV-2',department:'Contabilidad',visualIdentity:'🙂'});
 card=await read(game,'Finanzas');
 assert.equal(card.description,'Nueva descripción');assert.equal(card.secretObjective,'SECRET-2');assert.equal(card.department,'Finanzas','the department stays');assert.equal(card.visualIdentity,'💰');
 // A private and a public restriction added during the game (the private one must never reach the Observer).
 await cards.saveCard(scope(game),master,{id:card.id,revision:card.revision,fields:fields(),structure:{...structure(),restrictions:[{name:'PRIV-R',description:'PRIV-RD',condition:'',visibility:'private'},{name:'Pública',description:'Visible',condition:'',visibility:'public'}]}});
 card=await read(game,'Finanzas');assert.equal(card.restrictions.length,2);
 console.log('PASS live edit: Master and Co-Master change texts and objectives; department and identity stay; Observer and participants cannot');

 // Abilities: texts and limits yes; never add, remove, reorder, change type or scope, nor go below the uses already spent.
 await abilities.spendAbility(s1,{gameId:game,abilityIndex:0,operationId:randomUUID()});await abilities.spendAbility(s1,{gameId:game,abilityIndex:0,operationId:randomUUID()});
 const ab=card.abilities.map(a=>({...a}));
 const tryAbilities=list=>save(master,{},list);
 // The repository passes the database refusal on; the action turns it into Spanish (checked below).
 const refused=async(promise,code)=>{await assert.rejects(promise,e=>`${e.message} ${e.cause?.message??''}`.includes(code));};
 await refused(tryAbilities([...ab,{name:'Nueva',type:'active',description:'x',condition:'',useLimit:1,useScope:'game'}]),'ROLE_CARD_LIVE_ABILITY_STRUCTURE');
 await refused(tryAbilities(ab.slice(0,2)),'ROLE_CARD_LIVE_ABILITY_STRUCTURE');
 await refused(tryAbilities([ab[1],ab[0],ab[2]]),'ROLE_CARD_LIVE_ABILITY_STRUCTURE');
 await refused(tryAbilities(ab.map((a,i)=>i===0?{...a,type:'support'}:a)),'ROLE_CARD_LIVE_ABILITY_STRUCTURE');
 await refused(tryAbilities(ab.map((a,i)=>i===0?{...a,useScope:'round'}:a)),'ROLE_CARD_LIVE_ABILITY_STRUCTURE');
 await refused(tryAbilities(ab.map((a,i)=>i===2?{...a,useLimit:1,useScope:'game'}:a)),'ROLE_CARD_LIVE_ABILITY_STRUCTURE');
 await refused(tryAbilities(ab.map((a,i)=>i===0?{...a,useLimit:1}:a)),'ROLE_CARD_LIVE_ABILITY_LIMIT_BELOW_USED');
 await tryAbilities(ab.map((a,i)=>i===0?{...a,name:'Visión total',description:'Ve más',condition:'Una vez',useLimit:3}:i===1?{...a,useLimit:null,useScope:null}:a));
 card=await read(game,'Finanzas');assert.equal(card.abilities[0].name,'Visión total');assert.equal(card.abilities[0].useLimit,3);assert.equal(card.abilities[1].useLimit,null);
 console.log('PASS abilities: texts and limits editable; no add, remove, reorder, type or scope change; never below the uses');

 // Reveals: the limit never below the reveals used.
 const reveal=await secrets.revealSecret(s1,game,randomUUID());assert.equal(reveal.status,'revealed');
 await assert.rejects(secrets.configureReveals(master,{gameId:game,cardId:card.id,revision:card.revision,limit:0,seconds:10}),/ya usó \(1\)/);
 await secrets.configureReveals(co,{gameId:game,cardId:card.id,revision:card.revision,limit:1,seconds:20});
 await assert.rejects(secrets.configureReveals(observer,{gameId:game,cardId:card.id,revision:card.revision+1,limit:3,seconds:20}));
 card=await read(game,'Finanzas');assert.equal(card.secretRevealLimit,1);
 console.log('PASS reveals: editable during the game, never below the reveals used');

 // The database alone, whatever the server does.
 const direct=(set,actor=master)=>sql.unsafe(`update game_role_cards set ${set}, updated_by=$1, revision=revision+1 where id=$2`,[actor,card.id]);
 await assert.rejects(direct(`department='X'`),/ROLE_CARD_LIVE_FIELD_FROZEN/);
 await assert.rejects(direct(`visual_identity='X'`),/ROLE_CARD_LIVE_FIELD_FROZEN/);
 await assert.rejects(direct(`description='X'`,observer),/ROLE_CARD_LIVE_ACTOR/);
 await assert.rejects(direct(`abilities=abilities||'[{"name":"x","type":"active","description":"","condition":"","useLimit":1,"useScope":"game"}]'::jsonb`),/ROLE_CARD_LIVE_ABILITY_STRUCTURE/);
 await assert.rejects(direct(`abilities=jsonb_set(abilities,'{0,type}','"support"')`),/ROLE_CARD_LIVE_ABILITY_STRUCTURE/);
 await assert.rejects(direct(`abilities=jsonb_set(abilities,'{0,useLimit}','1')`),/ROLE_CARD_LIVE_ABILITY_LIMIT_BELOW_USED/);
 await assert.rejects(direct(`secret_reveal_limit=0`),/ROLE_CARD_LIVE_REVEAL_LIMIT_BELOW_USED/);
 await direct(`weaknesses='[]'::jsonb, individual_objective='Directo'`);
 console.log('PASS database: frozen fields, actor, ability structure, limits and reveals checked without the server');

 // History: one row per changed field, written only by the database, immutable.
 const history=await sql`select field, actor_id, before, after from game_role_card_changes where card_id=${card.id} order by created_at, field`;
 const changed=new Set(history.map(h=>h.field));
 for(const f of ['description','secret_objective','private_information','abilities','secret_reveal_limit','secret_reveal_seconds','individual_objective'])assert(changed.has(f),f);
 assert(!changed.has('department'),'nothing recorded for a refused change');
 assert.equal(history.find(h=>h.field==='secret_objective').after,'SECRET-2');assert.equal(history.find(h=>h.field==='description').actor_id,co);
 const row=(await sql`select id from game_role_card_changes limit 1`)[0].id;
 await assert.rejects(sql`insert into game_role_card_changes(game_id,campaign_id,card_id,actor_id,field,before,after) values(${game},${campaign},${card.id},${master},'name','"a"','"b"')`,/GAME_CHANGE_HISTORY_WRITTEN_BY_DATABASE/);
 await assert.rejects(sql`update game_role_card_changes set field='x' where id=${row}`,/GAME_CHANGE_HISTORY_IMMUTABLE/);
 await assert.rejects(sql`delete from game_role_card_changes where id=${row}`,/GAME_CHANGE_HISTORY_IMMUTABLE/);
 await assert.rejects(sql`truncate game_role_card_changes`);
 console.log('PASS history: one row per field and actor, written by the database only; no insert, update, delete or truncate by hand');

 // Registros: Master sees before and after; the Observer sees "modificado" and never receives the private texts.
 const events=async actor=>recordsDomain.composeRecords(await recordsRepo.readRecordsSource(game,actor)).events.filter(e=>e.kind==='card_edit');
 const forMaster=await events(master),forObserver=await events(observer);
 assert(forMaster.length>=3);assert(JSON.stringify(forMaster).includes('SECRET-2'));
 assert.equal(forObserver.length,forMaster.length);
 const observerSource=JSON.stringify(await recordsRepo.readRecordsSource(game,observer));
 for(const secret of ['SECRET-1','SECRET-2','PRIV-1','PRIV-2','PRIV-R','PRIV-RD'])assert.equal(observerSource.includes(secret),false,secret+' reached the Observer');
 assert(JSON.stringify(forObserver).includes(recordsDomain.hiddenValue));
 assert(JSON.stringify(forObserver).includes('Nueva descripción'),'public fields keep their values for the Observer');
 assert(JSON.stringify(forObserver).includes('Pública'),'public restrictions keep their values');assert(JSON.stringify(forMaster).includes('PRIV-R'));
 console.log('PASS Registros: Master sees the values; the Observer sees "modificado" and the private texts never reach them');

 // Messages of the action, in Spanish.
 sessionActor=master;card=await read(game,'Finanzas');
 const form=new FormData();form.set('kind','game');form.set('operation','save');form.set('scopeId',game);form.set('cardId',card.id);form.set('revision',String(card.revision));
 for(const [k,v] of Object.entries(fields({department:'Otra'})))form.set(k,v);
 form.set('structure',JSON.stringify(structure(card.abilities.map((a,i)=>i===0?{...a,useLimit:1}:a))));
 const answer=await cardActions.cardAction({},form);
 assert(answer.error,'refused');assert.equal(/ROLE_CARD|Failed query|No se pudo guardar/.test(answer.error),false,answer.error);
 sessionActor=null;
 console.log('PASS card action: database refusals reach the screen in Spanish');

 // Name and description: Master and Co-Master, in every state, with history; the database needs the actor.
 await assert.rejects(games.updateGameDetails(observer,{gameId:game,name:'Nombre del Observador',description:null}));
 assert.equal((await games.updateGameDetails(co,{gameId:game,name:'Partida prueba editada',description:'Texto'})).changed,true);
 assert.equal((await games.updateGameDetails(co,{gameId:game,name:'Partida prueba editada',description:'Texto'})).changed,false);
 const details=await sql`select field,before,after,actor_id from game_detail_changes where game_id=${game} order by field`;
 assert.deepEqual(details.map(r=>[r.field,r.before,r.after,r.actor_id]),[['description',null,'Texto',co],['name','Partida prueba','Partida prueba editada',co]]);
 await assert.rejects(sql`update games set name='Sin actor' where id=${game}`,/GAME_DETAIL_ACTOR_REQUIRED/);
 await assert.rejects(sql.begin(async tx=>{await tx`select set_config('nexus.detail_actor',${observer},true)`;await tx`update games set name='Observador' where id=${game}`;}),/GAME_DETAIL_ACTOR_REQUIRED/);
 await assert.rejects(sql.begin(async tx=>{await tx`select set_config('nexus.detail_actor',${master},true)`;await tx`update games set name='   ' where id=${game}`;}),/games_name_not_blank/);
 await assert.rejects(sql`insert into game_detail_changes(game_id,campaign_id,actor_id,field,before,after) values(${game},${campaign},${master},'name','a','b')`,/GAME_CHANGE_HISTORY_WRITTEN_BY_DATABASE/);
 sessionActor=master;
 const blank=new FormData();blank.set('gameId',game);blank.set('name','  ');blank.set('description','');assert.match((await detailActions.saveGameDetailsAction({},blank)).error,/nombre/);
 sessionActor=null;
 const detailEvent=recordsDomain.composeRecords(await recordsRepo.readRecordsSource(game,observer)).events.find(e=>e.id.startsWith('detail:'));
 assert.equal(detailEvent.title,'Nombre de la partida modificado');assert.equal(detailEvent.actor.includes('Co-Master'),true);
 console.log('PASS game details: Master and Co-Master, with history in Registros; the database requires the actor and a name');

 // Evaluation: card frozen, no reset (server and database); a played game is never deleted.
 await roundOp(game,1,'finish');await roundOp(game,2,'start');await roundOp(game,2,'finish');
 assert.equal((await sql`select status from games where id=${game}`)[0].status,'evaluation');
 card=await read(game,'Finanzas');
 await assert.rejects(save(master,{description:'En evaluación'}));
 await assert.rejects(direct(`description='En evaluación'`),/frozen|FROZEN|immutable|Card/i);
 await assert.rejects(lifecycle.resetGame(master,{gameId:game,operationId:randomUUID(),confirmName:'Partida prueba editada'}),/evaluación/);
 await assert.rejects(sql.begin(async tx=>{await tx`SELECT set_config('nexus.lifecycle_operation','reset',true),set_config('nexus.lifecycle_game_id',${game},true)`;await tx`INSERT INTO game_lifecycle_changes(operation_id,game_id,campaign_id,actor_id,operation,details) VALUES (${randomUUID()},${game},${campaign},${master},'reset',${JSON.stringify({subjectGameId:game})}::jsonb)`;}),/GAME_RESET_IN_EVALUATION/);
 await assert.rejects(lifecycle.deleteGame(master,{gameId:game,operationId:randomUUID(),confirmName:'Partida prueba editada'}),/ya se jugó/);
 console.log('PASS evaluation: card frozen, no reset; a played game is never deleted');

 // Completed: name still editable; "Crear partida siguiente" with the suggested or a typed name.
 await lifecycle.finishGame(master,{gameId:game,operationId:randomUUID()});
 assert.equal((await games.updateGameDetails(master,{gameId:game,name:'Partida prueba',description:'Texto'})).changed,true,'completed games keep their name editable');
 const life=await start.readGameLifecycle(game,master);assert.equal(life.suggestedNextName,'Partida prueba (2)');assert.equal(life.canDelete,false);
 sessionActor=master;
 const next=new FormData();next.set('gameId',game);next.set('operationId',randomUUID());next.set('name','   ');
 assert.match((await lifecycleActions.restartCompletedGameAction({},next)).error,/nombre/);
 next.set('name','Partida prueba (2)');const created=await lifecycleActions.restartCompletedGameAction({},next);assert(created.gameId,created.error);
 sessionActor=null;
 assert.equal((await sql`select name from games where id=${created.gameId}`)[0].name,'Partida prueba (2)');
 console.log('PASS completed: name editable; the next game takes the typed name ("Partida prueba (2)" suggested)');

 // A game that never started is still deleted.
 const draft=created.gameId;
 assert.equal((await start.readGameLifecycle(draft,master)).canDelete,true);
 await lifecycle.deleteGame(master,{gameId:draft,operationId:randomUUID(),confirmName:'Partida prueba (2)'});
 assert.equal((await sql`select count(*)::int n from games where id=${draft}`)[0].n,0);
 console.log('PASS a game that never started can still be deleted');
}
main().then(()=>sql.end()).catch(async e=>{console.error(e);process.exitCode=1;await sql.end();});
