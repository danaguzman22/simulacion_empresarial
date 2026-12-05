"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { remainingMilliseconds } from "@/features/rounds/domain/round";
import { shouldRefreshOnExpiry } from "../domain/clock";
import { textOnAccent } from "@/features/cards/domain/archetype";
import type { readAssignedCard } from "../repositories/student.repository";
type Clock = NonNullable<Awaited<ReturnType<typeof readAssignedCard>>>["clock"];
function format(ms: number) {
  const seconds = Math.ceil(ms / 1000);
  return `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
}
// Display only: the countdown starts from the server time and end time, and measures elapsed time with
// performance.now(), so the browser's own clock never decides anything. Each server refresh restarts
// the count from fresh data without remounting, so the component remembers which expiry it refreshed for.
// accent: the card's archetype color (pilot front); the text over it keeps AA contrast.
export function StudentClock({ clock, gameActive, accent = "#38bdf8" }: { clock: Clock; gameActive: boolean; accent?: string }) {
  const router = useRouter();
  const server = Date.parse(clock.serverNow);
  const [time, setTime] = useState({ server, now: server });
  if (time.server !== server) setTime({ server, now: server });
  const refreshedEndsAt = useRef<string | null>(null);
  useEffect(() => {
    const start = performance.now();
    const timer = window.setInterval(() => setTime({ server, now: server + performance.now() - start }), 250);
    return () => window.clearInterval(timer);
  }, [server]);
  const period = clock.period;
  const now = time.server === server ? time.now : server;
  useEffect(() => {
    if (!shouldRefreshOnExpiry(period, now, refreshedEndsAt.current)) return;
    refreshedEndsAt.current = period?.endsAt ?? null;
    router.refresh();
  }, [period, now, router]);
  if (!period) return gameActive ? <p className="mt-4 text-sm text-[#9FB0C2]">Ningún período en curso.</p> : null;
  const remaining = remainingMilliseconds(period, now);
  const expired = period.status === "active" && remaining <= 0;
  return <section className="mt-4 flex flex-wrap items-center gap-3" aria-labelledby="student-clock-title">
    <p className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-black tabular-nums" style={{ background: accent, color: textOnAccent(accent) }}>
      <span id="student-clock-title">{period.label}{period.name ? ` · ${period.name}` : ""}</span><span aria-hidden>·</span>
      <span role="timer" aria-label="Tiempo restante del período" className="font-mono text-base">{format(remaining)}</span></p>
    <p className="text-sm text-[#9FB0C2]">{expired ? "Tiempo cumplido. El período se cerrará en breve." : period.status === "paused" ? "En pausa." : "En curso."}</p>
  </section>;
}
