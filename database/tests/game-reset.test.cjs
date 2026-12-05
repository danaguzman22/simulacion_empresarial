const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {createRequire}=require('node:module');const base=path.resolve(__dirname,'../../apps/web'),ts=createRequire(base+'/package.json')('typescript');
const m={};vm.runInNewContext(ts.transpileModule(fs.readFileSync(base+'/src/features/games/domain/game.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,{exports:m});
// D-58 (#153): "Reiniciar esta partida" only in preparation after a start, active or paused.
for(const s of ['draft','ready','active','paused'])assert.equal(m.canResetGame(s,true),true,s);
// Never in evaluation (the goals are being evaluated) nor completed (historical).
for(const s of ['evaluation','completed'])assert.equal(m.canResetGame(s,true),false,s);
// Nothing to reset if the game never started.
for(const s of ['draft','ready','active','paused'])assert.equal(m.canResetGame(s,false),false,s+' without snapshots');
// The danger zone and the server use the same rule; the button names say what each action does.
const src=f=>fs.readFileSync(base+'/src/features/games/'+f,'utf8');
assert.match(src('components/GameLifecycle.tsx'),/canResetGame\(data\.status, data\.hasResetSnapshots\)/);
assert.match(src('repositories/game-lifecycle.repository.ts'),/resettableStatuses\.includes\(game\.status\)/);
assert.match(src('components/GameResetForm.tsx'),/label="Reiniciar esta partida"/);
assert.match(src('components/RestartCompletedGameForm.tsx'),/"Crear partida siguiente"/);
assert.doesNotMatch(src('components/RestartCompletedGameForm.tsx')+src('components/GameResetForm.tsx'),/"Reiniciar partida"/);
console.log('PASS game reset: only draft/ready/active/paused after a start (D-58); "Reiniciar esta partida" and "Crear partida siguiente"');
