# Kibo

Gestor personal de ingresos y gastos.

## Stack

- **Next.js** 16 (App Router)
- **TypeScript**
- **Supabase** (Auth + PostgreSQL + RLS)
- **Tailwind CSS**
- **Zod**
- **Bun** como package manager

## Funcionalidades

- Autenticación con Google (Supabase OAuth) y Passkeys (WebAuthn, beta), logout y sesión con cookies
- Perfil con `@username` único (elegido en onboarding y editable con límite de días), nombre visible editable y avatar de Google
- Protección de rutas privadas y gate de onboarding (`proxy.ts`)
- Amigos: buscar por `@username`, enviar/aceptar/rechazar solicitudes y eliminar amistades
- Gastos compartidos: dividir un gasto entre amigos, liquidar saldos y confirmar pagos pendientes
  desde una bandeja (`/friends/payments`) y un listado de los gastos (`/friends/expenses`)
- Dashboard: ingresos, gastos, balance, gastos por categoría y últimas transacciones
- Filtros de período (este mes / mes pasado / últimos 3 meses) y moneda (BOB / USD)
- CRUD de transacciones (`source = MANUAL`, `status = CONFIRMED`)
- Configuración de categorías (con emoji) y métodos de pago
- Activar / desactivar categorías y métodos (sin borrado físico)
- Feedback de usuarios (bug / idea / otro) persistido en Supabase
- Defaults de categorías y métodos de pago al registrarse (trigger en Supabase)

## Requisitos

