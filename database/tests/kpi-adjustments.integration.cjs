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

// #95 (0040, D-54): adjusting a KPI by new value, amount or percent, with a public reason; the database checks the
// result; the wall says how it was made ("El Master" also for a Co-Master); Registros say who (name and role).
async function main() {
 await sql.unsafe('CREATE SCHEMA auth; CREATE TABLE auth.users(id uuid PRIMARY KEY,email text,raw_user_meta_data jsonb);');
 const migrate=async file=>sql.begin(async tx=>{for(const statement of fs.readFileSync(root+'/database/migrations/'+file,'utf8').replace(/^\uFEFF/,'').split('--> statement-breakpoint'))if(statement.trim())await tx.unsafe(statement);});
 for(const file of fs.readdirSync(root+'/database/migrations').filter(f=>f.endsWith('.sql')).sort())await migrate(file);
 await sql.unsafe("ALTER TABLE games ALTER COLUMN goals_required SET DEFAULT false");
 const master=randomUUID(),co=randomUUID(),company=randomUUID(),campaign=randomUUID();
 await sql`INSERT INTO auth.users VALUES(${master},'adj-master@test.test','{"display_name":"Marta Master"}')`;await sql`INSERT INTO auth.users VALUES(${co},'adj-co@test.test','{"display_name":"Carlos Co"}')`;
 const institution=await require('./institution-fixture.cjs')(sql,[master,co],master);
 await sql`INSERT INTO companies(id,name,created_by,institution_id) VALUES(${company},'Adj',${master},${institution})`;
 await sql`INSERT INTO campaigns(id,company_id,name,created_by) VALUES(${campaign},${company},'Campaign',${master})`;
 await addRoles(sql,campaign,[[master,'master'],[co,'co_master']]);
 const module=name=>load(base+'/src/features/'+name+'.ts');
 const games=module('games/repositories/game.repository'),start=module('games/repositories/start-game.repository');
 const prep=module('preparation/repositories/preparation.repository'),manage=module('preparation/repositories/kpi-management.repository'),periods=module('rounds/repositories/period-configuration.repository');
 const rounds=module('rounds/repositories/round.repository'),kpiRepo=module('kpis/repositories/game-kpi.repository'),dashboards=module('dashboard/repositories/dashboard.repository');
 const recordsRepo=module('records/repositories/records.repository'),recordsDomain=module('records/domain/record'),actions=load(base+'/src/features/kpis/application/game-kpi-actions.ts');
 const game=(await games.createGame({campaignId:campaign,profileId:master,name:'Game',type:'custom'})).game.id;
 let d=await prep.readPreparation(game,master);
 await manage.mutateKpi(master,{gameId:game,operationId:randomUUID(),operation:'create_kpi',definition:{key:'cash',name:'Fondos',unit:'ARS',precision:0,required:true,allowsNegative:false,valueType:'numeric',ordinalOptions:[]},expectedRevision:d.revision,catalogToken:d.catalogToken});
 d=await prep.readPreparation(game,master);
 await manage.mutateKpi(master,{gameId:game,operationId:randomUUID(),operation:'create_kpi',definition:{key:'stock',name:'Inventario',unit:'nivel',precision:0,required:true,allowsNegative:false,valueType:'ordinal',ordinalOptions:[{key:'low',label:'Bajo',position:0},{key:'high',label:'Alto',position:1}]},expectedRevision:d.revision,catalogToken:d.catalogToken});
 d=await prep.readPreparation(game,master);const cash=d.definitions.find(k=>k.valueType==='numeric').id,stock=d.definitions.find(k=>k.valueType==='ordinal').id;
 await prep.writePreparation(master,{gameId:game,operationId:randomUUID(),operation:'save_values',expectedRevision:d.revision,catalogToken:d.catalogToken,sourceId:null,values:{[cash]:'200',[stock]:'low'}});
 await periods.savePeriodConfiguration(master,{gameId:game,operationId:randomUUID(),expectedRevision:0,count:2,label:'Semana',durationSeconds:600});
 d=await prep.readPreparation(game,master);await start.startGame(master,{gameId:game,operationId:randomUUID(),expectedRevision:d.revision,catalogToken:d.catalogToken,expectedPeriodRevision:1});
 const r=(await rounds.readRounds(game,master)).rounds[0];await rounds.mutateRound(master,{gameId:game,roundId:r.id,operation:'start',operationId:randomUUID(),expectedRevision:r.revision});
 const adjust=async(actor,extra)=>{const c=await kpiRepo.readGameKpiControls(game,actor);return kpiRepo.updateGameKpi(actor,{gameId:game,operationId:randomUUID(),kpiDefinitionId:cash,roundId:c.activeRoundId,expectedRevision:c.revision,expectedRoundRevision:c.activeRoundRevision,rawValue:'',...extra});};
 const value=async()=>(await sql`select v.value from game_state_values v join game_state_sets s on s.id=v.state_set_id where s.game_id=${game} and s.phase='current' and v.kpi_definition_id=${cash}`)[0].value;

 // Percent: rounded to the KPI precision, halves away from zero. Amount: exact. The server never trusts a result.
 await adjust(master,{mode:'percent',rawQuantity:'-10',reason:'  Huelga   de transporte '});assert.equal(await value(),'180');
 await adjust(co,{mode:'amount',rawQuantity:'25'});assert.equal(await value(),'205');
 await adjust(master,{mode:'percent',rawQuantity:'10'});assert.equal(await value(),'226','205 x 1.1 = 225.5 -> 226');
 await adjust(master,{mode:'value',rawValue:'150'});assert.equal(await value(),'150');
 await assert.rejects(adjust(master,{mode:'amount',rawQuantity:'-151'}),/negativos/,'the result is validated like any new value');
 await assert.rejects(adjust(master,{mode:'amount',rawQuantity:'0.5'}),/decimales/);
 await assert.rejects(adjust(master,{mode:'percent',rawQuantity:'1001'}),/−100 a 1000/);
 await assert.rejects(adjust(master,{mode:'value',rawValue:'160',reason:'x'.repeat(121)}),/120/);
 await assert.rejects(adjust(master,{mode:'value',rawValue:'160',reason:'a\nb'}),/una sola línea/);
 const stockAdjust=async extra=>{const c=await kpiRepo.readGameKpiControls(game,master);return kpiRepo.updateGameKpi(master,{gameId:game,operationId:randomUUID(),kpiDefinitionId:stock,roundId:c.activeRoundId,expectedRevision:c.revision,expectedRoundRevision:c.activeRoundRevision,rawValue:'high',...extra});};
 await assert.rejects(stockAdjust({mode:'percent',rawQuantity:'10'}),/solo admite valor nuevo/);await stockAdjust({mode:'value'});
 const rows=await sql`select adjust_mode,adjust_amount::text as amount,public_reason from game_kpi_changes where game_id=${game} and source='manual' order by created_at`;
 assert.deepEqual(rows.map(x=>[x.adjust_mode,x.amount,x.public_reason]),[['percent','-10','Huelga de transporte'],['amount','25',null],['percent','10',null],['value',null,null],['value',null,null]]);
 console.log('PASS adjust by percent (rounded), amount (exact) and new value; result validated; reason cleaned; level KPIs only by value');

 // The database checks the adjustment by itself.
 const last=(await sql`select * from game_kpi_changes where game_id=${game} and source='manual' order by created_at desc limit 1`)[0];
 const forged=(mode,amount,after,reason=null)=>sql.begin(async t=>{await t`update game_state_sets set revision=revision+1,updated_by=${master} where game_id=${game} and phase='current'`;
  const [s]=await t`select id,revision from game_state_sets where game_id=${game} and phase='current'`;
  await t`insert into game_kpi_changes(operation_id,game_id,campaign_id,state_set_id,round_id,kpi_definition_id,actor_id,revision,request_hash,before,after,adjust_mode,adjust_amount,public_reason)
   values(${randomUUID()},${game},${campaign},${s.id},${last.round_id},${cash},${master},${s.revision},'x',${JSON.stringify({value:'150',ordinalKey:null})}::jsonb,${JSON.stringify({value:after,ordinalKey:null})}::jsonb,${mode},${amount},${reason})`;});
 await assert.rejects(forged('amount','10','999'),/KPI_ADJUSTMENT_INVALID/);
 await assert.rejects(forged('percent','10','166'),/KPI_ADJUSTMENT_INVALID/,'150 x 1.1 = 165');
 await assert.rejects(forged('percent','10.555','166'),/KPI_ADJUSTMENT_INVALID|adjust_valid/);
 await assert.rejects(forged('amount','0','150'),/adjust_valid/);
 await assert.rejects(forged(null,null,'151','Sin forma'),/KPI_ADJUSTMENT_INVALID/);
 await assert.rejects(forged('value',null,'151','  espacios  '),/reason_valid/);
 console.log('PASS database: amount and percent must match the result; reason only with a mode, trimmed, one line');

 // The wall: the sentence by mode, "El Master" also for the Co-Master, the reason as title; Registros say who.
 const wall=(await dashboards.readDashboard(game,master)).wall.filter(w=>w.kind==='master_change');
 const titles=wall.map(w=>[w.title,w.body]);
 assert(titles.some(([t,b])=>t==='Huelga de transporte'&&b==='El Master aplicó −10 % a Fondos'),JSON.stringify(titles));
 assert(titles.some(([t])=>t==='El Master sumó 25 ARS a Fondos'),'the Co-Master shows as "El Master"');
 assert(titles.some(([t])=>t==='El Master ajustó Fondos: −76 ARS (−33,63 %)'),JSON.stringify(titles));
 const events=recordsDomain.composeRecords(await recordsRepo.readRecordsSource(game,master)).events.filter(e=>e.kind==='manual');
 assert(events.some(e=>e.actor==='Carlos Co (Co-Master)'&&/Monto · 25/.test(e.description)),JSON.stringify(events.map(e=>[e.actor,e.description])));
 assert(events.some(e=>e.actor==='Marta Master (Master)'&&/Porcentaje · -10 % · Motivo: Huelga de transporte/.test(e.description)));
 console.log('PASS wall sentences and reason title ("El Master" for everyone); Registros with name and role');

 // The action: modes from the form, Spanish messages.
 sessionActor=master;const c=await kpiRepo.readGameKpiControls(game,master);
 const form=o=>{const m=new Map(Object.entries({gameId:game,operationId:randomUUID(),kpiDefinitionId:cash,roundId:c.activeRoundId,revision:String(c.revision),roundRevision:String(c.activeRoundRevision),...o}));return {get:k=>m.has(k)?m.get(k):null};};
 assert.match((await actions.updateGameKpiAction({},form({mode:'sideways'}))).error,/Elegí cómo/);
 assert.match((await actions.updateGameKpiAction({},form({mode:'amount',quantity:'5',reason:'Bono'}))).success,/guardado/);
 sessionActor=null;
 console.log('PASS action: mode validated, amount saved with its reason');
}
main().then(()=>sql.end()).catch(async e=>{console.error(e);process.exitCode=1;await sql.end();});
