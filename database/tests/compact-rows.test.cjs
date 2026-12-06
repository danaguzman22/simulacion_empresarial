const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {createRequire}=require('node:module');const base=path.resolve(__dirname,'../../apps/web'),ts=createRequire(base+'/package.json')('typescript');
const load=(file,stubs={})=>{const m={};vm.runInNewContext(ts.transpileModule(fs.readFileSync(base+file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,{exports:m,require:n=>{if(n in stubs)return stubs[n];throw new Error('unexpected import '+n);}});return m;};
const teams=load('/src/features/students/domain/teams.ts');
// #174 Equipos: the summary, the name once, the initials and the search (no suggestions until typing).
const deps=[{id:'a',name:'Comercial',department:'Comercial'},{id:'b',name:'El Búho',department:'Dirección'},{id:'c',name:'Finanzas',department:''}];
assert.equal(teams.teamSummary(deps,[{cardId:'a'},{cardId:'a'},{cardId:'b'}]),'3 integrantes · 3 departamentos · 1 sin integrantes');
assert.equal(teams.teamSummary(deps.slice(0,1),[{cardId:'a'}]),'1 integrante · 1 departamento');
assert.deepEqual(JSON.parse(JSON.stringify(teams.departmentTitle(deps[0]))),{title:'Comercial',other:null},'"Comercial — Comercial" once');
assert.deepEqual(JSON.parse(JSON.stringify(teams.departmentTitle(deps[1]))),{title:'Dirección',other:'El Búho'});
assert.equal(teams.departmentTitle(deps[2]).title,'Finanzas','no department: the card name');
assert.equal(teams.initials('Ana María Pérez'),'AM');assert.equal(teams.initials('alumno1'),'A');assert.equal(teams.initials('  '),'?');
const people=[{id:'1',name:'José Núñez',email:'jose@x.com'},{id:'2',name:'Ana',email:'ana@utn.edu'}];
assert.equal(teams.matchCandidates(people,'').length,0,'nothing until typing');assert.equal(teams.matchCandidates(people,'',true).length,2,'the full list when asked');
assert.deepEqual(teams.matchCandidates(people,'nunez').map(p=>p.id),['1'],'ignores accents and case');assert.deepEqual(teams.matchCandidates(people,'UTN').map(p=>p.id),['2'],'by e-mail too');
// Metas: the condition in one line. Reglas: the effects in one line.
const goals=load('/src/features/goals/domain/goal.ts');
assert.equal(goals.goalCondition({goalType:'kpi',kpiName:'Lead Time',targetLabel:'<= 15 días'}),'Lead Time ≤ 15 días');
assert.equal(goals.goalCondition({goalType:'kpi',kpiName:'Fondos',targetLabel:'>= 5000 USD'}),'Fondos ≥ 5000 USD');
assert.equal(goals.goalCondition({goalType:'generic'}),'Evaluación manual');
const rules=load('/src/features/rules/domain/rule.ts',{'@/features/preparation/domain/preparation':{PreparationError:class extends Error{}}});
const kpis=[{id:'f',name:'Fondos',unit:'USD'},{id:'s',name:'Satisfacción',unit:null}];
assert.equal(rules.ruleSummary([{kpiId:'f',amount:'-750'}],kpis),'−750 USD en Fondos al finalizar cada período');
assert.equal(rules.ruleSummary([{kpiId:'f',amount:'+100'},{kpiId:'s',amount:'2'}],kpis),'+100 USD en Fondos, +2 en Satisfacción al finalizar cada período');
assert.equal(rules.ruleSummary([],kpis),'Sin efectos');
console.log('PASS compact rows: team summary, department name once, initials, search; goal condition; rule summary');
