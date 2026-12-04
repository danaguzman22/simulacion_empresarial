// Cuentas de los invitados del piloto (#116). Uso, desde apps/web (guía completa en docs/PILOTO.md):
//   npm run pilot:accounts -- crear <lista.csv> <salida.csv>              crea las cuentas ya confirmadas, con su nombre
//   npm run pilot:accounts -- verificar <lista.csv>                       muestra cómo quedó cada cuenta
//   npm run pilot:accounts -- nuevas-contrasenas <lista.csv> <salida.csv>  les pone otra contraseña
//   npm run pilot:accounts -- bloquear <lista.csv>                        impide que entren (conserva todo lo que hicieron)
//   npm run pilot:accounts -- desbloquear <lista.csv>
//   npm run pilot:accounts -- borrar <lista.csv>                          borra SOLO las cuentas que nunca entraron
// La lista tiene una persona por línea: "Nombre Apellido,correo" (también con ";"). Se ignoran las líneas vacías,
// las que empiezan con # y un encabezado "nombre,correo".
// Lee la URL del proyecto y la clave secreta SOLO de las variables PILOT_SUPABASE_URL y PILOT_SECRET_KEY de la
// terminal: nunca de .env.local ni de un archivo. Nunca muestra contraseñas ni la clave: las contraseñas van solo al
// archivo de salida, que tiene que estar FUERA del repo y no puede existir de antes.
import { randomInt } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const web = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const repo = path.resolve(web, "../..");
const { createClient } = createRequire(path.join(web, "package.json"))("@supabase/supabase-js");

const commands = ["crear", "verificar", "nuevas-contrasenas", "bloquear", "desbloquear", "borrar"];
const withOutput = ["crear", "nuevas-contrasenas"];
const FOREVER = "876000h"; // 100 years: Supabase Auth has no "banned forever", only a duration.

function stop(message) {
  console.error(message);
  process.exit(1);
}

const inside = (child, parent) => {
  const relative = path.relative(parent.toLowerCase(), child.toLowerCase());
  return relative === "" || (!relative.startsWith("..") && !path.isAbsolute(relative));
};

// "Nombre Apellido,correo": split at the LAST comma or semicolon (an e-mail never has one; a name might).
export function parseList(text) {
  const people = [], errors = [];
  text.replace(/^\uFEFF/, "").split(/\r?\n/).forEach((raw, i) => {
    const line = raw.trim();
    if (!line || line.startsWith("#")) return;
    const cut = Math.max(line.lastIndexOf(","), line.lastIndexOf(";"));
    const name = cut < 0 ? "" : line.slice(0, cut).trim().replace(/\s+/g, " ");
    const email = cut < 0 ? line.toLowerCase() : line.slice(cut + 1).trim().toLowerCase();
    if (i === 0 && name.toLowerCase() === "nombre" && email === "correo") return;
    if (!/^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(email) || email.length > 254) errors.push(`línea ${i + 1}: correo inválido`);
    else if (!name || name.length > 160) errors.push(`línea ${i + 1}: falta el nombre o es muy largo`);
    else if (people.some(p => p.email === email)) errors.push(`línea ${i + 1}: ${email} está repetido`);
    else people.push({ name, email });
  });
  return { people, errors };
}

