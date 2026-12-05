// #35: notice wall of the dashboard. Pure functions (no database), covered by unit tests.
// Only public data reaches it: notices and situations published as visible ("display"), rules marked visible, and
// the Master's manual KPI changes. Never Master-only items, secret reveals, remaining uses, or who made a change.
// New kinds (ability use M-3, group decisions, dice rolls, transcriptions X.6) are added to WallKind and to
// buildWall; the panel already renders any kind with its own label.
import { pointFor, type KpiDefinition, type StoredValue } from "./kpi-series";
import { abilityWallTitle } from "@/features/abilities/domain/ability-use";
import { adjustmentPhrase, type AdjustMode } from "@/features/kpis/domain/adjustment";

export type WallKind = "notice" | "situation" | "rule" | "master_change" | "ability";
export const wallKindLabels: Record<WallKind, string> = {
  notice: "Aviso del Master",
  situation: "Situación",
  rule: "Regla automática",
  master_change: "Cambio del Master",
  ability: "Habilidad",
};
export type WallEffect = { kpi: string; before: string; after: string };
export type WallItem = { id: string; kind: WallKind; periodId: string; periodLabel: string; at: string; title: string; body: string | null; effects: WallEffect[] };

export type WallSituation = { id: string; roundId: string; title: string; description: string; effectCount: number; publishedAt: string };
export type WallRuleExecution = { id: string; roundId: string; name: string; displayMessage: string; executedAt: string };
// #23 (M-3): a department used an ability. Only uses that were not undone and not discarded reach the wall.
export type WallAbilityUse = { id: string; roundId: string; emoji: string; department: string; ability: string; periodLabel: string; roundSequence: number; usedAt: string };
export type WallChange = { id: string; source: string; roundId: string; kpiDefinitionId: string; situationId: string | null; ruleExecutionId: string | null; before: StoredValue; after: StoredValue; createdAt: string;
  // #95: how a manual change was made and its public reason (null for changes made before 0040).
  adjustMode?: AdjustMode | null; adjustAmount?: string | null; publicReason?: string | null };

export function buildWall(input: {
  definitions: KpiDefinition[]; periods: Array<{ id: string; sequence: number }>; periodLabel: string;
  situations: WallSituation[]; ruleExecutions: WallRuleExecution[]; changes: WallChange[]; abilityUses?: WallAbilityUse[];
}): WallItem[] {
  const periodName = (id: string) => { const p = input.periods.find(x => x.id === id); return p ? `${input.periodLabel} ${p.sequence}` : input.periodLabel; };
  const effect = (c: WallChange): WallEffect | null => {
    const definition = input.definitions.find(d => d.id === c.kpiDefinitionId);
    if (!definition) return null;
    return { kpi: definition.name, before: pointFor(definition, c.before, "").display, after: pointFor(definition, c.after, "").display };
  };
  const effectsOf = (match: (c: WallChange) => boolean) => input.changes.filter(match).map(effect).filter((e): e is WallEffect => e !== null);
  const items: WallItem[] = [
    ...input.situations.map(s => ({ id: `situation:${s.id}`, kind: (s.effectCount > 0 ? "situation" : "notice") as WallKind, periodId: s.roundId, periodLabel: periodName(s.roundId),
      at: s.publishedAt, title: s.title, body: s.description || null, effects: effectsOf(c => c.situationId === s.id) })),
    ...input.ruleExecutions.map(r => ({ id: `rule:${r.id}`, kind: "rule" as WallKind, periodId: r.roundId, periodLabel: periodName(r.roundId),
      at: r.executedAt, title: r.displayMessage.trim() || r.name, body: null, effects: effectsOf(c => c.ruleExecutionId === r.id) })),
    ...input.changes.filter(c => c.source === "manual").flatMap(c => {
      const e = effect(c);
      const definition = input.definitions.find(d => d.id === c.kpiDefinitionId);
      // #95 (D-54): the sentence says how it was made ("El Master" also for a Co-Master); a reason becomes the title.
      const phrase = definition ? adjustmentPhrase({ mode: c.adjustMode ?? null, quantity: c.adjustAmount ?? null, kpi: definition.name, unit: definition.unit, precision: definition.precision,
        before: c.before.value, after: c.after.value, numeric: definition.valueType === "numeric" }) : `El Master ajustó ${e?.kpi ?? "un indicador"}`;
      return e ? [{ id: `manual:${c.id}`, kind: "master_change" as WallKind, periodId: c.roundId, periodLabel: periodName(c.roundId), at: c.createdAt,
        title: c.publicReason || phrase, body: c.publicReason ? phrase : null, effects: [e] }] : [];
    }),
    // "<emoji> <Departamento> usó <Habilidad> · <Período>": no description, no remaining uses, no secret.
    ...(input.abilityUses ?? []).map(u => ({ id: `ability:${u.id}`, kind: "ability" as WallKind, periodId: u.roundId, periodLabel: `${u.periodLabel} ${u.roundSequence}`, at: u.usedAt,
      title: abilityWallTitle({ emoji: u.emoji, department: u.department, ability: u.ability, periodLabel: u.periodLabel, roundSequence: u.roundSequence }), body: null, effects: [] })),
  ];
  // Newest first; ties keep a stable order.
  return items.sort((a, b) => b.at.localeCompare(a.at) || a.id.localeCompare(b.id));
}
