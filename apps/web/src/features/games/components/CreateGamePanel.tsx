"use client";
import { FloatingPanel } from "@/components/shared/FloatingPanel";
import { CreateGameForm } from "./CreateGameForm";

// #78: "Crear partida" is a button; the form can be closed without creating anything. #174: the same floating panel as
// "Crear campaña" (over the list, without pushing it; full width on the phone).
export function CreateGamePanel({ campaignId }: { campaignId: string }) {
  return <FloatingPanel label="Crear partida"><CreateGameForm campaignId={campaignId} /></FloatingPanel>;
}
