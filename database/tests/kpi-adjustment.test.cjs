const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {createRequire}=require('node:module');const base=path.resolve(__dirname,'../../apps/web'),ts=createRequire(base+'/package.json')('typescript');
const m={};vm.runInNewContext(ts.transpileModule(fs.readFileSync(base+'/src/features/kpis/domain/adjustment.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,{exports:m,BigInt,Intl,Number});
const {adjustNumeric,cleanReason,adjustmentPhrase}=m;const plain=x=>JSON.parse(JSON.stringify(x));
// #95: amount, exact and at the KPI precision.
assert.deepEqual(plain(adjustNumeric('128135','amount','-8135',0)),{ok:true,value:'120000',quantity:'-8135'});
assert.deepEqual(plain(adjustNumeric('10.5','amount','0.25',2)),{ok:true,value:'10.75',quantity:'0.25'});
assert.equal(adjustNumeric('10','amount','0.5',0).ok,false,'more decimals than the KPI');assert.equal(adjustNumeric('10','amount','0',0).ok,false);
assert.equal(adjustNumeric('10','amount','1e3',0).ok,false);assert.equal(adjustNumeric('10','amount','+5',0).value,'15');assert.equal(adjustNumeric('10','amount','5,5',1).value,'15.5');
// Percent: up to 2 decimals, rounded to the KPI precision with halves away from zero (PostgreSQL round()).
assert.equal(adjustNumeric('200','percent','-10',0).value,'180');
assert.equal(adjustNumeric('25','percent','10',0).value,'28','27.5 -> 28');
assert.equal(adjustNumeric('-25','percent','10',0).value,'-28','-27.5 -> -28');
assert.equal(adjustNumeric('33','percent','33.33',0).value,'44','33 x 1.3333 = 43.9989 -> 44');
assert.equal(adjustNumeric('0.1','percent','50',2).value,'0.15');assert.equal(adjustNumeric('0','percent','10',0).value,'0','0 stays 0');
assert.equal(adjustNumeric('100','percent','-100',0).value,'0');
for(const bad of ['0','-100.5','1000.01','10.555','x'])assert.equal(adjustNumeric('100','percent',bad,0).ok,false,bad);
// Reason: one line, trimmed, up to 120.
assert.deepEqual(plain(cleanReason('  Huelga   de transporte ')),{ok:true,reason:'Huelga de transporte'});
assert.deepEqual(plain(cleanReason('')),{ok:true,reason:null});assert.deepEqual(plain(cleanReason(null)),{ok:true,reason:null});
assert.equal(cleanReason('a\nb').ok,false);assert.equal(cleanReason('x'.repeat(121)).ok,false);assert.equal(cleanReason('x'.repeat(120)).ok,true);assert.equal(cleanReason(5).ok,false);
// Wall sentences.
const ph=o=>adjustmentPhrase({kpi:'Fondos',unit:'ARS',precision:0,before:null,after:null,numeric:true,...o});
assert.equal(ph({mode:'amount',quantity:'5000'}),'El Master sumó 5.000 ARS a Fondos');
assert.equal(ph({mode:'amount',quantity:'-5000'}),'El Master restó 5.000 ARS a Fondos');
assert.equal(ph({mode:'percent',quantity:'-10'}),'El Master aplicó −10 % a Fondos');
assert.equal(ph({mode:'percent',quantity:'12.5'}),'El Master aplicó +12,5 % a Fondos');
assert.equal(ph({mode:'value',quantity:null,before:'200',after:'150'}),'El Master ajustó Fondos: −50 ARS (−25 %)');
assert.equal(ph({mode:'value',quantity:null,before:'0',after:'150'}),'El Master ajustó Fondos: +150 ARS','no percent from 0');
assert.equal(ph({mode:'value',quantity:null,before:'-10',after:'5'}),'El Master ajustó Fondos: +15 ARS','no percent from a negative');
assert.equal(ph({mode:'value',quantity:null,before:'3',after:'4'}),'El Master ajustó Fondos: +1 ARS (+33,33 %)');
assert.equal(ph({mode:null,quantity:null}),'El Master ajustó Fondos','changes from before 0040');
assert.equal(adjustmentPhrase({mode:'value',quantity:null,kpi:'Inventario',unit:'',precision:0,before:'low',after:'high',numeric:false}),'El Master ajustó Inventario');
console.log('PASS KPI adjustment: amount and percent exact with PostgreSQL rounding, reason, wall sentences');
