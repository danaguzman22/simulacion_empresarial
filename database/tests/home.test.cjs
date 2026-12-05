const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {createRequire}=require('node:module');const base=path.resolve(__dirname,'../../apps/web'),ts=createRequire(base+'/package.json')('typescript');
const m={};vm.runInNewContext(ts.transpileModule(fs.readFileSync(base+'/src/features/home/domain/home.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,{exports:m});
const plain=x=>JSON.parse(JSON.stringify(x));
// #129: "Ingresar" offers the two doors of today (D-31).
assert.deepEqual(plain(m.doors.map(d=>[d.title,d.href])),[['Participante','/login/alumno'],['Administración','/login/master']]);
// #141: the doors live on their own screen (/ingresar), participant first, each with its image and its action.
assert.equal(m.enterHref,'/ingresar');
assert.deepEqual(plain(m.doors.map(d=>[d.action,d.image,d.primary])),[['Entrar como participante','/ingreso/elegir-participante.webp',true],['Entrar a administración','/ingreso/elegir-administracion.webp',false]]);
assert.match(m.doors[0].description,/tu ficha, tus habilidades y el dashboard/);assert.match(m.doors[1].description,/conducís las partidas/);
// "Registrarse" only with the sign-up open; otherwise "Acceso por invitación" with how to ask for it (D-51).
assert.deepEqual(plain(m.signupOption(true)),{kind:'register',label:'Registrarse',href:'/login/alumno?registro=1'});
const closed=m.signupOption(false);assert.equal(closed.kind,'invitation');assert.equal(closed.label,'Acceso por invitación');assert.equal(closed.note,'tu usuario te lo da quien organiza la simulación.');
// The old address of the doors (?ingresar=1) redirects to /ingresar only with exactly "1".
assert.equal(m.showDoors('1'),true);for(const v of [undefined,'',null,'0','true',['1']])assert.equal(m.showDoors(v),false);
// "Continuar" for someone signed in: the Panel for staff, otherwise the participant's area (D-40).
assert.equal(m.continueHref(true),'/master');assert.equal(m.continueHref(false),'/alumno');
// The welcome with a session shows the extra links only when they apply.
assert.deepEqual(plain(m.sessionLinks(false,false)),[]);
assert.deepEqual(plain(m.sessionLinks(true,false)),[{label:'Entrar como participante',href:'/alumno'}]);
assert.deepEqual(plain(m.sessionLinks(false,true)),[{label:'Administración de NEXUS',href:'/nexus'}]);
assert.deepEqual(plain(m.sessionLinks(true,true).map(l=>l.href)),['/alumno','/nexus']);
console.log('PASS home: two doors on /ingresar, sign-up or invitation, doors only with ?ingresar=1, continue by role, welcome links');
