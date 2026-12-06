const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {createRequire}=require('node:module');const base=path.resolve(__dirname,'../../apps/web'),ts=createRequire(base+'/package.json')('typescript');
const m={};vm.runInNewContext(ts.transpileModule(fs.readFileSync(base+'/src/features/students/domain/landing.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,{exports:m});
// #176: after signing in, an approved member sees Mis partidas; a pending request, the notice; nothing yet, Unirme.
assert.equal(m.participantLanding({member:true,pending:false}),'games');
assert.equal(m.participantLanding({member:true,pending:true}),'games','already a member somewhere: Mis partidas');
assert.equal(m.participantLanding({member:false,pending:true}),'pending');
assert.equal(m.participantLanding({member:false,pending:false}),'join');
assert.match(m.pendingRequestNotice,/^Tu pedido está pendiente/);assert.doesNotMatch(m.pendingRequestNotice,/te avisamos/i,'the app sends no e-mail');
// The page applies it: /alumno sends to Unirme, and Mis instituciones cards go through chooseInstitution to Mis partidas.
const page=fs.readFileSync(base+'/src/app/alumno/page.tsx','utf8');assert.match(page,/redirect\("\/instituciones\/unirme"\)/);
const list=fs.readFileSync(base+'/src/app/instituciones/(secciones)/page.tsx','utf8');assert.match(list,/action=\{chooseInstitution\}/);assert.match(list,/name="area" value="participant"/);
console.log('PASS participant landing: games, pending notice or Unirme; institution cards make it active and go to Mis partidas');
