const assert=require('node:assert/strict'),path=require('node:path'),{pathToFileURL}=require('node:url');
// #116: the invitee list and the passwords of scripts/pilot-accounts.mjs (it only runs main() when executed directly).
(async()=>{
 const {parseList,newPassword}=await import(pathToFileURL(path.resolve(__dirname,'../../apps/web/scripts/pilot-accounts.mjs')).href);
 const ok=parseList('﻿nombre,correo\r\n# comentario\r\nAna Pérez,Ana@Example.com\r\n\r\nPérez, Juan ; juan@example.com\nMaría  del   Mar;mar@example.org\n');
 assert.deepEqual(ok.errors,[]);
 assert.deepEqual(ok.people,[{name:'Ana Pérez',email:'ana@example.com'},{name:'Pérez, Juan',email:'juan@example.com'},{name:'María del Mar',email:'mar@example.org'}]);
 const bad=parseList('Ana,ana@example.com\nSin correo,\n,solo@example.com\nOtra,ANA@example.com\nsuelto@example.com\nMal,no-es-correo\n');
 assert.deepEqual(bad.people,[{name:'Ana',email:'ana@example.com'}]);
 assert.deepEqual(bad.errors,['línea 2: correo inválido','línea 3: falta el nombre o es muy largo','línea 4: ana@example.com está repetido','línea 5: falta el nombre o es muy largo','línea 6: correo inválido']);
 const seen=new Set();for(let i=0;i<200;i++){const p=newPassword();assert.match(p,/^[a-km-zA-HJ-NP-Z2-9]{16}$/);seen.add(p);}
 assert.equal(seen.size,200);
 console.log('PASS pilot accounts: list parsing (header, comments, comma or semicolon, names with commas, duplicates, errors by line); 16-character passwords without look-alikes');
})().catch(e=>{console.error(e);process.exitCode=1;});
