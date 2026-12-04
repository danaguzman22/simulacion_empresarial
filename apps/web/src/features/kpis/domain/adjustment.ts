// #95 (D-54): adjusting a KPI during play in three ways. Exact decimal arithmetic (no floating point), with the same
// rounding as the database (0040, round(): halves away from zero), so the preview, the server and the database agree.
export type AdjustMode = "value" | "amount" | "percent";
export const adjustModeLabels: Record<AdjustMode, string> = { value: "Valor nuevo", amount: "Sumar o restar", percent: "Porcentaje" };
export const REASON_MAX = 120;

const DECIMAL = /^-?\d+(\.\d+)?$/;
function parse(raw: string) {
  const text = raw.trim().replace(",", ".").replace(/^\+/, "");
  if (!DECIMAL.test(text)) return null;
  const negative = text.startsWith("-"), [whole, fraction = ""] = text.replace(/^-/, "").split(".");
  return { negative, whole, fraction };
}
function scaled(raw: string, scale: number) {
  const p = parse(raw);
  if (!p) return null;
  const fraction = p.fraction.replace(/0+$/, "");
  if (fraction.length > scale) return null;
  const n = BigInt(p.whole + fraction.padEnd(scale, "0"));
  return p.negative ? -n : n;
}
function show(n: bigint, scale: number) {
  const negative = n < BigInt(0), digits = (negative ? -n : n).toString().padStart(scale + 1, "0");
  const whole = scale ? digits.slice(0, -scale) : digits, fraction = scale ? digits.slice(-scale).replace(/0+$/, "") : "";
  const text = `${whole.replace(/^0+(?=\d)/, "")}${fraction ? `.${fraction}` : ""}`;
  return negative && text !== "0" ? `-${text}` : text;
}
// Divides by 10^places rounding halves away from zero (PostgreSQL's round()).
function roundDown(n: bigint, places: number) {
  if (places <= 0) return n;
  const factor = BigInt(10) ** BigInt(places), negative = n < BigInt(0), abs = negative ? -n : n;
  const q = abs / factor, r = abs % factor, rounded = r * BigInt(2) >= factor ? q + BigInt(1) : q;
  return negative ? -rounded : rounded;
}

export type AdjustResult = { ok: true; value: string; quantity: string | null } | { ok: false; message: string };

// before: the current numeric value (as stored); quantity: the amount (KPI precision) or the percent (2 decimals).
export function adjustNumeric(before: string, mode: Exclude<AdjustMode, "value">, quantity: string, precision: number): AdjustResult {
  const b = scaled(before, precision);
  if (b === null) return { ok: false, message: "El valor actual no es un número válido." };
  if (mode === "amount") {
    const a = scaled(quantity, precision);
    if (a === null) return { ok: false, message: `Escribí un monto con hasta ${precision} decimales.` };
    if (a === BigInt(0)) return { ok: false, message: "El monto no puede ser 0." };
    return { ok: true, value: show(b + a, precision), quantity: show(a, precision) };
  }
  const p = scaled(quantity, 2);
  if (p === null) return { ok: false, message: "Escribí un porcentaje con hasta 2 decimales." };
  if (p === BigInt(0)) return { ok: false, message: "El porcentaje no puede ser 0." };
  if (p < BigInt(-10000) || p > BigInt(100000)) return { ok: false, message: "El porcentaje va de −100 a 1000." };
  // before x (100 + p) / 100 with p in hundredths: scale precision + 4, rounded back to the KPI precision.
  return { ok: true, value: show(roundDown(b * (BigInt(10000) + p), 4), precision), quantity: show(p, 2) };
}

// The public reason (wall title): one line, trimmed, up to 120 characters, no control characters. "" means none.
export function cleanReason(value: unknown): { ok: true; reason: string | null } | { ok: false; message: string } {
  if (value === null || value === undefined) return { ok: true, reason: null };
  if (typeof value !== "string") return { ok: false, message: "Motivo inválido." };
  const reason = value.normalize("NFC").replace(/[\t ]+/g, " ").trim();
  if (!reason) return { ok: true, reason: null };
  if (/[\u0000-\u001f\u007f]/.test(reason)) return { ok: false, message: "El motivo va en una sola línea." };
  if (reason.length > REASON_MAX) return { ok: false, message: `El motivo admite hasta ${REASON_MAX} caracteres.` };
  return { ok: true, reason };
}

const formatter = (precision: number) => new Intl.NumberFormat("es-AR", { minimumFractionDigits: 0, maximumFractionDigits: Math.max(precision, 2) });
const withUnit = (text: string, unit: string) => unit ? `${text} ${unit}` : text;
const number = (raw: string, precision: number) => formatter(precision).format(Number(raw));

// The wall's sentence for a manual change. "El Master" also when a Co-Master did it (D-54); Registros say who.
export function adjustmentPhrase(input: { mode: AdjustMode | null; quantity: string | null; kpi: string; unit: string; precision: number; before: string | null; after: string | null; numeric: boolean }) {
  const { mode, quantity, kpi, unit, precision } = input;
  if (mode === "amount" && quantity) {
    const negative = quantity.startsWith("-"), abs = quantity.replace(/^-/, "");
    return `El Master ${negative ? "restó" : "sumó"} ${withUnit(number(abs, precision), unit)} a ${kpi}`;
  }
  if (mode === "percent" && quantity) {
    const negative = quantity.startsWith("-");
    return `El Master aplicó ${negative ? "−" : "+"}${number(quantity.replace(/^-/, ""), 2)} % a ${kpi}`;
  }
  if (mode === "value" && input.numeric && input.before !== null && input.after !== null) {
    const b = scaled(input.before, 12), a = scaled(input.after, 12);
    if (b !== null && a !== null) {
      const diff = a - b, sign = diff < BigInt(0) ? "−" : "+", abs = diff < BigInt(0) ? -diff : diff;
      const amount = withUnit(number(show(abs, 12), precision), unit);
      // The percent only makes sense from a positive value.
      // Hundredths of a percent, halves away from zero.
      const hundredths = b > BigInt(0) ? (abs * BigInt(20000) + b) / (BigInt(2) * b) : BigInt(0);
      const percent = b > BigInt(0) ? ` (${sign}${number(show(hundredths, 2), 2)} %)` : "";
      return `El Master ajustó ${kpi}: ${sign}${amount}${percent}`;
    }
  }
  return `El Master ajustó ${kpi}`;
}
