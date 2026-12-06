"use client";
import { SaveSwitch } from "@/components/shared/SaveSwitch";
import { ruleAction } from "../application/rule-actions";
import { effectFields } from "../domain/rule";
import type { readRules } from "../repositories/rule.repository";
type Rule = Awaited<ReturnType<typeof readRules>>["rules"][number];

// #174: "Habilitada" saved with one tap: the same "update" the edit form sends, with the rule as it is and only
// "enabled" changed (the server and the database validate it as always).
export function RuleEnabledSwitch({ gameId, rule }: { gameId: string; rule: Rule }) {
  return <SaveSwitch label="Habilitada" checked={rule.enabled} action={next => {
    const form = new FormData();
    for (const [key, value] of Object.entries({ gameId, ruleId: rule.id, operation: "update", revision: String(rule.revision), name: rule.name, description: rule.description ?? "",
      triggerType: "round_end", position: String(rule.position), displayMessage: rule.displayMessage ?? "" })) form.set(key, value);
    if (rule.visibility === "display") form.set("visible", "on");
    if (next) form.set("enabled", "on");
    for (const effect of rule.effects) { const { direction, magnitude } = effectFields(effect.amount); form.append("kpiId", effect.kpiId); form.append("direction", direction); form.append("magnitude", magnitude); }
    return ruleAction({}, form);
  }} />;
}
