const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {createRequire} = require('node:module');
const base = path.resolve(__dirname,'../../apps/web');
const requireWeb = createRequire(base + '/package.json');
const ts = requireWeb('typescript');
const exportsObject = {};
const code = ts.transpileModule(fs.readFileSync(base + '/src/features/preparation/components/PreparationForm.tsx','utf8'), {
  compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,jsx:ts.JsxEmit.ReactJSX}
}).outputText;
vm.runInNewContext(code,{exports:exportsObject,require(name) {
  if(name === 'react') return {useActionState:()=>[{},()=>{},false],useRef:()=>({current:null}),useState:initial=>[typeof initial==='function'?initial():initial,()=>{}],useId:()=>'prep'};
  // #174: the unified KPI list also renders the row pieces (switch, menu, editor) and the check icon.
  if(name === 'lucide-react') return {Check:function Check(){}};
  if(name === '@/components/shared/RowMenu') return {RowMenu:function RowMenu(){}};
  if(name === './KpiManagement') return {Editor:function Editor(){},KpiRequiredSwitch:function KpiRequiredSwitch(){},Operation:function Operation(){}};
  if(name === '@/components/shared/dark-theme') {const m={};vm.runInNewContext(ts.transpileModule(fs.readFileSync(base+'/src/components/shared/dark-theme.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,{exports:m});return m;}
  if(name === '../application/preparation-actions') return {savePreparationAction:()=>{}};
  if(name === '@/features/games/domain/game') {const gameExports={};vm.runInNewContext(ts.transpileModule(fs.readFileSync(base+'/src/features/games/domain/game.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,{exports:gameExports,Object});return gameExports;}
  return requireWeb(name);
}});
const definitions = [
  {id:'cash',name:'Fondos',valueType:'numeric',inherited:true,required:true,unit:'ARS',precision:2},
  {id:'inventory',name:'Inventario',valueType:'ordinal',inherited:true,required:true,unit:'nivel',ordinalOptions:[{key:'low',label:'Bajo'}]},
  {id:'optional',name:'Optional',valueType:'numeric',inherited:true,required:false,unit:'',precision:0},
  {id:'local',name:'Satisfaccion',valueType:'numeric',inherited:false,required:true,unit:'puntos',precision:0}
];
const tree = exportsObject.PreparationForm({gameId:'game',data:{revision:1,catalogToken:'token',source:{name:'Primera partida'},sources:[],catalog:[],definitions,values:[{kpiId:'cash',value:'7000'},{kpiId:'inventory',value:'low'},{kpiId:'local',value:'88'}]}});
// Apply successful-control rules to the rendered form, including disabled fields.
const form = new FormData();
const controls = [];
function visit(node,disabled=false) {
  if(Array.isArray(node)) {node.forEach(child=>visit(child,disabled));return;}
  if(!node || typeof node !== 'object') return;
  const {type,props} = node;
  const blocked = disabled || !!props.disabled;
  if(type === 'input' || type === 'select') {
    controls.push({type,...props});
    if(props.name && !blocked && props.type !== 'checkbox') form.append(props.name,props.value ?? props.defaultValue ?? '');
  }
  visit(props.children,blocked);
}
visit(tree);
for(const [id,value] of [['cash','7000'],['inventory','low'],['optional',''],['local','88']]) assert.deepEqual(form.getAll('value:'+id),[value]);
for(const id of ['cash','inventory','optional']) {
  assert(controls.some(c=>c.name==='value:'+id && c.disabled));
  assert(controls.some(c=>c.name==='value:'+id && c.type==='hidden' && !c.disabled));
}
assert(controls.some(c=>c.name==='value:local' && !c.disabled && c.type!=='hidden'));
console.log('PASS: inherited numeric/ordinal inputs disabled; hidden values submitted exactly once, including empty optional KPI; local input editable.');
controls.length = 0;
for (const key of [...form.keys()]) form.delete(key);
const flexibleData = {revision:2,catalogToken:'token',source:{name:'Anterior'},sources:[],catalog:[],
  predecessor:[{id:'cash'},{id:'inventory'},{id:'optional'},{id:'excluded'}],
  definitions:definitions.map(d=>({...d,origin:d.id==='local'?'new':d.id==='inventory'?'redefined':'inherited'})),
  values:[{kpiId:'cash',value:'7000'},{kpiId:'inventory',value:'low'},{kpiId:'local',value:'88'}]};
visit(exportsObject.PreparationForm({gameId:'game',data:flexibleData}));
for (const id of ['cash','inventory','optional']) {
  assert.equal(controls.filter(c=>c.name==='value:'+id).length,1);
  assert(controls.some(c=>c.name==='value:'+id && c.type==='hidden'));
}
assert.equal(form.get('value:inventory'),'low');
assert(!controls.some(c=>c.name==='value:excluded'));
assert(controls.some(c=>c.name==='value:local' && c.type!=='hidden' && !c.disabled));
assert.equal(exportsObject.PreparationForm({gameId:'game',data:{...flexibleData,definitions:flexibleData.definitions.filter(d=>d.origin!=='new')}}),null);
console.log('PASS: source configuration has no duplicate visible controls; local values remain editable; excluded values are not submitted.');
