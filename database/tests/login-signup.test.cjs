const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {createRequire}=require('node:module');const base=path.resolve(__dirname,'../../apps/web'),web=createRequire(base+'/package.json'),ts=web('typescript');
const transpile=file=>ts.transpileModule(fs.readFileSync(base+file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,jsx:ts.JsxEmit.ReactJSX}}).outputText;
const signup={};vm.runInNewContext(transpile('/src/features/auth/domain/signup.ts'),{exports:signup});
const Link=function Link(){};
const load=env=>{const mod={};vm.runInNewContext(transpile('/src/app/login/master/page.tsx'),{exports:mod,process:{env},require(name){
 if(name==='next/link')return {default:Link};
 if(name==='@/components/shared/Breadcrumbs')return {backButtonClass:''};
 if(name==='@/components/auth/MasterLoginForm')return {MasterLoginForm:function MasterLoginForm(){}};
 if(name==='@/features/auth/domain/signup')return signup;
 return web(name);}});return mod.default;};
const links=node=>Array.isArray(node)?node.flatMap(links):!node||typeof node!=='object'?[]:[...(node.type===Link?[node]:[]),...links(node.props.children)];
const text=node=>Array.isArray(node)?node.map(text).join(''):node==null||typeof node==='boolean'?'':typeof node!=='object'?String(node):text(node.props.children);
// #139: with the sign-up closed (pilot, D-51) the administration login never offers to create an account.
const closed=load({SIGNUP_ENABLED:'false'})();
assert.ok(!links(closed).some(l=>text(l).includes('Crear una cuenta')),'closed: no sign-up link');
assert.ok(links(closed).some(l=>l.props.href==='/'),'closed: back to the home page stays');
// Open (local development): the link goes straight to the sign-up form.
for(const env of [{},{SIGNUP_ENABLED:'true'}]){const open=load(env)();const link=links(open).find(l=>text(l).includes('Crear una cuenta'));assert.ok(link,'open: sign-up link');assert.equal(link.props.href,'/login/alumno?registro=1');}
console.log('PASS login-signup: administration login hides "Crear una cuenta" with the sign-up closed and links to the sign-up form when open');
