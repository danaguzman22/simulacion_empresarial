const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const {createRequire}=require('node:module');const base=path.resolve(__dirname,'../../apps/web'),req=createRequire(base+'/package.json'),ts=req('typescript');
const calls=[];let session=null,fail=false;
const client={auth:{async signUp(input){calls.push(input);return {data:{session},error:fail?{}:null};},async signInWithPassword(input){calls.push(input);return {error:fail?{}:null};},async signOut(){calls.push('out');}}};
const transpile=file=>ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
const signup={};vm.runInNewContext(transpile(base+'/src/features/auth/domain/signup.ts'),{exports:signup});
const env={};const exportsObject={};vm.runInNewContext(transpile(base+'/src/features/auth/application/student-auth.ts'),{exports:exportsObject,process:{env},require(name){if(name==='next/navigation')return {redirect(path){throw new Error('redirect:'+path);}};if(name==='@/lib/supabase/server')return {createClient:async()=>client};if(name==='../domain/signup')return signup;throw new Error(name);}});
const form=(operation,extra={})=>new Map(Object.entries({operation,email:'student@test.test',password:'safe-test-password',displayName:'Student',role:'master',...extra}));
(async()=>{
 assert.match((await exportsObject.studentAuth({},form('register'))).message,/correo/);
 assert.deepEqual(JSON.parse(JSON.stringify(calls[0])),{email:'student@test.test',password:'safe-test-password',options:{data:{display_name:'Student'}}});
 const masterLogin={};vm.runInNewContext(ts.transpileModule(fs.readFileSync(base+'/src/features/auth/application/sign-in-master.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,{exports:masterLogin,require(name){if(name==='next/navigation')return {redirect(path){throw new Error('redirect:'+path);}};if(name==='@/lib/supabase/server')return {createClient:async()=>client};throw new Error(name);}});
 await assert.rejects(masterLogin.signInMaster({},form('login')),/redirect:\/master$/);
 const count=calls.length;await exportsObject.studentAuth({},form('register',{password:'short'}));assert.equal(calls.length,count);
 session={};await assert.rejects(exportsObject.studentAuth({},form('register')),/redirect:\/alumno$/);
 await assert.rejects(exportsObject.studentAuth({},form('login')),/redirect:\/alumno$/);
 fail=true;assert.match((await exportsObject.studentAuth({},form('login'))).message,/No se pudo/);

 // #116: SIGNUP_ENABLED=false closes sign-up in the server (Supabase is not even called); login keeps working.
 for(const v of [undefined,'','true','TRUE','si'])assert.equal(signup.signupEnabled(v),true,String(v));
 for(const v of ['false','FALSE',' false '])assert.equal(signup.signupEnabled(v),false,v);
 fail=false;session={};env.SIGNUP_ENABLED='false';const before=calls.length;
 assert.equal((await exportsObject.studentAuth({},form('register'))).message,signup.signupClosedMessage);assert.equal(calls.length,before);
 await assert.rejects(exportsObject.studentAuth({},form('login')),/redirect:\/alumno$/);
 // Supabase with sign-up disabled (the real barrier) answers signup_disabled: same message, not the generic one.
 delete env.SIGNUP_ENABLED;const signUp=client.auth.signUp;client.auth.signUp=async()=>({data:{session:null},error:{code:'signup_disabled'}});
 assert.equal((await exportsObject.studentAuth({},form('register'))).message,signup.signupClosedMessage);client.auth.signUp=signUp;
 console.log('PASS closed sign-up (#116): the server refuses before Supabase, and Supabase signup_disabled gets the same message');
 console.log('PASS signup/login contract (each door leads to its own area, #72); confirmation-required and immediate-session flows; role metadata ignored; validation and generic errors');
})().catch(e=>{console.error(e);process.exitCode=1;});
