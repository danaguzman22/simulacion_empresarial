const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {createRequire}=require('node:module');const base=path.resolve(__dirname,'../../apps/web'),ts=createRequire(base+'/package.json')('typescript');
const m={};vm.runInNewContext(ts.transpileModule(fs.readFileSync(base+'/src/features/secrets/domain/reveal.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,
 {exports:m,require:name=>{if(name==='@/features/preparation/domain/preparation')return {PreparationError:class extends Error{}};throw new Error('unexpected import '+name);}});
const now=new Date('2026-12-09T15:00:00Z'),past='2026-12-09T14:59:59Z',future='2026-12-09T15:10:00Z';
const r=(status,endsAt=null)=>({status,endsAt});
// D-60 (#154): the same rule as secret_reveal_execution_open (0031), with the reason when it says no.
assert.equal(m.revealClosedReason('draft',[],now),'La partida todavía no empezó.');
assert.equal(m.revealClosedReason('ready',[],now),'La partida todavía no empezó.');
assert.equal(m.revealClosedReason('paused',[r('paused')],now),'La partida está pausada.');
for(const s of ['evaluation','completed','cancelled'])assert.equal(m.revealClosedReason(s,[r('completed')],now),'La partida terminó.',s);
assert.equal(m.revealClosedReason('active',[r('active',past),r('pending')],now),'Período vencido: esperá que el Master lo cierre.');
assert.equal(m.revealClosedReason('active',[r('active',now.toISOString())],now),'Período vencido: esperá que el Master lo cierre.','ends exactly now: expired, like <= in SQL');
assert.equal(m.revealClosedReason('active',[r('completed'),r('completed')],now),'Terminaron todos los períodos.');
// Open: a period running, before the first period, between periods (same as the database today).
assert.equal(m.revealClosedReason('active',[r('active',future),r('pending')],now),null);
assert.equal(m.revealClosedReason('active',[r('pending'),r('pending')],now),null);
assert.equal(m.revealClosedReason('active',[r('completed'),r('pending')],now),null);
assert.equal(m.revealClosedReason('active',[],now),null,'no periods yet');
assert.equal(m.revealClosedReason('active',[r('completed'),r('cancelled')],now),null,'a cancelled period is not completed, like in SQL');
assert.match(m.revealClosedFallback,/No se puede revelar/);
console.log('PASS reveal reason: not started, paused, finished, expired period, all periods over; open cases match the database rule');
