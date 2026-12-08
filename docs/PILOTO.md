# Piloto con invitados (#116)

Muestra con un grupo chico de invitados, en la nube. **Todavía no tiene fecha** (actualizado el 08/12/2026; la semana del 9 al 15/12 quedó sin efecto). Antes de hacerlo hay que aplicar la migración 0041 en la nube (ver "Pendiente"). Excepción a D-13 registrada en `docs/DECISIONES.md` (D-51).

Reglas de la semana:

- `main` congelado: cada merge a `main` se despliega solo en Vercel.
- Sin migraciones ni cambios a mano en la base de la nube.
- Registro abierto cerrado: las cuentas las crea Dana con el script.
- Los secretos van solo en el panel de Vercel o, por un rato, en la terminal de Dana. Nunca en el repo, en un archivo ni en el chat.

Los nombres de los menús de Vercel y Supabase pueden cambiar un poco. Si algo no aparece donde dice esta guía, buscá la palabra entre comillas.

## Estado al 05/12/2026

**La app está publicada en https://nexus-piloto-flame.vercel.app**, desplegada desde `main` (`032c978`, merge del PR #146).

Hecho (pasos 1 a 7):

- `release/piloto` cortada desde `develop` y pasada a `main` (PR #146), sin commits de la #7 ni de la #8.
- Backup de la nube antes de migrar: `C:\dev\backups\nube-antes-0037-0040-2026-12-05.sql` (fuera del repo, no se sube ni se copia).
- Preflight de 0037 a 0040 sin sorpresas; `db:migrate` corrido una vez con el OK de Dana. La nube quedó en 41 migraciones, hasta `0040_kpi_adjustments`, con los hashes de las cuatro nuevas iguales a sus archivos y los datos intactos.
- Supabase: registro cerrado (verificado recargando la página); Site URL y Redirect URLs con la dirección de Vercel.
- Vercel: las 4 variables solo en Production, región `pdx1`, Node 24.x, rama de producción `main` e Ignored Build Step configurado. El despliegue dice **Ready**.
- Verificado por Dana con el navegador y por Claude leyendo las páginas sin iniciar sesión:
  - la portada dice "Acceso por invitación" y no ofrece registrarse;
  - `/login/master` y `/login/alumno` no muestran "Crear una cuenta" ni "Crear mi cuenta", tampoco con `?registro=1`;
  - `/alumno`, `/master` y `/nexus` sin sesión mandan al ingreso que corresponde.

Pendiente, en este orden:

1. **Cuentas de los invitados** con el script `pilot:accounts` (paso 8, sección 3).
2. **Armado de la partida** (paso 9, sección 4).
3. **Ensayo general** (paso 10) y backup después del ensayo (paso 11).
4. **Migración 0041 en la nube, antes del piloto y cuando Dana lo indique** (#155: corregir la ficha en juego, historial de cambios, nombre de la partida, no eliminar partidas jugadas ni reiniciar en evaluación). Cada paso, con el OK de Dana en ese momento:
   1. backup nuevo de la nube;
   2. preflight `database/preflight/0041.sql` en la nube: su resultado y la huella de las dos funciones que reemplaza (`guard_role_card` y `guard_game_lifecycle_change`);
   3. `db:migrate`;
   4. verificación: de 41 a 42 migraciones, hashes iguales a los archivos y los objetos nuevos creados;
   5. recién después, el código del D pasa `develop` → `release/piloto` → `main`. Hasta entonces no entra a `release/piloto` ni a `main`.

   El código que hoy está en `main` (`2047392`) sigue funcionando con la 0041 aplicada, así que el orden base primero y código después no rompe la app publicada. Verificado el 08/12/2026 corriendo las 22 suites de integración de `main` sobre una base con la 0041: la única diferencia es la regla nueva, eliminar una partida ya jugada; la base la rechaza (`GAME_DELETE_AFTER_START`), no se borra nada y `main` muestra "No se pudo eliminar la partida porque existen datos protegidos o cambió su estado". Ningún código de `main` cambia el nombre o la descripción de una partida ni edita fichas con la partida en juego, que es lo que la 0041 pasa a controlar.

Cada cambio que tenga que llegar al piloto va por PR a `develop`. Cuando Dana lo aprueba, pasa a `release/piloto` y a `main` con otro PR, y Vercel lo despliega solo. Ningún push ni merge sin el OK de Dana.

## Paso a paso del lunes

En orden. Cada paso dice quién lo hace y cómo se verifica. Ningún paso empieza si el anterior no quedó verificado. Lo que escribe en la nube (migraciones, merges, push) espera el OK de Dana en ese momento.

Antes del lunes se hizo un ensayo completo en local, con esta misma configuración (registro cerrado, cuentas del script, armado de la partida y participantes en celular).

### 1. Cortar `release/piloto` desde `develop`

- **Quién:** Claude. El push de la rama espera el OK de Dana.
- **Qué:**
  - `git fetch` y crear `release/piloto` desde `origin/develop`;
  - correr lint, `db:check`, build y todas las pruebas (unitarias e integración) en esa rama.
- **Cómo se verifica:**
  - `git log origin/main..release/piloto` no tiene ningún commit de la #7 ni de la #8: ninguno dice `(#7)` ni `(#8)`, y no hay migraciones después de `0040`;
  - el journal termina en `0040_kpi_adjustments`;
  - todas las pruebas en verde.

### 2. Backup de la nube

- **Quién:** Claude, con el OK de Dana. Es solo lectura y no muestra la conexión.
- **Qué:** un `pg_dump` completo a `C:\dev\backups\nube-antes-piloto-<fecha>.sql`, fuera del repo.
- **Cómo se verifica:** el archivo existe, no está vacío y trae las tablas principales (`games`, `campaigns`, `drizzle.__drizzle_migrations`).

### 3. Preflight de la nube (solo lectura)

- **Quién:** Claude. Le muestra los resultados a Dana.
- **Qué:**
  - el registro de migraciones;
  - los `database/preflight/0037.sql` a `0040.sql`.
- **Cómo se verifica:**
  - hay 37 migraciones registradas y la última es `0036_assignment_candidates`;
  - cada preflight da lo que su comentario dice que se espera;
  - las únicas diferencias de hash son las de 0011 y 0029 (ver la diferencia conocida, más abajo).

### 4. Migraciones 0037 a 0040, juntas en una sola corrida, con el OK de Dana

- **Quién:** Claude corre `npm run db:migrate` una sola vez, después del backup, del preflight de las cuatro y del OK de Dana en ese momento.
- **Por qué juntas:** `db:migrate` (drizzle-kit 0.31.10 con drizzle-orm 0.45.2 y el driver `postgres`) aplica todas las migraciones pendientes dentro de **una sola transacción**. Verificado en el código instalado: `PgDialect.migrate` usa `session.transaction`, que es `client.begin`. Si cualquiera falla, no queda ninguna aplicada.
- **Ensayo hecho el 04/12/2026** en bases descartables locales, con el mismo migrador:
  - una base en 0036 con datos (institución, empresa, campaña y partida) pasó a 41 migraciones, sin error;
  - con una 0040 rota a propósito, la corrida falló y la base quedó en 37, sin nada de 0037, 0038 ni 0039.
  - 0037 a 0040 no tienen sentencias que no puedan ir dentro de una transacción.
- **Cómo se verifica:**
  - el registro pasa de 37 a 41 migraciones;
  - los hashes de las cuatro nuevas coinciden con sus archivos;
  - se vuelve a correr la parte de verificación de cada preflight.
- **Si falla:**
  - la base queda como estaba, en 37 migraciones (se confirma con la misma consulta);
  - no se corrige a mano: se decide con Dana;
  - el backup del paso 2 queda disponible.

### 5. Supabase: registro cerrado y dirección de la app (secciones 1.1 y 1.2)

- **Quién:** Dana, en el panel de Supabase.
- **Cómo se verifica:** "Allow new users to sign up" apagado y "Confirm email" prendido. En Redirect URLs aparece la dirección de Vercel.

### 6. `release/piloto` a `main`

- **Quién:** Claude abre el PR `release/piloto → main`. Dana lo revisa y lo mergea.
- **Cómo se verifica:** `main` tiene el mismo contenido que `release/piloto` y no tiene commits de la #7 ni de la #8.

### 7. Vercel (sección 2)

- **Quién:** Dana, en el panel de Vercel. Claude la acompaña con esta guía.
- **Qué:** proyecto, variables **solo en Production**, rama `main`, región `pdx1` y despliegues solo de `main`.
- **Cómo se verifica:**
  - en Settings → Environment Variables ninguna variable dice "Preview" ni "Development";
  - el despliegue dice **Ready**;
  - en la URL `.vercel.app`, la portada dice "Acceso por invitación";
  - `/login/alumno` no muestra "Crear mi cuenta" y `/login/master` no muestra "Crear una cuenta".

### 8. Cuentas de los invitados (sección 3)

- **Quién:** Dana, en su terminal. La clave secreta nunca pasa por el chat.
- **Cómo se verifica:**
  - `verificar` termina en "Listo, sin problemas";
  - Dana entra con una cuenta del piloto en la URL de Vercel;
  - después de mandar las contraseñas, se borra la clave en Supabase (1.3) y se borra `contrasenas-1.csv`.

### 9. Armar la partida (sección 4)

- **Quién:** Dana como Master. El Co-Master entra para confirmar que ve todo.
- **Cómo se verifica:**
  - el Co-Master figura en Miembros;
  - la partida está en borrador con KPIs, Tiempos, Metas, Fichas y Equipos marcados ✓;
  - "Iniciar partida" queda habilitado.

### 10. Ensayo general

- **Quién:** Dana, el Co-Master y uno o dos invitados, cada uno desde su celular.
- **Qué y cómo se verifica (lo mismo que el ensayo local):**
  - iniciar la partida y la primera ronda: el reloj corre en el dashboard;
  - ajuste de KPI del Co-Master: el muro dice "El Master…" y Registros dice quién fue;
  - situación publicada: se ve en el muro;
  - un participante usa una habilidad: su compañero de departamento la ve "Agotada";
  - cada participante ve solo su ficha.

### 11. Backup después del ensayo

- **Quién:** Claude, con el OK de Dana (igual que el paso 2).
- **Cómo se verifica:** igual que el paso 2, con el nombre `nube-despues-ensayo-<fecha>.sql`.

### Diferencia conocida y no bloqueante: hashes de 0011 y 0029

Estado verificado el 04/12/2026, en solo lectura: la nube tiene 37 migraciones registradas, hasta `0036_assignment_candidates`. Al comparar `drizzle.__drizzle_migrations` con los archivos del repo coinciden 35 de 37 hashes. Los dos que no coinciden son de septiembre de 2026:

| Migración | Hash en la nube (inicio) | Hash del archivo del repo (inicio) |
| --- | --- | --- |
| `0011_round_lifecycle` | `74a742fd695d` | `da9c25529ebd` |
| `0029_student_assignments` | `55b7b7309c8a` | `dee9ce3d0a2a` |

- Se aplicaron desde una copia del archivo que no quedó guardada en git. El hash de la nube no coincide con ninguna versión de la historia, y no es por los finales de línea.
- **No bloquea el lunes.** Drizzle decide qué migraciones aplicar por la fecha de la última registrada, no por el hash, así que no vuelve a correr ninguna de las dos.
- **No se corrige.** No se edita `drizzle.__drizzle_migrations` (regla 10 de `CLAUDE.md`) ni las migraciones ya aplicadas (regla 3).
- **En el preflight:** si aparecen exactamente estas dos diferencias, con estos hashes, es lo esperado. Cualquier otra diferencia, o una cantidad distinta de 37 antes de aplicar, sí es un problema nuevo: frenar y revisar.

## 1. Supabase (panel del proyecto de la nube)

### 1.1. Cerrar el registro

1. Entrá a **Authentication**, en el menú de la izquierda.
2. Andá a **Sign In / Providers**. En otras versiones está en **Providers → Email**.
3. En la sección **User Signups**, apagá **"Allow new users to sign up"**.
4. **"Confirm email"** queda prendido.
5. Tocá **Save**.

Con esto Supabase rechaza todo registro nuevo, venga de donde venga. También vale para el 3300, que usa la misma base. Las cuentas creadas por el script o con "Add user" en el panel se pueden crear igual.

### 1.2. La dirección de la app

1. Entrá a **Authentication → URL Configuration**.
2. En **Site URL**, poné `https://<tu-proyecto>.vercel.app`.
3. En **Redirect URLs**, tocá **Add URL** y agregá `https://<tu-proyecto>.vercel.app/**`. Dejá las de `localhost` que ya estén.
4. Tocá **Save**.

### 1.3. La clave secreta del piloto (solo el día que corrés el script)

1. Entrá a **Project Settings** (el engranaje) **→ API Keys**.
2. En **Secret keys**, tocá **"New secret key"** (o "Add new secret key") y llamala `piloto-cuentas`.
3. Copiala una sola vez, justo antes de pegarla en la terminal (paso 3).
4. Cuando terminás, borrala: en la misma pantalla, menú **⋯** de esa clave **→ Delete**.

Las otras claves no se tocan.

## 2. Vercel

### 2.1. Crear el proyecto

1. Entrá a vercel.com y elegí **Sign Up → Continue with GitHub** (plan **Hobby**).
2. Tocá **Add New… → Project**. En **Import Git Repository**, dale acceso a GitHub **solo** al repo `simulacion_empresarial`.
3. Tocá **Import** y completá:
   - **Framework Preset**: Next.js.
   - **Root Directory**: tocá **Edit** y elegí `apps/web`.
   - **Build and Output Settings**: no se tocan.
   - **Environment Variables**: **dejala vacía acá**. En esta pantalla las variables se cargan para todos los entornos, y las queremos solo en Production (paso 2.2).
4. Tocá **Deploy**. Este primer despliegue va a fallar porque no tiene `DATABASE_URL`, y no pasa nada: todavía no se conecta a ninguna base.

### 2.2. Variables: SOLO en Production

**Importante:** las variables van **solo en Production**. Si quedan también en "Preview", cada push a cualquier rama crea un despliegue con código sin aprobar conectado a la base real, incluso código que necesita migraciones que la nube no tiene.

1. Entrá a **Settings → Environment Variables**.
2. Para cada variable de la tabla: tocá **Add New**, completá **Key** y **Value**, y en **Environments** dejá marcado **solo Production**. Destildá Preview y Development.
3. Marcá **Sensitive** en `DATABASE_URL` y `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.

| Key | De dónde sale el valor |
| --- | --- |
| `DATABASE_URL` | En Supabase, botón **Connect** (arriba) **→ Connection String → Transaction pooler**, la que usa el puerto **6543**. Reemplazá `[YOUR-PASSWORD]` por la contraseña de la base. |
| `NEXT_PUBLIC_SUPABASE_URL` | En Supabase, **Project Settings → API → Project URL**. |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | En Supabase, **Project Settings → API Keys → Publishable key**. No es la secreta. |
| `SIGNUP_ENABLED` | `false`: oculta "Crear mi cuenta" y el servidor rechaza los registros. |

Al terminar, revisá la lista: ninguna variable tiene que decir "Preview" ni "Development".

### 2.3. Rama, región y despliegues de prueba

1. **Settings → Environments → Production → Branch Tracking**: tiene que decir `main`.
2. **Settings → Functions → Function Region**: elegí **Portland, USA (West) – pdx1**. Queda al lado de Supabase (us-west-2), y cada consulta tarda mucho menos que los ~330 ms que medimos desde Argentina.
3. **Settings → Git → Ignored Build Step**: elegí **Custom** y pegá esto, para que solo `main` se despliegue y no se armen despliegues de prueba de las ramas:

   ```
   if [ "$VERCEL_ENV" = "production" ]; then exit 1; else exit 0; fi
   ```

4. **Settings → Build and Deployment → Node.js Version**: 24.x (la que quedó en el piloto).

### 2.4. Desplegar y probar

1. Entrá a **Deployments**, tocá el último y elegí **⋯ → Redeploy**.
2. Cuando diga **Ready**, abrí la URL `.vercel.app`.
3. Revisá que la portada diga "Acceso por invitación", que `/login/alumno` **no** muestre "Crear mi cuenta" y que `/login/master` **no** muestre "Crear una cuenta".

Si cambiás una variable, hay que volver a desplegar con **Redeploy** para que tome el valor nuevo.

## 3. Cuentas de los invitados (script `pilot:accounts`)

### 3.1. La lista

Armá `C:\dev\piloto\invitados.csv`, **fuera del repo**, con una persona por línea, con nombre y apellido tal como se va a ver en NEXUS:

```
nombre,correo
Ana Pérez,ana@ejemplo.com
Juan Gómez;juan@ejemplo.com
```

- Se puede separar con coma o con punto y coma.
- La primera línea (`nombre,correo`) es opcional.
- Incluí también la cuenta del Master.

### 3.2. Correr el script (PowerShell, solo esa sesión, sin archivos)

```powershell
cd C:\dev\simulacion_empresarial\apps\web

# 1. La URL del proyecto. No es secreta: es la Project URL de Supabase.
$env:PILOT_SUPABASE_URL = "https://<ref>.supabase.co"

# 2. La clave secreta. Read-Host -AsSecureString no la muestra en pantalla ni la guarda en el historial.
$clave = Read-Host "Clave secreta del piloto" -AsSecureString
$env:PILOT_SECRET_KEY = [System.Net.NetworkCredential]::new("", $clave).Password
Remove-Variable clave

# 3. Crear las cuentas. Las contraseñas van SOLO al archivo de salida, que tiene que estar fuera del repo y no existir.
npm run pilot:accounts -- crear C:\dev\piloto\invitados.csv C:\dev\piloto\contrasenas-1.csv

# 4. Verificar.
npm run pilot:accounts -- verificar C:\dev\piloto\invitados.csv

# 5. Sacar la clave de la terminal. Cerrar la ventana también la borra.
Remove-Item Env:PILOT_SECRET_KEY, Env:PILOT_SUPABASE_URL
```

Después borrá la clave en Supabase (paso 1.3).

Qué hace el script:

- No toca las cuentas que ya existen: avisa "ya existía".
- Si la lista tiene un error, no hace nada y dice en qué línea está.
- Nunca muestra ni la clave ni las contraseñas.

### 3.3. Cómo verificar que quedaron bien

1. `verificar` tiene que decir **"bien (confirmada, con su nombre)"** para cada persona y terminar en **"Listo, sin problemas."**
2. En Supabase, en **Authentication → Users**, aparecen con su correo y sin "Waiting for verification".
3. Entrá con una de las cuentas en la URL de Vercel, por **Acceso de usuarios**. Elegí una cuenta que sepa que la usás para probar, o pedile a alguien que entre.
4. Más adelante, `verificar` muestra quién ya entró y cuándo, para saber quién probó antes de la muestra.

Cuando mandaste todas las contraseñas por privado, borrá `contrasenas-1.csv`.

### 3.4. Después del piloto: borrar o cambiar contraseñas

Se cargan la URL y la clave igual que en el paso 3.2, con una clave nueva que después se borra.

| Qué | Comando | Qué pasa |
| --- | --- | --- |
| Cambiar contraseñas | `npm run pilot:accounts -- nuevas-contrasenas <lista> <salida-nueva.csv>` | La contraseña vieja deja de andar. Las nuevas van al archivo de salida. |
| Bloquear | `npm run pilot:accounts -- bloquear <lista>` | No pueden entrar más y se conserva todo lo que hicieron. Se deshace con `desbloquear`. |
| Borrar | `npm run pilot:accounts -- borrar <lista>` | Borra **solo las cuentas que nunca entraron**. Las que jugaron tienen registros que la base protege y que son los resultados del piloto: se bloquean. Borrarlas es una decisión aparte. |

Una contraseña olvidada durante la semana se resuelve con `nuevas-contrasenas` y una lista que tenga solo a esa persona.

## 4. Armar la partida (Dana es la Master; su compañero, el Co-Master)

Dana es admin de la institución, así que ya puede crear empresas: no hace falta "Habilitar creación de empresas" para nadie. En este orden:

1. **Cuentas:** el script crea las cuentas del Co-Master y de los invitados. Todos van en la lista.
2. **Piden entrar:** cada uno entra por **Ingresar → Participante** y toca **"Solicitá acceso"** (en el aviso de "Mis partidas"; también está "Unirme a otra institución" en el menú del avatar). Después busca la institución y toca **"Solicitar acceso"**.
3. **Dana los aprueba:** entra por **Ingresar → Administración → Mis instituciones →** la institución, y en las solicitudes toca **"Aprobar como miembro"**. A nadie se le habilita la creación de empresas.
4. **Dana arma todo** desde el **Panel**:
   - **"Crear empresa"**, eligiendo la institución;
   - en la empresa, **"Crear campaña"** (Dana queda como su Master);
   - en la campaña, **Miembros**: el correo del compañero, rol **Co-Master**, **"Sumar"**;
   - en la campaña, **Fichas → "Nueva ficha"**: se puede partir de una plantilla (El Búho, El Zorro, …);
   - en la campaña, **"Crear partida"**. En la partida:
     - **KPIs:** "Crear KPI y agregarlo a esta partida" (hay predefinidos: Fondos, Lead Time, Inventario), cargar los valores iniciales y **"Guardar preparación"**;
     - **Tiempos:** tipo, cantidad y duración, y **"Guardar períodos"**;
     - **Metas:** **"Guardar meta"**;
     - **Equipos:** cada invitado a su departamento;
     - **Fichas:** completar y revisar **todas** las fichas, y en cada una (**Fichas → Ver**) configurar **"Revelaciones del objetivo secreto"** (cuántas veces y cuántos segundos). Después de "Iniciar partida" la ficha y las revelaciones ya no se pueden cambiar (D-55).
5. **Iniciar:** **"Iniciar partida"**, confirmar, y después **"Iniciar <período> 1"**.
6. **Cierre:** al terminar el último período la partida pasa a **"Pendiente de evaluación"**. Dana evalúa cada meta en **Metas** y toca **"Finalizar partida"**. **Los objetivos secretos los revela y los evalúa la Master de palabra en el cierre**, departamento por departamento: la app no los evalúa ni los muestra a los demás.

**En cada partida siguiente** (la que se crea después de una completada):

- **Metas:** hay que cargarlas de nuevo; no se heredan (D-57).
- **KPIs:** revisar los heredados. Arrancan con los valores finales de la anterior, "Heredado" y protegidos; si querés otro valor, pasalo a "Redefinido" (D-56).
- **Fichas:** se copian de la partida anterior; revisalas y configurá las revelaciones antes de iniciar, igual que en la primera.

En **Equipos** solo aparecen los miembros activos de la institución. Por D-48, la Master, el Co-Master y el Observador de una campaña no pueden estar en los equipos de sus partidas: no aparecen en la lista.