// 16 characters without look-alikes (0/O, 1/l/I): easy to dictate or copy, ~94 bits.
const ALPHABET = "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export function newPassword() {
  return Array.from({ length: 16 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");
}

// #136: Argentine time, 24 h ("4/12/26, 17:45"), like the NEXUS panel.
const when = iso => new Date(iso).toLocaleString("es-AR", { dateStyle: "short", timeStyle: "short", hourCycle: "h23", timeZone: "America/Argentina/Buenos_Aires" });

const csvCell = value => /[",;\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;

async function allUsers(client) {
  const users = [];
  for (let page = 1; ; page++) {
    const { data, error } = await client.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) stop(`Supabase no aceptó la clave o la URL (${error.status ?? ""} ${error.code ?? error.message}). Revisá las dos variables.`);
    users.push(...data.users);
    if (data.users.length < 1000) return users;
  }
}

async function main() {
  const [command, listFile, outFile] = process.argv.slice(2);
  if (!commands.includes(command) || !listFile || (withOutput.includes(command) !== Boolean(outFile))) {
    stop("Uso: npm run pilot:accounts -- <crear|verificar|nuevas-contrasenas|bloquear|desbloquear|borrar> <lista.csv> [salida.csv]\n(salida.csv solo con crear y nuevas-contrasenas). Ver docs/PILOTO.md.");
  }
  const url = process.env.PILOT_SUPABASE_URL?.trim(), key = process.env.PILOT_SECRET_KEY?.trim();
  if (!url || !key) stop("Faltan PILOT_SUPABASE_URL o PILOT_SECRET_KEY en esta terminal. Ver docs/PILOTO.md, paso a paso.");
  let host;
  try { host = new URL(url); } catch { stop("PILOT_SUPABASE_URL no es una URL."); }
  if (host.protocol !== "https:" && !["127.0.0.1", "localhost"].includes(host.hostname)) stop("PILOT_SUPABASE_URL tiene que empezar con https://");

  const { people, errors } = parseList(readFileSync(listFile, "utf8"));
  if (errors.length) stop(`La lista tiene errores; no se hizo nada:\n- ${errors.join("\n- ")}`);
  if (!people.length) stop("La lista está vacía.");

  let out;
  if (outFile) {
    out = path.resolve(outFile);
    if (inside(out, repo)) stop("El archivo de salida tiene contraseñas: tiene que estar FUERA del repo (por ejemplo C:\\dev\\piloto).");
    if (existsSync(out)) stop(`${out} ya existe: elegí otro nombre (nunca se pisa un archivo con contraseñas).`);
  }

  const client = createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
  const byEmail = new Map((await allUsers(client)).map(u => [u.email?.toLowerCase(), u]));
  console.log(`Proyecto: ${host.host} · ${people.length} persona(s) en la lista · comando: ${command}\n`);

  const rows = [], failures = [];
  for (const person of people) {
    const user = byEmail.get(person.email);
    const say = text => console.log(`${person.email}: ${text}`);
    if (command === "crear") {
      if (user) { say("ya existía, no se tocó (si necesita contraseña nueva, usá nuevas-contrasenas)"); continue; }
      const password = newPassword();
      const { error } = await client.auth.admin.createUser({ email: person.email, password, email_confirm: true, user_metadata: { display_name: person.name } });
      if (error) { failures.push(person.email); say(`NO se creó (${error.code ?? error.message})`); continue; }
      rows.push([person.name, person.email, password]); say(`creada y confirmada, como «${person.name}»`);
    } else if (!user) {
      if (command === "verificar") failures.push(person.email);
      say("no existe");
    } else if (command === "verificar") {
      const problems = [];
      if (!user.email_confirmed_at) problems.push("correo SIN confirmar");
      if (user.user_metadata?.display_name !== person.name) problems.push(`nombre «${user.user_metadata?.display_name ?? "(vacío)"}», la lista dice «${person.name}»`);
      if (user.banned_until && new Date(user.banned_until) > new Date()) problems.push("BLOQUEADA");
      if (problems.length) failures.push(person.email);
      say(`${problems.length ? problems.join("; ") : "bien (confirmada, con su nombre)"} · ${user.last_sign_in_at ? `entró por última vez el ${when(user.last_sign_in_at)}` : "todavía no entró"}`);
    } else if (command === "nuevas-contrasenas") {
      const password = newPassword();
      const { error } = await client.auth.admin.updateUserById(user.id, { password });
      if (error) { failures.push(person.email); say(`NO se cambió (${error.code ?? error.message})`); continue; }
      rows.push([person.name, person.email, password]); say("contraseña nueva");
    } else if (command === "bloquear" || command === "desbloquear") {
      const { error } = await client.auth.admin.updateUserById(user.id, { ban_duration: command === "bloquear" ? FOREVER : "none" });
      if (error) { failures.push(person.email); say(`NO se pudo (${error.code ?? error.message})`); continue; }
      say(command === "bloquear" ? "bloqueada (no puede entrar; todo lo que hizo se conserva)" : "desbloqueada");
    } else if (command === "borrar") {
      // Only accounts that never signed in: one that played has records the base protects (and that are the pilot's
      // results). Those are blocked instead, or deleted later by a decision of Dana.
      if (user.last_sign_in_at) { failures.push(person.email); say("NO se borró: ya entró alguna vez. Usá bloquear (o nuevas-contrasenas)."); continue; }
      const { error } = await client.auth.admin.deleteUser(user.id);
      if (error) { failures.push(person.email); say(`NO se borró (${error.code ?? error.message})`); continue; }
      say("borrada (nunca había entrado)");
    }
  }

  if (out && rows.length) {
    writeFileSync(out, ["nombre,correo,contraseña", ...rows.map(r => r.map(csvCell).join(","))].join("\r\n") + "\r\n", { encoding: "utf8", flag: "wx" });
    console.log(`\nContraseñas guardadas en ${out} (${rows.length}). No se muestran acá. Mandá cada una por privado y después borrá el archivo.`);
  }
  if (failures.length) { console.log(`\nCon problemas: ${failures.length} (${failures.join(", ")}).`); process.exitCode = 1; }
  else console.log("\nListo, sin problemas.");
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
