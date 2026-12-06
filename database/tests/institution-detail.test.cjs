const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {createRequire}=require('node:module');const base=path.resolve(__dirname,'../../apps/web'),web=createRequire(base+'/package.json'),ts=web('typescript');
const code=ts.transpileModule(fs.readFileSync(base+'/src/features/institutions/components/InstitutionDetail.tsx','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,jsx:ts.JsxEmit.ReactJSX}}).outputText;
const mod={};
vm.runInNewContext(code,{exports:mod,require(name){
 if(name==='next/link')return {default:function Link(){}};
 if(name==='./InstitutionForm')return {InstitutionForm:function InstitutionForm(){}};
 if(name==='./MemberList')return {MemberList:function MemberList(){}};
 if(name==='@/components/shared/RouteBar')return {RouteBar:function RouteBar(){}};
 if(name==='@/components/shared/dark-theme'){const m={};vm.runInNewContext(ts.transpileModule(fs.readFileSync(base+'/src/components/shared/dark-theme.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,{exports:m});return m;}
 if(name==='@/features/nexus/components/InstitutionDetails')return {ContactList:function ContactList(){}};
 if(name==='@/features/nexus/domain/format'){const m={};vm.runInNewContext(ts.transpileModule(fs.readFileSync(base+'/src/features/nexus/domain/format.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,{exports:m});return m;}
 return web(name);
}});
function text(node){
 if(Array.isArray(node))return node.map(text).join('');
 if(node===null||node===undefined||typeof node==='boolean')return '';
 if(typeof node!=='object')return String(node);
 return text(node.props.children);
}
function find(node,predicate){
 if(Array.isArray(node))return node.flatMap(n=>find(n,predicate));
 if(!node||typeof node!=='object')return [];
 return [...(predicate(node)?[node]:[]),...find(node.props.children,predicate)];
}
const data=(overrides)=>({institution:{id:'inst',name:'UTN'},admins:[{name:'Admin'}],canManage:true,members:[],requests:[],legacyCompanies:[],...overrides});
const view=(overrides,section='solicitudes')=>mod.InstitutionDetail({data:data(overrides),section});
// #170: one section per screen; the tabs link to ?seccion= and "Solicitudes" carries its count.
const tabs=tree=>find(tree,n=>typeof n.props?.href==='string'&&n.props.href.includes('?seccion=')).map(n=>[n.props.href.split('=')[1],text(n)]);
const linkForms=tree=>find(tree,n=>n.props&&n.props.kind==='link');
const empty=view({});
assert.deepEqual(tabs(empty),[['solicitudes','Solicitudes0'],['miembros','Miembros0'],['contactos','Contactos']],'no "Empresas por vincular" tab without companies');
assert.match(text(empty),/Sin solicitudes pendientes/);
const pending=view({legacyCompanies:[{id:'c1',name:'nexus'},{id:'c2',name:'otra'}]});
assert.deepEqual(tabs(pending).map(t=>t[0]),['solicitudes','miembros','contactos','empresas'],'the tab shows up with companies to link');
assert.equal(linkForms(pending).length,0,'only the current section is rendered');
const companies=view({legacyCompanies:[{id:'c1',name:'nexus'},{id:'c2',name:'otra'}]},'empresas');
assert.deepEqual(linkForms(companies).map(f=>f.props.entityId),['c1','c2'],'one link form per pending company');
assert.match(text(companies),/primero aprobá acá a todas las personas que ya participan/);
const member=mod.InstitutionDetail({data:data({canManage:false,legacyCompanies:[{id:'c1',name:'nexus'}]}),section:'empresas'});
assert.equal(tabs(member).length,0,'non-admins see no sections');assert.equal(linkForms(member).length,0);
// #136: a pending request shows its time in Argentine 24 h format (20:45 UTC = 17:45 in Argentina).
const request=view({requests:[{id:'r1',name:'Ana',email:'ana@test.test',message:'Soy de 3.º A',requested_at:'2026-12-04T20:45:00Z'}]});
assert.match(text(request),/4\/12\/26,? 17:45/,'24 h time');assert.doesNotMatch(text(request),/05:45|p\. ?m\./);
// Approve and reject are on every request, with the name for the reject confirmation; the message is shown.
const resolve=find(request,n=>n.props&&n.props.kind==='resolve');assert.equal(resolve.length,1);assert.equal(resolve[0].props.entityId,'r1');assert.equal(resolve[0].props.entityName,'Ana');
assert.match(text(request),/Soy de 3\.º A/);assert.deepEqual(tabs(request)[0],['solicitudes','Solicitudes1']);
// #184: Miembros is the compact list with its search (MemberList), with the institution and every member.
const roster=[{id:'m1',name:'Ana',role:'member',status:'active',revision:1},{id:'m2',name:'Admin',role:'admin',status:'active',revision:0}];
const memberList=find(view({members:roster},'miembros'),n=>n.props&&n.props.members);assert.equal(memberList.length,1);assert.equal(memberList[0].props.institutionId,'inst');assert.equal(memberList[0].props.members.length,2);
assert.equal(find(view({members:roster},'miembros'),n=>n.props&&n.props.kind==='member').length,0,'no big buttons per person');
console.log('PASS: sections with tabs (companies tab only when needed, none for non-admins); one link form per company; requests with approve/reject, message and 24 h time; members as a compact list.');
