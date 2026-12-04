const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {createRequire}=require('node:module');const base=path.resolve(__dirname,'../../apps/web'),ts=createRequire(base+'/package.json')('typescript');
const mod={};vm.runInNewContext(ts.transpileModule(fs.readFileSync(base+'/src/features/companies/domain/panel.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,{exports:mod});
const {panelLayout,createCompanyNotice}=mod;const plain=x=>JSON.parse(JSON.stringify(x));
// #9: a teacher keeps the form and "Mis empresas" (also empty); shared campaigns go after them.
assert.deepEqual(plain(panelLayout({canCreate:true,companies:0,shared:0})),{createForm:true,createNotice:false,companies:true,shared:false,sharedFirst:false});
assert.deepEqual(plain(panelLayout({canCreate:true,companies:2,shared:1})),{createForm:true,createNotice:false,companies:true,shared:true,sharedFirst:false});
// A Co-Master or Observador who cannot create companies: no form, a short notice, and the shared campaigns first.
assert.deepEqual(plain(panelLayout({canCreate:false,companies:0,shared:1})),{createForm:false,createNotice:true,companies:false,shared:true,sharedFirst:true});
// Someone who lost the permission but still has old companies keeps seeing them.
assert.deepEqual(plain(panelLayout({canCreate:false,companies:1,shared:0})),{createForm:false,createNotice:true,companies:true,shared:false,sharedFirst:false});
assert.match(createCompanyNotice,/Habilitar creación de empresas/);
console.log('PASS panel layout: form only for whoever can create; otherwise a notice, and shared campaigns first');
