import { getRules } from "../application/rule-actions";
import { RuleForm } from "./RuleForm";
import { RuleEnabledSwitch } from "./RuleEnabledSwitch";
import { ruleSummary } from "../domain/rule";
import { CompactRow, type RowPanel } from "@/components/shared/CompactRow";
import { FloatingPanel } from "@/components/shared/FloatingPanel";
// #174: one compact row per rule: the name, a one-line summary of its effects, the "Habilitada" switch (saved with one
// tap, in preparation) and "⋯" with Editar and Eliminar. The description, the public notice and the order unfold.
export async function GameRules({gameId}:{gameId:string}){
 const data=await getRules(gameId);if(!data)return null;
 return <section aria-label="Reglas automáticas" className="mt-8 rounded-3xl border border-[#2F3D4C] bg-[#202B38]/40 p-4 sm:p-6 md:p-8">
  <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="text-2xl font-black">Reglas automáticas</h2><p className="mt-1 text-sm text-[#9FB0C2]">Se ejecutan en orden al finalizar cada período, incluido el último.</p></div>
   {data.canEdit&&<FloatingPanel key={data.rules.map(r=>`${r.id}:${r.revision}`).join(",")} label="Agregar regla" width="sm:w-[34rem]"><RuleForm data={data}/></FloatingPanel>}</div>
  {!data.rules.length&&<p className="mt-4 text-[#9FB0C2]">Sin reglas configuradas.</p>}
  <ul className="mt-4 space-y-2">{data.rules.map(r=>{
   const details=<div className="mt-2 space-y-1 text-sm text-[#C2CDD8]">{r.description&&<p className="whitespace-pre-wrap">{r.description}</p>}<p>Orden: {r.position} · Al finalizar cada período</p><p>{r.visibility==="display"?`Aviso público${r.displayMessage?`: ${r.displayMessage}`:""}`:"Solo para el Master"}</p>{!r.enabled&&<p className="text-[#FDBA74]">Deshabilitada: no se ejecuta.</p>}</div>;
   const panels:RowPanel[]=[];
   if(data.canEditEffects)panels.push({key:"effects",label:"Editar efectos",content:<>{details}<RuleForm data={data} rule={r}/></>});
   if(data.canEdit)panels.push({key:"edit",label:"Editar",content:<RuleForm data={data} rule={r}/>},{key:"delete",label:"Eliminar",danger:true,content:<RuleForm data={data} rule={r} remove/>});
   if(!panels.length)panels.push({key:"details",label:"Detalle",menu:false,content:details});
   return <CompactRow key={`${r.id}:${r.revision}`} title={r.name} meta={ruleSummary(r.effects,data.kpis)} menuLabel={`Acciones de ${r.name}`} tone={r.enabled?undefined:"muted"} panels={panels}
    aside={data.canEdit?<RuleEnabledSwitch gameId={data.gameId} rule={r}/>:!r.enabled?<span className="shrink-0 rounded-full bg-[#263344] px-2.5 py-1 text-xs font-bold text-[#9FB0C2]">Deshabilitada</span>:undefined}/>;
  })}</ul>
  {!!data.executions.length&&<div className="mt-6 space-y-3"><h3 className="text-xl font-bold">Ejecuciones de reglas</h3>{data.executions.map(e=><article key={e.id} className="rounded-xl border border-[#2F3D4C] p-4"><h4 className="font-bold">{data.periodLabel} {e.sequence} · {e.name}</h4><p className="text-sm text-[#9FB0C2]">Automático / Regla · {e.reason==="timer"?"Vencimiento del período":"Cierre manual"}</p><p className="whitespace-pre-wrap">{e.message}</p>{e.effects.map(v=><p key={v.id}>{v.name}: {v.before} → {v.after} {v.unit} ({v.amount.startsWith("-")?"":"+"}{v.amount})</p>)}</article>)}</div>}
 </section>;
}