- Bun ≥ 1.2
- Proyecto Supabase con las tablas `categories`, `payment_methods`, `transactions`, `feedback`, `profiles` y `friendships`, Auth y RLS configurados
- Proveedor Google configurado en Supabase (ver [Autenticación con Google](#autenticación-con-google))

## Setup

1. Instalar dependencias:

```bash
bun install
```

2. Copiar variables de entorno:

```bash
cp .env.local.example .env.local
```

3. Completar en `.env.local`:

```env
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
SUPABASE_SECRET_KEY=
# NEXT_PUBLIC_VAPID_PUBLIC_KEY=   (opcional, solo para probar otro par)
# USERNAME_CHANGE_COOLDOWN_DAYS=30
```

Las obtienes en el dashboard de Supabase → **Connect** o **Project Settings → API Keys**. En el navegador solo se usa la **publishable key**. `SUPABASE_SECRET_KEY` (sección **Secret keys**) es solo de servidor: nunca le pongas prefijo `NEXT_PUBLIC_`. Se usa únicamente en la Server Action que cambia el `@username`.

La clave pública VAPID (base64url, 65 bytes) viene por defecto en `src/features/notifications/domain/vapidKey.ts`: es pública por diseño y no hace falta configurarla en Vercel. La privada no va en el repo: vive en Supabase secrets (`VAPID_KEYS_JWK`) y solo la usa la Edge Function `send-push`. Rotar el par obliga a cambiar la constante y a que todos los dispositivos se re-suscriban.

`USERNAME_CHANGE_COOLDOWN_DAYS` define cuántos días deben pasar entre cambios de `@username` (por defecto 30; `0` = sin límite). Configura las variables de Supabase también en Vercel.

**Purga de QR de cobro (KIBO-174).** [`vercel.json`](vercel.json) programa un Vercel Cron diario (08:00 UTC, 04:00 en Bolivia) que llama a `/api/cron/purge-payment-qr`. La ruta borra del bucket `payment-qr` los archivos anotados al reemplazar o eliminar un QR y los objetos sin fila con más de 24 horas. Necesita `CRON_SECRET` (Vercel lo manda como `Authorization: Bearer …`) y `SUPABASE_SECRET_KEY` en Production; sin `CRON_SECRET` la ruta responde 404. El proxy deja pasar `/api/cron/` sin sesión, porque cada ruta valida el secreto. Los crons de Vercel solo corren en el deploy de producción.

4. Arrancar en desarrollo:

```bash
bun run dev
```

Abre [http://localhost:3000](http://localhost:3000).

## Autenticación

El login ofrece **Google OAuth** y **Passkeys (WebAuthn)**. No hay registro ni login por email/contraseña. Ambos métodos producen la misma sesión de Supabase Auth; `proxy.ts` y el resto de Kibo no distinguen el método usado.

### Google

1. **Google Cloud Console** → Google Auth Platform:
   - Crea un OAuth client de tipo **Web application**.
   - En **Authorized redirect URIs** agrega `https://<project-ref>.supabase.co/auth/v1/callback`.
   - En **Audience**, el tipo de público es **External**. Mientras la app esté en modo **Testing**, solo pueden entrar las cuentas agregadas en **Test users** (máximo 100). Para abrirla a cualquiera, pulsa **Publish app**. Con los scopes básicos (`openid`, `email`, `profile`) no se requiere revisión de Google, salvo que agregues logo o dominios (verificación de marca).
2. **Supabase** → Authentication → **Sign In / Providers**:
   - Activa **Google** con el Client ID y Client Secret del paso anterior.
   - Desactiva **Email**.
3. **Supabase** → Authentication → **URL Configuration**:
   - **Site URL**: la URL de producción.
   - **Redirect URLs**: `http://localhost:3000/auth/callback` y `https://<tu-dominio>/auth/callback`.

Flujo Google: `/login` → Google → `/auth/callback` (canjea el código por la sesión) → si el perfil no tiene `username`, `/onboarding`; si ya lo tiene, `/`.

Un usuario antiguo de email que entre con Google usando el mismo correo (ya verificado) se vincula automáticamente a su cuenta y conserva sus datos.

### Passkeys (WebAuthn, beta)

Las Passkeys usan la API de `@supabase/supabase-js` (`signInWithPasskey`, `registerPasskey`, `auth.passkey.list|update|delete`). En versiones recientes esa API está **habilitada por defecto** (el flag `auth.experimental.passkey` quedó deprecado). La superficie de Supabase Auth para Passkeys puede cambiar; trátala como **beta**.

**Configuración en Supabase** (Authentication → WebAuthn / Passkeys, o equivalente del dashboard):

| Entorno | Relying Party Display Name | Relying Party ID | Origins |
|---------|----------------------------|------------------|---------|
| Local | `Kibo` | `localhost` | `http://localhost:3000` |
| QA | `Kibo` | dominio de QA (sin esquema) | `https://<qa-domain>` |
| Producción | `Kibo` | dominio de producción (sin esquema) | `https://<prod-domain>` |

El **RP ID es una decisión estable**: cambiarlo invalida las Passkeys ya registradas para ese RP. En local suele ser `localhost`; en producción el hostname canónico de la app (p. ej. `app.kibo.example`), no un subdominio distinto al que usa el usuario.

Flujo Passkey:

1. El usuario inicia sesión con Google (u otra Passkey ya registrada).
2. En **Ajustes → Seguridad** registra una Passkey (ceremonia WebAuthn en el dispositivo).
3. Tras cerrar sesión, en `/login` puede usar **Continuar con Passkey** (credencial discoverable; no pide email ni username).
4. Supabase crea la sesión habitual; Kibo navega a `/` y `proxy.ts` aplica el mismo gate de onboarding.

Google permanece como método de recuperación si se pierde el dispositivo o se eliminan las Passkeys.

## Base de datos

Las migraciones nuevas se versionan en [`supabase/migrations/`](supabase/migrations/). La tabla `profiles`:

- `username` (`citext`, único, `^[a-z0-9_]{3,20}$`, no reservado). Se elige en el onboarding; después solo se puede cambiar desde Ajustes, una vez cada `USERNAME_CHANGE_COOLDOWN_DAYS` días.
- El cambio pasa por una Server Action con la secret key; un trigger bloquea cualquier cambio de `username` hecho con la sesión del usuario y registra `username_changed_at`.
- `display_name` y `avatar_url` se completan desde Google al crear el usuario (trigger en `auth.users`).
- RLS: cualquier usuario autenticado puede leer perfiles (para buscar amigos); cada uno solo actualiza el suyo.

La tabla `friendships`:

- `requester_id` y `addressee_id` referencian `profiles.id`; `status` es `pending` o `accepted`.
- Un índice único sobre el par ordenado impide dos relaciones entre las mismas personas (en cualquier dirección), y un check impide agregarse a uno mismo.
- Rechazar, cancelar o eliminar una amistad borra la fila. Un trigger solo permite cambiar `status` y registra `responded_at`.
- RLS: solo los participantes ven la fila; cada uno solo crea solicitudes propias en `pending`; solo el destinatario puede aceptarlas; cualquiera de los dos puede borrarla.

### Web Push

`notifications.push_status` funciona como cola: `private.enqueue_notification` deja la fila en `pending` solo si el usuario tiene la categoría activa **y** algún dispositivo suscrito. La Edge Function [`send-push`](supabase/functions/send-push/index.ts) la entrega y actualiza el estado.

- Se invoca desde el servidor con `sendPush(notificationId)` después de crear la notificación.
- Se autentica con `PUSH_DISPATCH_SECRET` (Supabase secret y `.env.local`), no con JWT de usuario: por eso la función tiene `verify_jwt = false`.
- Borra la suscripción ante 404/410 y cuenta el fallo ante 429/5xx.
- Las claves VAPID se derivan de `VAPID_KEYS_JWK`; el payload es el mismo que consume el service worker.

**Reintentos (KIBO-106).** Si el envío falla, `send-push` deja la fila otra vez en `pending` con `push_next_attempt_at` según el backoff 1m / 5m / 30m / 2h / 6h. Después de 5 reintentos queda en `failed`. `push_attempts` cuenta los envíos hechos.

- El job de `pg_cron` `push-retry` corre cada minuto `private.dispatch_pending_pushes()`, que invoca `send-push` con `pg_net` para los pendientes vencidos y libera los envíos colgados (lease de 5 minutos en `sending`).
- Un push con más de 24 horas sin entregarse se da por fallido.
- El job `notifications-retention` borra todos los días las notificaciones leídas hace más de 90 días.
- La URL y el secret de invocación viven en Vault, nunca en migraciones. Una sola vez por proyecto, desde el SQL editor:

```sql
select vault.create_secret('https://<project-ref>.supabase.co/functions/v1/send-push', 'send_push_url');
select vault.create_secret('<el mismo valor que PUSH_DISPATCH_SECRET>', 'push_trigger_secret');
```

Sin esos dos secrets el cron no hace nada.

**Deploy.** Un push a `main` que toque `supabase/functions/**` o `supabase/config.toml` corre [`.github/workflows/supabase-functions.yml`](.github/workflows/supabase-functions.yml): carga los secrets de la función y despliega `send-push`. También se puede correr a mano desde Actions. Necesita estos secrets en GitHub:

| Secret | Uso |
| --- | --- |
| `SUPABASE_ACCESS_TOKEN` | Token personal de Supabase (Account → Access Tokens) |
| `SUPABASE_PROJECT_REF` | Ref del proyecto (`<project-ref>.supabase.co`) |
| `VAPID_KEYS_JWK` | Opcional. Si está, se sube a Supabase en cada deploy |
| `PUSH_DISPATCH_SECRET` | Opcional. Ídem |

`VAPID_SUBJECT` se fija en `mailto:hola@usekibo.app`. Las migraciones no se aplican desde CI.

## Scripts

```bash
bun run dev           # desarrollo
bun run build         # build de producción
bun run start         # servir build
bun run lint          # ESLint
bunx tsc --noEmit     # typecheck
bun run release:dry   # simular el próximo release (sin publicar)
bun run release:local # bump manual local (solo si CI no aplica)
```

## Versionado

- La versión vive en `package.json` y se muestra en `/settings` (`Kibo beta vX.Y.Z`). La etapa (`beta`) se define en `APP_STAGE` (`src/lib/version.ts`).
- Opcional: override con `NEXT_PUBLIC_APP_VERSION` en el entorno de deploy.
- **Husky** exige Conventional Commits (`feat:`, `fix:`, `chore:`, …).

### Automático en GitHub (recomendado)

Al hacer **push / merge a `main`**, el workflow [`.github/workflows/release.yml`](.github/workflows/release.yml) corre **semantic-release**:

| Tipo de commit | Versión |
|----------------|---------|
| `fix:` / `perf:` / `refactor:` | patch (`0.0.x`) |
| `feat:` | minor (`0.x.0`) |
| `BREAKING CHANGE` / `!` | major (`x.0.0`) |
| `docs:` / `chore:` / `ci:` / `test:` | sin release |

El bot actualiza `package.json`, `CHANGELOG.md`, crea tag `vX.Y.Z` y un GitHub Release.

**Primera vez** (si aún no hay tags), ancla la versión actual para no saltar de más:

```bash
git tag v0.0.4
git push origin v0.0.4
```

Flujo diario:

1. PR con commits `feat:` / `fix:` …
2. Merge a `main`
3. GitHub Actions publica la versión
4. Tras el deploy, Settings muestra la nueva versión

### Manual (opcional)

```bash
bun run release:local   # interactive con bumpp
git push --follow-tags
```

## Rutas principales

| Ruta | Descripción |
|------|-------------|
| `/` | Dashboard |
| `/login` | Iniciar sesión con Google o Passkey |
| `/auth/callback` | Retorno de OAuth (canje del código por la sesión) |
| `/onboarding` | Elegir `@username` tras el primer login |
| `/friends` | Resumen de deudas, gastos por clasificar y lista de amigos |
| `/friends/requests` | Buscar amigos y ver las solicitudes |
| `/friends/[userId]` | Saldos, pagos pendientes e historial con un amigo |
| `/friends/payments` | Bandeja de pagos pendientes entre amigos |
| `/friends/expenses` | Listado de los gastos compartidos |
| `/friends/expenses/[expenseId]/edit` | Editar un gasto compartido (solo el pagador) |
| `/friends/debts/new` | Añadir una deuda que te deben |
| `/transactions` | Listado de transacciones |
| `/transactions/new` | Nueva transacción (también permite dividir un gasto) |
| `/transactions/[id]` | Detalle de transacción |
| `/transactions/[id]/edit` | Editar transacción |
| `/reportes` | Exportar transacciones a CSV / XLSX |
| `/settings` | Configuración |
| `/settings/profile` | Editar perfil (`@username` y nombre visible) |
| `/settings/accounts` | Cuentas financieras (alta, edición y activación) |
| `/settings/categories` | Categorías |
| `/settings/payment-methods` | Métodos de pago |
| `/settings/security` | Passkeys y sesión |
| `/settings/feedback` | Enviar feedback |
| `/settings/install` | Instalar la PWA |
| `/settings/novedades` | Novedades de cada versión |
| `/privacy` | Política de privacidad |

## Estructura

```text
src/
├── app/                 # App Router (páginas)
├── core/                # DI (DependencyProvider, DependencyFactory)
│   └── domain/          # Tipos compartidos (ServiceResult)
├── features/
│   ├── auth/            # Clean Arch
│   ├── dashboard/       # Clean Arch (GetDashboardData)
│   ├── transactions/    # Clean Arch
│   ├── categories/      # Clean Arch
│   ├── payment-methods/ # Clean Arch
│   ├── feedback/        # Clean Arch
│   ├── friends/         # Clean Arch (búsqueda y solicitudes de amistad)
│   └── profile/         # Clean Arch (username, nombre visible)
├── lib/supabase/        # clientes browser, server y proxy
└── types/
```

Cada feature usa `domain/` → `application/` → `infrastructure/supabase/` (+ `hooks/`, `components/`, `schemas/` según aplique).

**Clean Arch:** UI/hooks → use cases → interfaces ← adaptadores `Supabase*`. Composition root en `core/`. Todos los features de datos/auth están migrados.

### Regla de capas (server-only)

**Principio:** Las lecturas de datos se ejecutan en el servidor; el cliente solo conserva `authRepository` para cerrar sesión.

**Flujo de capas:**

1. **Server Components** → leen datos con `createServerDependencies()` (casos de uso + repositorios) y los pasan como props a componentes cliente
2. **Server Actions** → punto de entrada público validado con **zod** + sesión, delegan a casos de uso
3. **Casos de uso** (application) → lógica de negocio, llaman a repositorios
4. **Repositorios** (infrastructure) → marcados con `server-only`, acceden a Supabase
5. **Server Actions** → ejecutan `revalidatePath()` tras mutaciones para invalidar caché

**Consideraciones:**

- Cada server action es un **endpoint público**: siempre validar entrada (zod) y sesión
- Las lecturas van en **Server Components** cuando es posible (datos iniciales de página)
- Las lecturas se quedan en el **cliente** cuando son reactivas (búsqueda con debounce, eventos de visibilidad, localStorage)

## Seguridad

- La app usa solo la **publishable key** en el frontend
- El acceso a datos se apoya en **Supabase Auth + RLS**
- Nunca se envía `user_id` desde inputs del usuario para autorizar datos

## Notas

- El dashboard no mezcla monedas: filtra por BOB o USD
- Las transacciones en borrador (`DRAFT`) no entran en el resumen
- Una categoría o método desactivado no aparece al crear transacciones, pero sigue visible en el historial

## Tasks futuras

Ideas pendientes (sin orden fijo):

- [x] Inicio de sesión con Google (OAuth)
- [ ] Otros proveedores OAuth (Apple, etc.)
- [x] Onboarding con `@username` único
- [x] Amigos: buscar por `@username` y agregar (tabla `friendships` referenciando `profiles.id`)
- [x] Cambio de `@username` con límite de días configurable
- [x] Passkeys (WebAuthn) para login sin contraseña
- [ ] Paginación / infinite scroll en el listado de transacciones
- [ ] Búsqueda por texto (comercio, descripción)
- [ ] Filtro por moneda en `/transactions`
- [x] Filtro por rango de fechas en `/transactions`
- [ ] Captura no manual: imagen, texto o audio (`source = IMAGE | TEXT | AUDIO`)
- [ ] Flujo de borradores (`status = DRAFT`) y confirmación
- [ ] Color elegible por categoría: columna `color` en `categories` (Supabase) y selector en el formulario. Hoy el color se asigna automáticamente a partir del id (`features/categories/categoryColor.ts`); el valor guardado debería tener prioridad y usar el automático como fallback
- [ ] Presupuestos por categoría / mes y alertas de límite
- [ ] Conversión o vista unificada multi-moneda en el dashboard
- [ ] Gráficos de tendencia (ingresos vs gastos en el tiempo)
- [ ] Exportar transacciones (CSV / PDF)
- [ ] Recurrencias (suscripciones, sueldo, etc.)
- [ ] PWA / instalación en móvil
- [x] Edición del nombre visible
- [ ] Avatar propio (hoy se usa el de Google)
- [ ] Panel interno para revisar feedback de usuarios

## Sueños

Cosas que nos encantaría que Kibo tenga algún día:

- [ ] Badge de **Founder** para quienes usaron Kibo durante la beta: marcar a esos usuarios (p. ej. columna `is_founder` o `joined_during_beta` en `profiles`, calculada por `created_at` antes de la fecha de salida de la beta) y mostrar el badge en su perfil y junto a su `@username`

## Deuda técnica

- [x] Desacoplar Supabase detrás de repositorios/adapters — **features migrados: transactions, categories, payment-methods, dashboard, auth, feedback, profile**
- [ ] Generar tipos de DB con Supabase CLI (`Database`) en lugar de tipos manuales
- [x] Unificar lecturas activas de categorías/métodos en el mismo repository del feature
- [ ] Añadir tests (al menos unitarios de utils/schemas y smoke de páginas críticas)
- [ ] Versionar migraciones SQL / schema en el repo — **iniciado**: `profiles` ya vive en `supabase/migrations/`; faltan las migraciones previas (categorías, métodos de pago, transacciones, feedback)
- [ ] Revisar mutaciones client-side vs server actions donde convenga (auth, feedback, CRUD)
