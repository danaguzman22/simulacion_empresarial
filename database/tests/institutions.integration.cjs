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

async function main() {
 await sql.unsafe('CREATE SCHEMA auth; CREATE TABLE auth.users(id uuid PRIMARY KEY,email text,raw_user_meta_data jsonb);');
 const migrate=async file=>sql.begin(async tx=>{for(const statement of fs.readFileSync(root+'/database/migrations/'+file,'utf8').replace(/^\uFEFF/,'').split('--> statement-breakpoint'))if(statement.trim())await tx.unsafe(statement);});
 for(const file of fs.readdirSync(root+'/database/migrations').filter(f=>f.endsWith('.sql')&&Number(f.slice(0,4))<30).sort())await migrate(file);
 const master=randomUUID(),student=randomUUID(),co=randomUUID(),late=randomUUID(),otherAdmin=randomUUID();
 for(const [id,email]of [[master,'master@test.test'],[student,'student@test.test'],[co,'co@test.test'],[late,'late@test.test'],[otherAdmin,'admin@test.test']])await sql`insert into auth.users values(${id},${email},'{"role":"admin"}')`;
 const company=randomUUID(),campaign=randomUUID(),game=randomUUID(),baseCard=randomUUID(),card=randomUUID();
 await sql`insert into companies(id,name,created_by) values(${company},'Legacy company',${master})`;
 await sql`insert into campaigns(id,company_id,name,created_by) values(${campaign},${company},'Legacy campaign',${master})`;
 await addRoles(sql,campaign,[[master,'master'],[co,'co_master']]);
 await sql`insert into games(id,campaign_id,sequence,name) values(${game},${campaign},0,'Legacy game')`;
 await sql`insert into campaign_role_cards(id,campaign_id,name,created_by,updated_by) values(${baseCard},${campaign},'Engineering',${master},${master})`;
 await sql`insert into game_role_cards(id,game_id,campaign_id,source_card_id,name,private_information,secret_objective,created_by,updated_by) values(${card},${game},${campaign},${baseCard},'Engineering','PRIVATE','SECRET',${master},${master})`;
 await sql`insert into game_card_assignments(game_id,campaign_id,card_id,profile_id,updated_by) values(${game},${campaign},${card},${student},${master})`;
 const baseline={};for(const t of ['companies','campaigns','games','campaign_members','game_role_cards','game_card_assignments','profiles'])baseline[t]=await sql.unsafe('select to_jsonb(t) row from '+t+' t order by id');
 await migrate('0030_institutions.sql');
 for(const t of Object.keys(baseline))assert.deepEqual(await sql.unsafe("select to_jsonb(t)"+(t==='companies'?"-'institution_id'":"")+' row from '+t+' t order by id'),baseline[t]);
 assert.equal((await sql`select * from institutions`).length,0);assert.equal((await sql`select * from institution_members`).length,0);
 await migrate('0031_card_secret_reveals.sql');
 // Not about D-33 (0033): games created here start with optional goals, as before 0033.
 await migrate('0032_rule_effect_messages.sql');await migrate('0033_section_requirements.sql');await migrate('0034_nexus_admin.sql');await migrate('0035_card_archetype.sql');await sql.unsafe("ALTER TABLE games ALTER COLUMN goals_required SET DEFAULT false");
 await migrate('0039_card_ability_uses.sql');/* #23: the app reads ability uses (0039) */
 await migrate('0040_kpi_adjustments.sql');/* #95: the app records how a KPI was adjusted (0040) */
 const module=n=>load(base+'/src/features/'+n+'.ts');
 const repo=module('institutions/repositories/institution.repository'),companyRepo=module('companies/repositories/company.repository'),assignment=module('students/repositories/assignment.repository'),students=module('students/repositories/student.repository');
 const teacher=module('auth/repositories/teacher-access.repository'),prep=module('preparation/repositories/preparation.repository'),manage=module('preparation/repositories/kpi-management.repository'),periods=module('rounds/repositories/period-configuration.repository'),start=module('games/repositories/start-game.repository'),rounds=module('rounds/repositories/round.repository'),lifecycle=module('games/repositories/game-lifecycle.repository');
 assert.equal(await teacher.isTeacherAccount(master),true);assert.equal(await teacher.isTeacherAccount(student),false);
 assert.equal((await students.listAssignedGames(student)).length,1);
 await prep.readPreparation(game,co);
 await assert.rejects(companyRepo.createCompany({name:'Legacy bypass',createdBy:master,institutionId:''}));
 const add=(actor=master,email='late@test.test')=>assignment.changeAssignment(actor,{gameId:game,cardId:card,email,operation:'add',assignmentId:'',expectedRevision:0});
 await assert.rejects(add(),/vinculaci/);
 await assert.rejects(sql`insert into campaign_members(campaign_id,profile_id,role) values(${campaign},${late},'master')`);
 await assert.rejects(sql`insert into companies(name,created_by) values('No institution',${master})`);
 await assert.rejects(module('campaigns/repositories/campaign.repository').createCampaign({companyId:company,createdBy:master,name:'Forbidden'}));
 let p=await prep.readPreparation(game,master);await manage.mutateKpi(master,{gameId:game,operationId:randomUUID(),operation:'create_kpi',definition:{key:'cash',name:'Cash',unit:'ARS',precision:2,required:true,allowsNegative:false,valueType:'numeric',ordinalOptions:[]},expectedRevision:p.revision,catalogToken:p.catalogToken});
 p=await prep.readPreparation(game,master);await prep.writePreparation(master,{gameId:game,operationId:randomUUID(),operation:'save_values',expectedRevision:p.revision,catalogToken:p.catalogToken,sourceId:null,values:{[p.definitions[0].id]:'500'}});
 await periods.savePeriodConfiguration(master,{gameId:game,operationId:randomUUID(),expectedRevision:0,count:1,label:'Round',durationSeconds:60});
 async function begin(){const d=await prep.readPreparation(game,master);return start.startGame(master,{gameId:game,operationId:randomUUID(),expectedRevision:d.revision,catalogToken:d.catalogToken,expectedPeriodRevision:1});}
 await begin();assert.equal((await students.readAssignedCard(game,student)).card.privateInformation,'PRIVATE');
 await lifecycle.resetGame(master,{confirmName:await nameOf(game),gameId:game,operationId:randomUUID()});
 assert.equal((await sql`select institution_id from companies where id=${company}`)[0].institution_id,null);
 assert.equal((await sql`select * from game_card_assignments where game_id=${game}`).length,1);
 assert.equal(await students.readAssignedCard(game,student),null);
 console.log('PASS upgrade 0029 -> 0030: original data and legacy permissions preserved; Start/Reset work while unlinked; no new grants');
 const i=await require('./institution-fixture.cjs')(sql,[master],master),j=await require('./institution-fixture.cjs')(sql,[otherAdmin],otherAdmin);
 const mine=await repo.myInstitutions(student,'Test');assert.equal(mine.memberships.length,0);assert.equal(mine.results.length,2);
 // #165: "Unirme" without a search lists the institutions (same data as the search, by name, at most 30); the other screens do not.
 const browse=await repo.myInstitutions(student,'',true),all=(await sql`select name from institutions order by name, id limit 30`).map(r=>r.name);assert.deepEqual(browse.results.map(r=>r.name),all);assert(browse.results.length>=2);
 assert.equal((await repo.myInstitutions(student,'')).results.length,0);
 await Promise.all([repo.requestAccess(student,i,'Request'),repo.requestAccess(student,i,'Duplicate')]);
 let request=(await sql`select * from institution_access_requests where profile_id=${student} and institution_id=${i}`)[0];
 assert.equal((await sql`select * from institution_access_requests where profile_id=${student} and institution_id=${i}`).length,1);
 await assert.rejects(repo.resolveRequest(student,i,request.id,'approved'));
 sessionActor=student;
 const forged=await module('institutions/application/institution-actions').institutionAction({},new Map(Object.entries({institutionId:i,requestId:request.id,operation:'approved',actorId:master,role:'admin'})));
 assert(!forged.message.includes('correctamente'));
 const invalid=await module('institutions/application/institution-actions').institutionAction({},new Map(Object.entries({institutionId:i,operation:'admin'})));
 assert(!invalid.message.includes('correctamente'));sessionActor=null;
 await assert.rejects(repo.resolveRequest(otherAdmin,i,request.id,'approved'));
 assert.equal((await sql`select * from institution_members where profile_id=${student}`).length,0);
 assert.equal((await repo.readInstitution(master,i)).requests[0].email,'student@test.test');
 // #170: the Panel notice counts the same pending requests the detail lists, only for the admins of that institution.
 assert.equal(JSON.stringify((await repo.pendingRequestsByInstitution(master)).filter(r=>r.id===i).map(r=>r.count)),'[1]');
 assert.equal((await repo.pendingRequestsByInstitution(student)).length,0);
 assert.equal((await repo.pendingRequestsByInstitution(otherAdmin)).some(r=>r.id===i),false);
 await assert.rejects(repo.readInstitution(student,i));
 await repo.resolveRequest(master,i,request.id,'rejected');
 assert.equal((await sql`select * from institution_members where profile_id=${student}`).length,0);
 assert.equal(await repo.hasActiveMembership(student),false,'rejected request grants no membership');
 await repo.requestAccess(student,i,'Again');request=(await sql`select * from institution_access_requests where profile_id=${student} and status='pending'`)[0];
 // Deliberate failure at request resolution must roll back the membership insert.
 await sql.unsafe("create function test_reject_resolution() returns trigger language plpgsql as $$ begin raise exception 'injected failure'; end $$; create trigger zz_test_resolution before update on institution_access_requests for each row execute function test_reject_resolution();");
 await assert.rejects(repo.resolveRequest(master,i,request.id,'approved'));
 assert.equal((await sql`select * from institution_members where profile_id=${student}`).length,0);
 await sql.unsafe('drop trigger zz_test_resolution on institution_access_requests; drop function test_reject_resolution();');
 await Promise.all([repo.resolveRequest(master,i,request.id,'approved'),repo.resolveRequest(master,i,request.id,'approved')]);
 const [studentMember]=await sql`select * from institution_members where profile_id=${student} and institution_id=${i}`;assert.equal(studentMember.role,'member');
 // #74: an active member cannot request access again, and "Mis solicitudes" shows one row per institution (latest request).
 await assert.rejects(repo.requestAccess(student,i,'Already member'),/Ya sos miembro/);
 assert((await sql`select count(*)::int n from institution_access_requests where profile_id=${student} and institution_id=${i}`)[0].n>1,'history keeps every request');
 const latestRequests=(await repo.myInstitutions(student,'')).requests.filter(r=>r.institutionId===i);assert.equal(latestRequests.length,1);assert.equal(latestRequests[0].status,'approved');
 // The student kept its pre-0030 assignment, so it is a participant: no welcome message.
 sessionActor=student;assert.deepEqual({...await module('auth/application/get-experiences').getExperiences()},{teacher:false,participant:true,member:true});sessionActor=null;
 assert.equal((await repo.readInstitution(student,i)).requests.length,0);
 assert.equal((await repo.readInstitution(student,i)).members.length,0);
 assert.equal(await teacher.isTeacherAccount(student),false);
 await assert.rejects(companyRepo.createCompany({name:'Escalation',institutionId:i,createdBy:student}));
 await repo.requestAccess(student,j,'Second institution');const [second]=await sql`select * from institution_access_requests where profile_id=${student} and institution_id=${j}`;await repo.resolveRequest(otherAdmin,j,second.id,'approved');
 assert.equal((await repo.myInstitutions(student,'')).memberships.length,2);
 console.log('PASS pending/duplicate/rejected/approved requests; approval atomic rollback/replay; multiple institutions; no automatic teacher/card permissions; no email disclosure to members');
 await assert.rejects(repo.linkLegacyCompany(master,i,company),/docentes/);
 await repo.requestAccess(co,i,'Teacher');const [coRequest]=await sql`select * from institution_access_requests where profile_id=${co}`;await repo.resolveRequest(master,i,coRequest.id,'approved');
 await assert.rejects(repo.linkLegacyCompany(otherAdmin,j,company));
 await repo.linkLegacyCompany(master,i,company);
 assert.equal((await sql`select institution_id from companies where id=${company}`)[0].institution_id,i);
 await assert.rejects(sql`update companies set institution_id=null where id=${company}`);
 await assert.rejects(add(),/aprobada/);
 await repo.requestAccess(late,i,'Late participant');const [lateRequest]=await sql`select * from institution_access_requests where profile_id=${late}`;await repo.resolveRequest(master,i,lateRequest.id,'approved');
 // Freshly approved, without games or teaching permissions: /acceso shows the welcome message.
 // Spread copies the vm-realm object so deepStrictEqual does not compare prototypes.
 const lateExperiences=async()=>{sessionActor=late;try{return {...await module('auth/application/get-experiences').getExperiences()};}finally{sessionActor=null;}};
 assert.deepEqual(await lateExperiences(),{teacher:false,participant:false,member:true});
 await add();await assert.rejects(add(student));
 assert.deepEqual(await lateExperiences(),{teacher:false,participant:true,member:true},'once assigned, the welcome gives way to the games');
 const newCompany=await companyRepo.createCompany({name:'New company',description:null,createdBy:master,institutionId:i});assert.equal(newCompany.institutionId,i);
 await assert.rejects(companyRepo.createCompany({name:'Cross tenant',createdBy:master,institutionId:j}));
 await begin();assert.equal((await students.readAssignedCard(game,student)).card.privateInformation,'PRIVATE');assert(!JSON.stringify(await students.readAssignedCard(game,student)).includes('SECRET'));
 sessionActor=master;assert.equal((await module('auth/application/get-experiences').getExperiences()).participant,false);
 sessionActor=student;assert.equal((await module('auth/application/get-experiences').getExperiences()).teacher,false);
 // D-48: the Master is never a member of their own campaign's games.
 await assert.rejects(assignment.changeAssignment(master,{gameId:game,cardId:card,email:'master@test.test',operation:'add',assignmentId:'',expectedRevision:0}),/Master, Co-Master u Observador/);
 // A genuine dual relationship (teacher in the institution and member of a game where they have no campaign role) enables both experiences, not the login URL.
 const [lateMember]=await sql`select * from institution_members where profile_id=${late} and institution_id=${i}`;await repo.changeInstitutionMember(master,i,lateMember.id,lateMember.revision,'teacher');
 sessionActor=late;const dual=await module('auth/application/get-experiences').getExperiences();assert(dual.teacher&&dual.participant);
 await repo.changeInstitutionMember(master,i,studentMember.id,studentMember.revision,'revoke');
 assert.equal(await students.readAssignedCard(game,student),null);assert.equal((await students.listAssignedGames(student)).length,0);
 const [coMember]=await sql`select * from institution_members where profile_id=${co} and institution_id=${i}`;
 await repo.changeInstitutionMember(master,i,coMember.id,coMember.revision,'revoke');
 assert.equal(await repo.hasActiveMembership(co),false,'revoked in its only institution');
 assert.equal(await repo.hasActiveMembership(student),true,'revoked in one institution, still active in another');
 await assert.rejects(prep.readPreparation(game,co));assert.equal(await teacher.isTeacherAccount(co),false);
 await assert.rejects(repo.changeInstitutionMember(master,i,studentMember.id,studentMember.revision,'teacher'),/Recarg/);
 console.log('PASS explicit linking, no unlink/reparent, approved assignments only, cross-institution denial, dual experiences, immediate revocation and stale revision');
 await lifecycle.resetGame(master,{confirmName:await nameOf(game),gameId:game,operationId:randomUUID()});assert.equal((await sql`select * from game_card_assignments where game_id=${game}`).length,2,'student and late (D-48: the Master is not a member)');
 await begin();let r=(await rounds.readRounds(game,master)).rounds[0];await rounds.mutateRound(master,{gameId:game,roundId:r.id,operation:'start',operationId:randomUUID(),expectedRevision:r.revision});r=(await rounds.readRounds(game,master)).rounds[0];await rounds.mutateRound(master,{gameId:game,roundId:r.id,operation:'finish',operationId:randomUUID(),expectedRevision:r.revision});await lifecycle.finishGame(master,{gameId:game,operationId:randomUUID()});
 assert((await students.readAssignedCard(game,late)).game.status==='completed');
 const successor=(await module('games/repositories/game.repository').createGame({campaignId:campaign,profileId:master,name:'Successor',type:'custom'})).game.id;
 // D-34 (#87): the successor inherits only the previous members who are still active in the institution. const stillActive=await sql`select a.profile_id from game_card_assignments a join institution_members m on m.profile_id=a.profile_id and m.institution_id=${i} and m.status='active' where a.game_id=${game} order by a.profile_id`; assert.deepEqual((await sql`select profile_id from game_card_assignments where game_id=${successor} order by profile_id`).map(r=>r.profile_id),stillActive.map(r=>r.profile_id)); assert((await sql`select count(*)::int n from game_card_assignments where game_id=${game}`)[0].n>stillActive.length,'a revoked member was left out');
 for(const role of ['anon','authenticated'])for(const table of ['institutions','institution_members','institution_access_requests'])assert.equal((await sql`select has_table_privilege(${role},${table},'SELECT,INSERT,UPDATE,DELETE') as allowed`)[0].allowed,false);
 assert.equal((await sql`select has_function_privilege('authenticated','public.institution_pending_requests(uuid,uuid)','EXECUTE') allowed`)[0].allowed,false);
 console.log('PASS Reset/successor, historical reads, server-only RLS/grants; no migrations executed remotely');
}
main().then(()=>sql.end()).catch(async e=>{console.error(e);await sql.end();process.exitCode=1;});
