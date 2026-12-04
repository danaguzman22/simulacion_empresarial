# Piloto con invitados (#116)

Muestra con un grupo chico de invitados, en la nube, la semana del 9 al 15/12/2026. Excepción a D-13 registrada en `docs/DECISIONES.md` (D-51).

Reglas de la semana:

- `main` congelado: cada merge a `main` se despliega solo en Vercel.
- Sin migraciones ni cambios a mano en la base de la nube.
- Registro abierto cerrado: las cuentas las crea Dana con el script.
- Los secretos van solo en el panel de Vercel o, por un rato, en la terminal de Dana. Nunca en el repo, en un archivo ni en el chat.

Los nombres de los menús de Vercel y Supabase pueden cambiar un poco. Si algo no aparece donde dice esta guía, buscá la palabra entre comillas.

## Antes de desplegar (lunes): migraciones de la nube

Estado verificado el 04/12/2026, en solo lectura y sin aplicar nada: la nube tiene 37 migraciones registradas, hasta `0036_assignment_candidates`. Faltan `0037` a `0040`, que se aplican el lunes con backup, el preflight de cada una (`database/preflight/<número>.sql`) y el OK de Dana.

### Diferencia conocida y no bloqueante: hashes de 0011 y 0029

Al comparar `drizzle.__drizzle_migrations` de la nube con los archivos del repo, coinciden 35 de 37 hashes. Los dos que no coinciden son de septiembre de 2026:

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

### 2.4. Desplegar y probar

1. Entrá a **Deployments**, tocá el último y elegí **⋯ → Redeploy**.
2. Cuando diga **Ready**, abrí la URL `.vercel.app`.
3. Entrá a **Acceso de usuarios** y revisá que **no** aparezca "Crear mi cuenta".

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

## 4. Preparar al Master (con la app de hoy)

En NEXUS, "habilitar creación de empresas" es el rol de docente de la institución. Hay que hacerlo en este orden:

1. **Cuenta:** el script crea la cuenta del Master, que va en la lista.
2. **Él pide entrar:** entra por **Acceso de usuarios**, toca **"Unirme a otra institución"** (en el menú del avatar o en el aviso de la portada), busca la institución y toca **"Solicitar acceso"**.
3. **Vos lo aprobás:** entrá por **Acceso administrativo → Mis instituciones →** la institución. En las solicitudes, tocá **"Aprobar como miembro"**.
4. **Vos lo habilitás:** en la misma pantalla, en la lista de miembros, en su fila, tocá **"Habilitar creación de empresas"** y confirmá. Desde ahí figura como "Docente".
5. **Él arma todo:** entra por **Acceso administrativo → Panel → "Crear empresa"**, elige la institución y crea la empresa. Después crea la campaña (queda como su Master), las fichas y las partidas.

Los invitados pasan por los pasos 2 y 3: piden acceso y vos los aprobás como miembros, **sin** habilitar. Recién ahí aparecen en **Equipos** para que el Master los asigne. Solo aparecen los miembros activos de la institución.

Por D-48, el Master, el Co-Master y el Observer de una campaña no pueden estar en los equipos de sus partidas.
