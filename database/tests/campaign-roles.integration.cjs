const fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
const {createRequire}=require('node:module');const {randomUUID}=require('node:crypto');
const root=path.resolve(__dirname,'../..'),base=root+'/apps/web',localRequire=createRequire(base+'/package.json');
const postgres=localRequire('postgres'),{drizzle}=localRequire('drizzle-orm/postgres-js'),ts=localRequire('typescript'),vm=require('vm');
// Only disposable local databases are accepted; never load application credentials.
const url=process.env.PREPARATION_TEST_URL;
if(!url)throw new Error('Set PREPARATION_TEST_URL to a disposable local PostgreSQL database');
const parsed=new URL(url);if(parsed.hostname!=='127.0.0.1'||!parsed.pathname.startsWith('/preparation_'))throw new Error('Only local preparation_* test databases are allowed');
const sql=postgres(url,{prepare:false,max:8,onnotice:()=>{}});
const institutionFixture=require('./institution-fixture.cjs'),{addRoles}=require('./campaign-roles-fixture.cjs');
const db=drizzle(sql);let sessionActor=null;const cache=new Map();
function load(file){file=path.resolve(file);if(cache.has(file))return cache.get(file);const exports={};cache.set(file,exports);
 const code=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,jsx:ts.JsxEmit.ReactJSX}}).outputText;
 vm.runInNewContext(code,{exports,Date,console,require:name=>{
  if(name==='server-only')return {};if(name==='next/cache')return {revalidatePath(){}};
  if(name==='@/features/auth/application/get-authenticated-user-id')return {getAuthenticatedUserId:async()=>sessionActor};
  if(name==='@/db')return {db};if(name==='@/db/schema')return load(base+'/src/db/schema/index.ts');
  if(name.startsWith('@/'))return load(base+'/src/'+name.slice(2)+(fs.existsSync(base+'/src/'+name.slice(2)+'.ts')?'.ts':'.tsx'));
  if(name.startsWith('.'))return load(path.resolve(path.dirname(file),name+(fs.existsSync(path.resolve(path.dirname(file),name+'.ts'))?'.ts':'.tsx')));
  return localRequire(name);}},{filename:file});return exports;}

