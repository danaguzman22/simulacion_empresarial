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
// or a Co-Master; the wall and Registros; Reset and Delete. Database rules checked directly too.
async function main() {
 await sql.unsafe('CREATE SCHEMA auth; CREATE TABLE auth.users(id uuid PRIMARY KEY,email text,raw_user_meta_data jsonb);');
 const migrate=async file=>sql.begin(async tx=>{for(const statement of fs.readFileSync(root+'/database/migrations/'+file,'utf8').replace(/^\uFEFF/,'').split('--> statement-breakpoint'))if(statement.trim())await tx.unsafe(statement);});
 for(const file of fs.readdirSync(root+'/database/migrations').filter(f=>f.endsWith('.sql')).sort())await migrate(file);
 await sql.unsafe("ALTER TABLE games ALTER COLUMN goals_required SET DEFAULT false");
 const master=randomUUID(),co=randomUUID(),observer=randomUUID(),company=randomUUID();
 for(const id of [master,co,observer])await sql`INSERT INTO auth.users VALUES(${id},${id+'@test.test'},'{}')`;
 const institution=await require('./institution-fixture.cjs')(sql,[master,co,observer],master);
 await sql`INSERT INTO companies(id,name,created_by,institution_id) VALUES(${company},'Abilities',${master},${institution})`;
 const module=name=>load(base+'/src/features/'+name+'.ts');
 const games=module('games/repositories/game.repository'),lifecycle=module('games/repositories/game-lifecycle.repository'),start=module('games/repositories/start-game.repository');
 const prep=module('preparation/repositories/preparation.repository'),manage=module('preparation/repositories/kpi-management.repository'),periods=module('rounds/repositories/period-configuration.repository'),rounds=module('rounds/repositories/round.repository');
 const cards=module('cards/repositories/card.repository'),assignment=module('students/repositories/assignment.repository'),students=module('students/repositories/student.repository');
 const abilities=module('abilities/repositories/ability-use.repository'),actions=load(base+'/src/features/abilities/application/ability-actions.ts');
 const dashboards=module('dashboard/repositories/dashboard.repository'),recordsRepo=module('records/repositories/records.repository'),recordsDomain=module('records/domain/record');
 const [s1,s2,s3]=[randomUUID(),randomUUID(),randomUUID()];
 for(const [id,email] of [[s1,'one@test.test'],[s2,'two@test.test'],[s3,'three@test.test']]){await sql`insert into auth.users values(${id},${email},'{}')`;await sql`insert into institution_members(institution_id,profile_id,granted_by) values(${institution},${id},${master})`;}
 async function fixture(){
  const campaign=randomUUID();await sql`INSERT INTO campaigns(id,company_id,name,created_by) VALUES(${campaign},${company},'Campaign',${master})`;
  await addRoles(sql,campaign,[[master,'master'],[co,'co_master'],[observer,'observer']]);
  const game=(await games.createGame({campaignId:campaign,profileId:master,name:'Game',type:'custom'})).game.id;
  let d=await prep.readPreparation(game,master);
  await manage.mutateKpi(master,{gameId:game,operationId:randomUUID(),operation:'create_kpi',definition:{key:'cash',name:'Fondos',unit:'ARS',precision:2,required:true,allowsNegative:false,valueType:'numeric',ordinalOptions:[]},expectedRevision:d.revision,catalogToken:d.catalogToken});
  d=await prep.readPreparation(game,master);
  await prep.writePreparation(master,{gameId:game,operationId:randomUUID(),operation:'save_values',expectedRevision:d.revision,catalogToken:d.catalogToken,sourceId:null,values:{[d.definitions[0].id]:'1000'}});
  await periods.savePeriodConfiguration(master,{gameId:game,operationId:randomUUID(),expectedRevision:0,count:3,label:'Semana',durationSeconds:600});
  return {game,campaign};
 }
 const kit=[
  {name:'Visión',type:'active',description:'DESCRIPCION-PRIVADA',condition:'',useLimit:1,useScope:'game'},
  {name:'Freno',type:'interruption',description:'Frena',condition:'',useLimit:1,useScope:'round'},
  {name:'Escudo',type:'passive',description:'Protege',condition:'',useLimit:null,useScope:null},
  {name:'Apoyo',type:'support',description:'Ayuda',condition:'',useLimit:null,useScope:null},
  {name:'Única',type:'revelation',description:'Revela',condition:'',useLimit:1,useScope:'game'},
 ];
 async function makeCard(f,name,emoji){const scope={kind:'campaign',id:f.campaign};
  await cards.saveCard(scope,master,{fields:{name,department:name,description:'',responsibilities:'x',publicInformation:'',visualIdentity:emoji,privateInformation:'',individualObjective:'',secretObjective:'SECRET-'+name},structure:{configuredModifiers:[],abilities:kit,weaknesses:[],restrictions:[]}});
  const b=(await cards.readCards(scope,master)).cards.find(c=>c.name===name);await cards.addCardToGame(f.game,master,b.id);return (await cards.readCards({kind:'game',id:f.game},master)).cards.find(c=>c.name===name);}
 const a=await fixture();
 const engineering=await makeCard(a,'Engineering','🛠️'),finance=await makeCard(a,'Finance','💰');
 const assign=(card,email)=>assignment.changeAssignment(master,{gameId:a.game,cardId:card.id,email,operation:'add',assignmentId:'',expectedRevision:0});
 await assign(engineering,'one@test.test');await assign(engineering,'two@test.test');await assign(finance,'three@test.test');
 const d=await prep.readPreparation(a.game,master);await start.startGame(master,{gameId:a.game,operationId:randomUUID(),expectedRevision:d.revision,catalogToken:d.catalogToken,expectedPeriodRevision:1});
 const roundOp=async(sequence,operation)=>{const r=(await rounds.readRounds(a.game,master)).rounds.find(x=>x.sequence===sequence);await rounds.mutateRound(master,{gameId:a.game,roundId:r.id,operation,operationId:randomUUID(),expectedRevision:r.revision});};
 const use=(actor,index,operationId=randomUUID())=>abilities.spendAbility(actor,{gameId:a.game,abilityIndex:index,operationId});
 const card=async actor=>(await students.readAssignedCard(a.game,actor)).abilities;

 // Only with a period running.
 await assert.rejects(use(s1,0),/período en curso/);
 assert.equal((await card(s1))[0].usable,false);
 await roundOp(1,'start');
 assert.equal((await card(s1))[0].usable,true);
 console.log('PASS abilities are used only while a period is running');

 // The quota is the department's: one member spends it for everyone. A retry with the same operation spends nothing.
 const op=randomUUID();assert.equal((await use(s1,0,op)).replayed,false);assert.equal((await use(s1,0,op)).replayed,true);
 await assert.rejects(use(s2,0),/ya no tiene usos/);
 await assert.rejects(use(s2,0,op),/Operación inválida/,'the same operation from another member is refused');
 let s2card=await card(s2);assert.equal(s2card[0].exhausted,true);assert.deepEqual([...s2card[0].periods],['Semana 1']);assert.equal(s2card[0].remaining,0);
 assert.equal((await card(s3))[0].exhausted,false,'another department keeps its own quota');
 assert.equal((await sql`select count(*) from card_ability_uses where card_id=${engineering.id}`)[0].count,'1');
 console.log('PASS shared quota per department; idempotent per operation; other departments untouched');

 // Passive abilities are never used; whoever has no card in the game cannot use anything.
 await assert.rejects(use(s1,2),/pasivas/);assert.equal((await card(s1))[2].passive,true);
 for(const actor of [master,co,observer])await assert.rejects(use(actor,3),/No tenés una ficha/);
 await assert.rejects(use(s1,9),/no existe/);
 await assert.rejects(abilities.spendAbility(s1,{gameId:a.game,abilityIndex:-1,operationId:randomUUID()}),/Habilidad inválida/);
 await assert.rejects(abilities.spendAbility(s1,{gameId:'x',abilityIndex:0,operationId:randomUUID()}),/Partida/);
 // Without a limit: free use.
 await use(s1,3);await use(s2,3);assert.equal((await card(s1))[3].remaining,null);assert.equal((await card(s1))[3].exhausted,false);
 console.log('PASS passive and unknown abilities refused; only members of the department; unlimited abilities stay free');

 // "Por ronda": spent in this period, back in the next one.
 await use(s1,1);await assert.rejects(use(s2,1),/ya no tiene usos/);
 await roundOp(1,'finish');await assert.rejects(use(s2,1),/período en curso/);
 await roundOp(2,'start');assert.equal((await card(s2))[1].remaining,1);await use(s2,1);
 assert.deepEqual([...(await card(s1))[1].periods],['Semana 1','Semana 2']);
 assert.equal((await card(s1))[0].exhausted,true,'"por partida" stays spent in the next period');
 console.log('PASS "por ronda" comes back with each period; "por partida" does not');

 // Two members at the same time on the last use: exactly one wins (the card row is locked).
 const race=await Promise.allSettled([use(s1,4),use(s2,4)]);
 assert.equal(race.filter(r=>r.status==='fulfilled').length,1);assert.match(race.find(r=>r.status==='rejected').reason.message,/ya no tiene usos/);
 console.log('PASS concurrent last use: one wins, the other gets "sin usos"');

 // Paused game: no use.
 await roundOp(2,'pause');await assert.rejects(use(s1,3),/período en curso/);await roundOp(2,'resume');

 // The wall: "<emoji> <Departamento> usó <Habilidad> · <Período>", never the description or the remaining uses.
 const wall=async actor=>(await dashboards.readDashboard(a.game,actor)).wall.filter(w=>w.kind==='ability');
 const titles=(await wall(s3)).map(w=>w.title);
 assert(titles.includes('🛠️ Engineering usó Visión · Semana 1'),titles.join(' | '));
 assert(titles.includes('🛠️ Engineering usó Freno · Semana 2'));
 assert.equal(JSON.stringify(await wall(s3)).includes('DESCRIPCION-PRIVADA'),false);assert.equal(/Quedan|usos|SECRET/.test(JSON.stringify(await wall(s3))),false);
 assert.deepEqual((await wall(observer)).map(w=>w.title).sort(),titles.sort(),'same wall for every viewer');
 console.log('PASS wall: emoji, department, ability and period; no description, no remaining uses, no secret');

 // Undo: Master or Co-Master, while active or paused. The use stops counting and leaves the wall; Registros keeps both.
 const control=await abilities.readGameAbilityUses(a.game,co);assert.equal(control.canUndo,true);
 const vision=control.uses.find(u=>u.ability==='Visión');
 for(const actor of [s1,observer])await assert.rejects(abilities.undoAbilityUse(actor,{gameId:a.game,useId:vision.id}));
 await assert.rejects(abilities.readGameAbilityUses(a.game,observer));await assert.rejects(abilities.readGameAbilityUses(a.game,s1));
 assert.equal((await abilities.undoAbilityUse(co,{gameId:a.game,useId:vision.id})).changed,true);
 assert.equal((await abilities.undoAbilityUse(master,{gameId:a.game,useId:vision.id})).changed,false);
 assert.equal((await card(s2))[0].remaining,1,'the use is back for the department');
 assert.equal((await wall(s3)).some(w=>w.title.includes('Visión')),false,'an undone use leaves the wall');
 const history=recordsDomain.composeRecords(await recordsRepo.readRecordsSource(a.game,observer)).events.filter(e=>e.kind==='ability').map(e=>e.title);
 assert(history.includes('Engineering usó Visión'));assert(history.includes('Uso deshecho: Engineering · Visión'));
 console.log('PASS undo by Master or Co-Master; the use comes back, leaves the wall and stays in Registros as undone');

 // The action answers in Spanish.
 sessionActor=s1;assert.equal((await actions.spendAbilityAction(a.game,0,randomUUID())).ok,true);
 const refused=await actions.spendAbilityAction(a.game,0,randomUUID());assert.equal(refused.ok,false);assert.match(refused.message,/ya no tiene usos/);
 sessionActor=null;assert.match((await actions.spendAbilityAction(a.game,0,randomUUID())).message,/sesión/);
 console.log('PASS action: messages in Spanish, session required');

 // The database alone: quota, immutability, undo only by staff, delete only through the audited deletion.
 const current=(await sql`select id from rounds where game_id=${a.game} and status='active'`)[0].id;
 const direct=(actor,index)=>sql`insert into card_ability_uses(operation_id,game_id,campaign_id,card_id,ability_index,ability_name,round_id,round_sequence,period_label,actor_id) values(${randomUUID()},${a.game},${a.campaign},${engineering.id},${index},'x',${current},99,'x',${actor})`;
 await assert.rejects(direct(s1,0),/ABILITY_QUOTA_EXHAUSTED/);await assert.rejects(direct(s1,2),/ABILITY_IS_PASSIVE/);await assert.rejects(direct(s3,3),/Current card assignment required/);
 await direct(s1,3);const row=(await sql`select ability_name,round_sequence,period_label from card_ability_uses where card_id=${engineering.id} and ability_index=3 order by used_at desc limit 1`)[0];
 assert.deepEqual({...row},{ability_name:'Apoyo',round_sequence:2,period_label:'Semana'},'the database fills the snapshot');
 const anyUse=(await sql`select id from card_ability_uses where card_id=${engineering.id} and undone_at is null limit 1`)[0].id;
 await assert.rejects(sql`update card_ability_uses set ability_name='Otra' where id=${anyUse}`,/immutable/);
 await assert.rejects(sql`update card_ability_uses set undone_by=${s1} where id=${anyUse}`,/ABILITY_USE_UNDO_REQUIRES_MASTER/);
 await assert.rejects(sql`delete from card_ability_uses where id=${anyUse}`,/immutable/);
 console.log('PASS database: quota, passive, membership, snapshot, immutability, undo only by Master or Co-Master, no delete');

 // Reset discards every use (history kept, quotas back); Delete removes them with the game.
 const used=Number((await sql`select count(*) from card_ability_uses where game_id=${a.game}`)[0].count);
 await lifecycle.resetGame(master,{confirmName:await nameOf(a.game),gameId:a.game,operationId:randomUUID()});
 assert.equal(Number((await sql`select count(*) from card_ability_uses where game_id=${a.game} and discarded_at is not null`)[0].count),used);
 const afterReset=recordsDomain.composeRecords(await recordsRepo.readRecordsSource(a.game,master)).events.filter(e=>e.kind==='ability');
 assert(afterReset.length>0&&afterReset.every(e=>e.discardedByResetId!==null),'discarded uses stay in Registros, marked');
 // #155: a game that was played is never deleted: its uses stay, the server and the database refuse it.
 await assert.rejects(lifecycle.deleteGame(master,{confirmName:await nameOf(a.game),gameId:a.game,operationId:randomUUID()}),/ya se jugó/);
 assert.notEqual((await sql`select count(*) from card_ability_uses where game_id=${a.game}`)[0].count,'0');
 console.log('PASS Reset discards the uses (kept in Registros); a played game is never deleted, its uses stay');
}
main().then(()=>sql.end()).catch(async e=>{console.error(e);process.exitCode=1;await sql.end();});
