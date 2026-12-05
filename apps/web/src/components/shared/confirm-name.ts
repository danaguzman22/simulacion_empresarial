// #107: irreversible actions are confirmed by typing the thing's name. Case and extra spaces do not matter, and
// accents count the same however they were typed (é composed or decomposed); a different word never matches.
// Used by ConfirmByNameDialog in the browser and again by the server before acting.
export function normalizeConfirmName(value: unknown) {
  return typeof value === "string" ? value.normalize("NFC").trim().replace(/\s+/g, " ").toLocaleLowerCase("es") : "";
}

export function confirmNameMatches(typed: unknown, expected: string) {
  const want = normalizeConfirmName(expected);
  return want.length > 0 && normalizeConfirmName(typed) === want;
}