// #9 (0038): campaign roles in the database. The record of every Co-Master or Observer change is true AND mandatory,
// and the Master of a campaign cannot be removed or demoted.
async function main(){
 await sql.unsafe('CREATE SCHEMA auth; CREATE TABLE auth.users(id uuid PRIMARY KEY,email text,raw_user_meta_data jsonb);');
 const migrate=async file=>sql.begin(async tx=>{for(const statement of fs.readFileSync(root+'/database/migrations/'+file,'utf8').replace(/^\uFEFF/,'').split('--> statement-breakpoint'))if(statement.trim())await tx.unsafe(statement);});
 for(const file of fs.readdirSync(root+'/database/migrations').filter(f=>f.endsWith('.sql')).sort())await migrate(file);
 const [master,co,observer,other,outsider]=Array.from({length:5},()=>randomUUID());
 for(const id of [master,co,observer,other,outsider])await sql`INSERT INTO auth.users VALUES(${id},${id+'@test.test'},'{}')`;
 const institution=await institutionFixture(sql,[master,co,observer,other],master);
 const company=randomUUID();await sql`INSERT INTO companies(id,name,created_by,institution_id) VALUES(${company},'Company',${master},${institution})`;
 const newCampaign=async()=>{const id=randomUUID();await sql`INSERT INTO campaigns(id,company_id,name,created_by) VALUES(${id},${company},'Campaign',${master})`;
  await sql`INSERT INTO campaign_members(campaign_id,profile_id,role) VALUES(${id},${master},'master')`;return id;};
 const campaign=await newCampaign();
 const record=(t,actor,person,role,operation)=>t`INSERT INTO campaign_role_changes(campaign_id,actor_id,profile_id,role,operation) VALUES(${campaign},${actor},${person},${role},${operation})`;
 const count=async()=>Number((await sql`select count(*) from campaign_members where campaign_id=${campaign}`)[0].count);

 // Mandatory: a Co-Master or Observer without its record is refused at COMMIT, and nothing stays.
 await assert.rejects(sql`INSERT INTO campaign_members(campaign_id,profile_id,role) VALUES(${campaign},${co},'co_master')`,/CAMPAIGN_ROLE_CHANGE_NOT_RECORDED/);
 await assert.rejects(sql.begin(async t=>{await t`INSERT INTO campaign_members(campaign_id,profile_id,role) VALUES(${campaign},${observer},'observer')`;}),/CAMPAIGN_ROLE_CHANGE_NOT_RECORDED/);
 assert.equal(await count(),1);
 // A record for another role or another person does not count.
 await assert.rejects(sql.begin(async t=>{await t`INSERT INTO campaign_members(campaign_id,profile_id,role) VALUES(${campaign},${co},'co_master'),(${campaign},${observer},'observer')`;await record(t,master,co,'co_master','add');}),/CAMPAIGN_ROLE_CHANGE_NOT_RECORDED/);
 assert.equal(await count(),1);
 console.log('PASS mandatory record: a Co-Master or Observer added without its own row in campaign_role_changes is refused at commit');

 // True: only the Master records, only what really happened in this transaction.
 await assert.rejects(sql.begin(async t=>{await t`INSERT INTO campaign_members(campaign_id,profile_id,role) VALUES(${campaign},${co},'co_master')`;await record(t,co,co,'co_master','add');}),/CAMPAIGN_ROLE_CHANGE_REQUIRES_MASTER/);
 await assert.rejects(sql.begin(t=>record(t,master,co,'co_master','add')),/CAMPAIGN_ROLE_CHANGE_INVALID/,'add without the role');
 await assert.rejects(sql.begin(async t=>{await t`INSERT INTO campaign_members(campaign_id,profile_id,role) VALUES(${campaign},${co},'co_master')`;await record(t,master,co,'observer','add');}),/CAMPAIGN_ROLE_CHANGE_INVALID/,'add with another role');
 await assert.rejects(sql.begin(t=>record(t,master,master,'co_master','remove')),/CAMPAIGN_ROLE_CHANGE_INVALID/,'remove of a role never held');
 await assert.rejects(sql.begin(t=>record(t,master,other,'master','add')),/CAMPAIGN_ROLE_CHANGE_INVALID|campaign_role_changes_role_valid/,'the record is only for Co-Master and Observer');
 console.log('PASS true record: only the campaign Master, only the role really given in this transaction, only Co-Master or Observer');

 // The legitimate path, also with the test fixture helper.
 await sql.begin(async t=>{await t`INSERT INTO campaign_members(campaign_id,profile_id,role) VALUES(${campaign},${co},'co_master')`;await record(t,master,co,'co_master','add');});
 await addRoles(sql,campaign,[[observer,'observer']]);
 assert.equal(await count(),3);
 const history=await sql`select actor_id,profile_id,role,operation,transaction_id is not null as tx from campaign_role_changes where campaign_id=${campaign} order by created_at`;
 assert.deepEqual(history.map(r=>[r.actor_id,r.profile_id,r.role,r.operation,r.tx]),[[master,co,'co_master','add',true],[master,observer,'observer','add',true]]);
 await assert.rejects(sql`update campaign_role_changes set role='observer'`,/immutable/);
 await assert.rejects(sql`delete from campaign_role_changes`,/immutable/);
 console.log('PASS recorded add: the role and its history (who, whom, which role, when), immutable');

 // Removing and changing a role also need their record: 'remove' for the role lost, 'add' for the role gained.
 await assert.rejects(sql`delete from campaign_members where campaign_id=${campaign} and profile_id=${observer}`,/CAMPAIGN_ROLE_CHANGE_NOT_RECORDED/);
 await assert.rejects(sql.begin(async t=>{await t`update campaign_members set role='co_master' where campaign_id=${campaign} and profile_id=${observer}`;await record(t,master,observer,'co_master','add');}),/CAMPAIGN_ROLE_CHANGE_NOT_RECORDED/,'the observer role lost needs its remove');
 await sql.begin(async t=>{await t`update campaign_members set role='co_master' where campaign_id=${campaign} and profile_id=${observer}`;await record(t,master,observer,'observer','remove');await record(t,master,observer,'co_master','add');});
 await sql.begin(async t=>{await t`delete from campaign_members where campaign_id=${campaign} and profile_id=${observer}`;await record(t,master,observer,'co_master','remove');});
 await assert.rejects(sql.begin(t=>record(t,master,observer,'co_master','remove')),/CAMPAIGN_ROLE_CHANGE_INVALID/,'a second remove for a role already removed');
 assert.equal(await count(),2);
 console.log('PASS recorded remove and role change: without their rows they are refused');

 // The Master stays: no DELETE, no demotion, no handing the row to someone else, no moving it to another campaign.
 const other_campaign=await newCampaign();
 await assert.rejects(sql`delete from campaign_members where campaign_id=${campaign} and profile_id=${master}`,/CAMPAIGN_MASTER_CANNOT_BE_REMOVED/);
 await assert.rejects(sql`update campaign_members set role='co_master' where campaign_id=${campaign} and profile_id=${master}`,/CAMPAIGN_MASTER_CANNOT_BE_REMOVED/);
 await assert.rejects(sql`update campaign_members set role='observer' where campaign_id=${campaign} and profile_id=${master}`,/CAMPAIGN_MASTER_CANNOT_BE_REMOVED/);
 await assert.rejects(sql`update campaign_members set profile_id=${other} where campaign_id=${campaign} and profile_id=${master}`,/CAMPAIGN_MASTER_CANNOT_BE_REMOVED/);
 await assert.rejects(sql`delete from campaign_members where campaign_id=${other_campaign} and role='master'`,/CAMPAIGN_MASTER_CANNOT_BE_REMOVED/);
 assert.equal((await sql`select count(*) from campaign_members where role='master' and profile_id=${master}`)[0].count,'2');
 console.log('PASS the Master of a campaign cannot be removed or demoted (delete, role, person)');

 // Only when the campaign itself goes (cascade), its Master goes with it. A campaign with role history keeps it
 // (RESTRICT), so it cannot be deleted while that history exists.
 await sql`delete from campaigns where id=${other_campaign}`;
 assert.equal((await sql`select count(*) from campaign_members where campaign_id=${other_campaign}`)[0].count,'0');
 await assert.rejects(sql`delete from campaigns where id=${campaign}`,/campaign_role_changes_campaign_fk|violates foreign key/);
 console.log('PASS cascade: deleting a campaign takes its Master; a campaign with role history keeps it');

 // D-25 and D-48 still apply: an outsider of the institution cannot get a role even with a record.
 await assert.rejects(sql.begin(async t=>{await t`INSERT INTO campaign_members(campaign_id,profile_id,role) VALUES(${campaign},${outsider},'observer')`;await record(t,master,outsider,'observer','add');}),/Approved institutional membership required/);
 console.log('PASS D-25: roles only for active members of the institution, with or without record');

 // #9: the server. Only the Master adds (by e-mail of an active member) and removes; Master and Co-Master read the
 // section; the Observer does not. Every change leaves its record.
 const roles=load(base+'/src/features/campaigns/repositories/campaign-roles.repository.ts');
 const actions=load(base+'/src/features/campaigns/application/campaign-role-actions.ts');
 const domain=load(base+'/src/features/campaigns/domain/campaign-roles.ts');
 const fresh=await newCampaign();
 const add=(actor,email,role)=>roles.changeCampaignRole(actor,{operation:'add',campaignId:fresh,email,role});
 const remove=(actor,profileId)=>roles.changeCampaignRole(actor,{operation:'remove',campaignId:fresh,profileId});
 assert.equal((await add(master,co+'@test.test','co_master')).changed,true);
 assert.equal((await add(master,co+'@TEST.test','co_master')).changed,false,'same role again: nothing changes');
 await assert.rejects(add(master,co+'@test.test','observer'),/ya tiene un rol/);
 await assert.rejects(add(co,observer+'@test.test','observer'),/Solo el Master/,'the Co-Master does not give permissions');
 await assert.rejects(add(master,outsider+'@test.test','observer'),/miembros aprobados/,'D-25: not a member of the institution');
 await assert.rejects(add(master,'nadie@test.test','observer'),/miembros aprobados/);
 assert.equal((await add(master,observer+'@test.test','observer')).changed,true);
 let view=await roles.readCampaignRoles(fresh,master);
 assert.deepEqual(view.people.map(p=>[p.profileId,p.role]),[[master,'master'],[co,'co_master'],[observer,'observer']]);assert.equal(view.canManage,true);
 assert.deepEqual(view.history.map(h=>[h.operation,h.role]),[['add','observer'],['add','co_master']]);
 assert.equal((await roles.readCampaignRoles(fresh,co)).canManage,false,'the Co-Master reads but does not manage');
 await assert.rejects(roles.readCampaignRoles(fresh,observer),/No tenés acceso/);await assert.rejects(roles.readCampaignRoles(fresh,other));
 await assert.rejects(remove(master,master),/no se lo puede quitar/);await assert.rejects(remove(co,observer),/Solo el Master/);
 assert.equal((await remove(master,observer)).changed,true);assert.equal((await remove(master,observer)).changed,false);
 view=await roles.readCampaignRoles(fresh,master);assert.deepEqual(view.history.map(h=>[h.operation,h.role]),[['remove','observer'],['add','observer'],['add','co_master']]);
 console.log('PASS server: only the Master adds by e-mail (active members, D-25) and removes; never the Master; Co-Master reads; Observer none; history');

 // The action validates what the browser sends and answers in Spanish, also for database refusals.
 const form=data=>{const f=new Map(Object.entries(data));return {get:k=>f.has(k)?f.get(k):null};};
 sessionActor=null;assert.match((await actions.campaignRoleAction({},form({}))).error,/sesión/);
 sessionActor=master;
 assert.match((await actions.campaignRoleAction({},form({operation:'add',campaignId:'x',email:'a@b.c',role:'co_master'}))).error,/Campaña/);
 assert.match((await actions.campaignRoleAction({},form({operation:'add',campaignId:fresh,email:'sin-arroba',role:'co_master'}))).error,/correo/);
 assert.match((await actions.campaignRoleAction({},form({operation:'add',campaignId:fresh,email:observer+'@test.test',role:'master'}))).error,/Co-Master u Observador/);
 assert.match((await actions.campaignRoleAction({},form({operation:'remove',campaignId:fresh,profileId:'nope'}))).error,/quitar/);
 assert.match((await actions.campaignRoleAction({},form({operation:'add',campaignId:fresh,email:observer+'@test.test',role:'observer'}))).success,/Observador/);
 assert.match((await actions.campaignRoleAction({},form({operation:'remove',campaignId:fresh,profileId:observer}))).success,/se quitó/);
 assert.equal(domain.canManageCampaignRoles('co_master'),false);assert.equal(domain.canSeeCampaignRoles('observer'),false);
 sessionActor=null;
 console.log('PASS action: browser input validated (campaign, e-mail, role, person), Spanish messages');

 // #9: the Panel of someone with a role in a company that is not theirs. "Campañas donde participo" lists the campaign
 // (company, institution, role); the owner sees it under "Mis empresas", not here. "Ir a" offers the Panel; the route
 // shows the company without a link (not theirs), so "Volver" goes to the Panel.
 const campaignsRepo=load(base+'/src/features/campaigns/repositories/campaign.repository.ts');
 const session=load(base+'/src/features/session/repositories/session.repository.ts');
 await roles.changeCampaignRole(master,{operation:'add',campaignId:fresh,email:other+'@test.test',role:'observer'});
 const shared=await campaignsRepo.findSharedCampaigns(co,institution);
 assert.deepEqual(shared.map(c=>c.id).sort(),[campaign,fresh].sort(),'both campaigns where it is Co-Master');
 {const row=shared.find(c=>c.id===fresh);assert.equal(row.role,'co_master');assert.equal(row.companyName,'Company');assert.equal(row.name,'Campaign');assert.ok(row.institutionName);}
 assert.deepEqual((await campaignsRepo.findSharedCampaigns(other,institution)).map(c=>[c.id,c.role]),[[fresh,'observer']]);
 assert.equal((await campaignsRepo.findSharedCampaigns(master,institution)).length,0,'the owner sees its campaigns under Mis empresas');
 assert.equal((await campaignsRepo.findSharedCampaigns(co,randomUUID())).length,0,'only the active institution');
 assert.equal((await campaignsRepo.findSharedCampaigns(outsider,undefined)).length,0);
 for(const person of [co,other])assert.equal((await session.readAreaAccess(person)).panel,true,'Ir a offers the Panel');
 const detail=load(base+'/src/features/campaigns/application/get-campaign-detail.ts');
 for(const [person,role] of [[co,'co_master'],[other,'observer']]){sessionActor=person;const r=await detail.getCampaignDetail(fresh);assert.equal(r.status,'found');assert.equal(r.memberRole,role);assert.equal(r.canReturnToCompany,false);}
 sessionActor=master;assert.equal((await detail.getCampaignDetail(fresh)).canReturnToCompany,true);sessionActor=null;
 console.log('PASS panel for Co-Master and Observador: shared campaigns (company, institution, role), Ir a -> Panel, company without link in the route');
}
main().then(()=>sql.end()).catch(async e=>{console.error(e);process.exitCode=1;await sql.end();});
