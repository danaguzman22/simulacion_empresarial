"use client";
import { useActionState,useRef,useState } from "react";
import { useRouter } from "next/navigation";
import { ruleAction,type RuleActionState } from "../application/rule-actions";
import { effectFields } from "../domain/rule";
import type { readRules } from "../repositories/rule.repository";
type Data=Awaited<ReturnType<typeof readRules>>;
const field="mt-1.5 w-full rounded-xl border border-[#2F3D4C] bg-[#121A24] px-3 py-2 font-normal text-[#E6EDF3]";
export function RuleForm({data,rule,remove=false}:{data:Data;rule?:Data["rules"][number];remove?:boolean}){
 const runtime=data.canEditEffects===true;
 const router=useRouter(),busy=useRef(false),id=useRef<string|null>(rule?.id??null),nextRow=useRef(rule?.effects.length??0);
 const [effects,setEffects]=useState((rule?.effects??[]).map((e,i)=>({...e,key:i})));
 const [state,action,pending]=useActionState(async(previous:RuleActionState,form:FormData)=>{try{return await ruleAction(previous,form);}finally{busy.current=false;}},{});
 return <form action={action} className="mt-4 space-y-3" onChange={()=>{if(!busy.current&&!rule)id.current=null;}} onSubmit={e=>{
  if(busy.current||pending){e.preventDefault();return;}busy.current=true;id.current??=crypto.randomUUID();(e.currentTarget.elements.namedItem("ruleId") as HTMLInputElement).value=id.current;
 }}>
  {runtime&&<input type="hidden" name="runtime" value="true"/>}
  <input type="hidden" name="gameId" value={data.gameId}/><input type="hidden" name="ruleId" defaultValue={rule?.id??""}/><input type="hidden" name="operation" value={remove?"delete":rule?"update":"create"}/>{rule&&<input type="hidden" name="revision" value={rule.revision}/>}
  <fieldset disabled={pending} className="space-y-3">
   {remove?<label className="flex gap-2"><input type="checkbox" name="confirmed" required/>Confirmo eliminar esta regla.</label>:<>
    {!runtime&&<>
    <label className="block text-sm font-semibold text-[#C2CDD8]">Nombre<input name="name" required maxLength={160} defaultValue={rule?.name} className={field}/></label>
    <label className="block text-sm font-semibold text-[#C2CDD8]">Descripción<textarea name="description" maxLength={5000} defaultValue={rule?.description??""} className={field}/></label>
    <label className="block text-sm font-semibold text-[#C2CDD8]">Momento<select name="triggerType" className={field}><option value="round_end">Al finalizar cada período</option></select></label>
    <label className="block text-sm font-semibold text-[#C2CDD8]">Orden de aplicación<input name="position" type="number" min={0} max={2147483647} required defaultValue={rule?.position??data.rules.length} className={field}/></label>
    <label className="block text-sm font-semibold text-[#C2CDD8]">Mensaje público<textarea name="displayMessage" maxLength={5000} defaultValue={rule?.displayMessage??""} className={field}/></label>
    <label className="flex gap-2"><input type="checkbox" name="visible" defaultChecked={!rule||rule.visibility==="display"}/>Visible en Display</label>
    <label className="flex gap-2"><input type="checkbox" name="enabled" defaultChecked={rule?.enabled??true}/>Habilitada</label>
    </>}
    {runtime&&<label className="block text-sm font-semibold text-[#C2CDD8]">Motivo del cambio<textarea name="reason" required maxLength={2000} className={field}/></label>}
    <h4 className="font-bold">Efectos</h4>
    {effects.map(e=>{const value=effectFields(e.amount);return <div key={e.key} className="grid gap-3 rounded-xl border border-[#2F3D4C] p-3 sm:grid-cols-3">
     <label className="text-sm font-semibold text-[#C2CDD8]">KPI{runtime?<><input type="hidden" name="kpiId" value={e.kpiId}/><p>{data.kpis.find(k=>k.id===e.kpiId)?.name}</p></>:<select name="kpiId" required defaultValue={e.kpiId} className={field}><option value="">Seleccionar indicador</option>{data.kpis.map(k=><option key={k.id} value={k.id}>{k.name} ({k.unit})</option>)}</select>}</label>
     <label className="text-sm font-semibold text-[#C2CDD8]">Operación<select name="direction" defaultValue={value.direction} className={field}><option value="increase">Aumentar</option><option value="decrease">Disminuir</option></select></label>
     <label className="text-sm font-semibold text-[#C2CDD8]">Valor<input name="magnitude" required maxLength={64} inputMode="decimal" pattern="[0-9]+([.][0-9]+)?" defaultValue={value.magnitude} placeholder="Ej.: 5000" className={field}/></label>
     {!runtime&&<button type="button" className="underline" onClick={()=>{if(!rule)id.current=null;setEffects(old=>old.filter(v=>v.key!==e.key));}}>Quitar efecto</button>}
    </div>;})}
    {!runtime&&<button type="button" disabled={!data.kpis.length||effects.length>=data.kpis.length} className="underline disabled:opacity-50" onClick={()=>{if(!rule)id.current=null;const key=nextRow.current++;setEffects(old=>[...old,{key,kpiId:"",amount:""}]);}}>+ Agregar efecto</button>}
    <p className="text-sm text-[#9FB0C2]">Sumas o restas, sin separadores de miles. No se aplican ahora: se ejecutan al cerrar cada período.</p>
   </>}
   <button disabled={pending} className="rounded-xl bg-[#7DD3FC] px-4 py-2 font-bold text-[#0B1620] disabled:opacity-50">{pending?"Guardando...":remove?"Eliminar regla":"Guardar regla"}</button>
  </fieldset>
  {state.error&&<p role="alert" className="text-red-300">{state.error} <button type="button" className="underline" onClick={()=>router.refresh()}>Actualizar datos</button></p>}{state.success&&<p role="status" className="text-emerald-300">{state.success}</p>}
 </form>;
}
