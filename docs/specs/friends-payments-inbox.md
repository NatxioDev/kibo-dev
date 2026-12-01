# Spec: Bandeja de pagos compartidos y listado de gastos

- Ticket: pendiente (crear en Linear)
- Relacionados: feature `splits` (KIBO-??, ya en `main`), `/friends`
- Rama: `feature/friends-bill-split`
- Estado: **v1 — alcance acordado, listo para implementar**

## Objetivo

Cerrar el circuito del dinero compartido: que los pagos pendientes entre amigos se **avisen
solos** y se puedan resolver sin entrar amigo por amigo, y que los gastos compartidos se puedan
**encontrar** cuando los necesitás.

**Usuario:** vos y tus amigos. Uso interno por ahora, no beta pública. Tus amigos no son
usuarios diarios, así que el aviso tiene que ser legible de un vistazo y la acción se resuelve
sin contexto previo.

**Éxito:** un amigo pide liquidar → lo ves en el badge de la barra superior sin entrar a su
perfil → confirmás o rechazás en un par de toques. Y cualquier gasto compartido pasado lo
encontrás en un listado.

### El problema concreto

El feature de gastos compartidos ya está construido y en `main`: dominio, 11 RPCs, 6 componentes
de UI, todos cableados. Pero el último tramo quedó sin hacer:

1. El badge de la barra superior (`countFriendAlertsAction`) cuenta **solicitudes de amistad,
   gastos sin clasificar y disputas** — **no** liquidaciones pendientes. El contador ya existe y
   simplemente no está contando esto.
2. Confirmar un pago exige entrar a `/friends/[userId]` de cada amigo uno por uno. No hay ninguna
   pantalla que liste los pagos pendientes.
3. No existe `/friends/expenses`: los gastos compartidos solo se ven filtrados por amigo, dentro
   de su historial.

**Decisión:** el aviso es un badge en la barra superior que ya existe, no push notifications.
Sumar push exigiría permisos del navegador, claves VAPID y un worker aparte del service worker
actual, para resolver un problema que el badge ya cubre.

## Alcance

### Entra

1. **Bandeja de pagos** en `/friends/payments` con dos grupos:
   - **Te esperan** — sos el acreedor, el amigo pidió liquidar: acciones *Recibido* / *Rechazar*.
   - **Esperando tu confirmación** — vos pediste y el otro todavía no confirmó: solo informativo.
2. **Badge** con el conteo de pagos por confirmar, que enlaza a `/friends/payments`.
3. **Listado de gastos compartidos** en `/friends/expenses`.
4. **Puntos de entrada** desde `/friends` a las dos pantallas nuevas.

### No entra

- `/friends/debts` (listado global de saldos): los saldos ya se ven en la tarjeta resumen de
  `/friends` y en la fila de cada amigo. Una tercera pantalla con los mismos datos es
  redundante.
- Push notifications.
- Unificar el `UnclassifiedInbox` de `/friends` dentro de la bandeja: los gastos sin clasificar
  son sobre tus propias partes, no sobre plata que te debe otro.
- Corrección de los bugs de correctitud detectados (se atacan después, con tests primero):
  `account_id` descartado en gastos compartidos, centavos fantasma de 0,01 en `splitEqual`,
  `amountsLocked` con semánticas divergentes entre TypeScript y SQL.

## Decisiones

1. **Sin cambios de base de datos.** Tanto la bandeja como el listado son `SELECT` sobre
   `settlements` y `shared_expenses`, que ya tienen sus políticas RLS de solo lectura:
   - `settlements`: `auth.uid() in (debtor_id, creditor_id)`
   - `shared_expenses`: `private.can_read_shared_expense(id)` (pagador o participante)
   - `shared_expense_shares`: `private.can_read_shared_expense(shared_expense_id)`
   Sin migraciones, sin RPCs nuevas, sin dependencias nuevas.
2. **El badge enlaza a `/friends/payments` cuando hay pagos por confirmar**; el ícono de amigos
   sigue apuntando a `/friends`, que es donde viven las solicitudes, los gastos sin clasificar y
   las disputas. El badge es un enlace independiente, no parte del ícono.
   - El badge **muestra el número de lo que abre**: si hay pagos por confirmar, muestra cuántos y
     lleva a la bandeja; si no, muestra el agregado de los otros tres avisos (solicitudes, sin
     clasificar, disputas) y lleva a `/friends`, como antes.
   - Los conteos que quedan fuera del badge no se pierden: las solicitudes pendientes ya tienen
     su propio badge en el botón "+ Agregar" de `/friends`, y los gastos sin clasificar y las
     disputas se listan uno por uno en el `UnclassifiedInbox`. El `aria-label` del ícono siempre
     menciona los cuatro.
3. **La bandeja reusa el `SettlementPanel` que ya existe.** Se extrae la tarjeta de pago
   pendiente a un componente compartido para no duplicar la lógica de confirmar/rechazar en dos
   lugares.
4. **El conteo del badge cuenta solo lo que requiere tu acción** (sos el acreedor). Un pago que
   vos pediste y el otro tiene que confirmar no suma al badge: no hay nada que hacer.
5. **La lógica de resumen va en funciones puras testeables**, no en el adaptador de Supabase:
   `buildSharedExpenseSummaries` y `buildPendingPayments` (`domain/sharedExpenses.ts`).
6. **Un pago confirmado o rechazado refresca los contadores de la barra superior**, que si no
   quedarían con el valor anterior hasta cambiar de ruta o de pestaña.

## Criterios de aceptación (verificables)

1. `/friends/payments` lista los pagos pendientes separados en "Te esperan" y "Esperando tu
   confirmación", con la persona, el monto, la moneda y la fecha.
2. En "Te esperan" se puede confirmar o rechazar el pago sin salir de la pantalla, y la lista se
   actualiza al terminar.
3. En "Esperando tu confirmación" no hay acciones: solo informa quién tiene que confirmar.
4. El badge de la barra superior muestra los pagos por confirmar y, cuando hay, es un enlace a
   `/friends/payments`. Sin pagos por confirmar, mantiene el agregado de siempre (solicitudes +
   sin clasificar + disputas) apuntando a `/friends`. El `aria-label` del ícono lista los cuatro
   conteos.
5. `/friends/expenses` lista los gastos compartidos del usuario, del más reciente al más viejo,
   con comercio o descripción, fecha, total, moneda y la parte que le corresponde a cada uno.
6. Desde `/friends` se llega a `/friends/payments` y a `/friends/expenses`.
7. Un usuario sin gastos compartidos ve un estado vacío en ambas pantallas, no un error.
8. Un gasto del que al usuario lo sacaron al editar el reparto no aparece en su listado, y los
   participantes que quedaron afuera no se muestran como contrapartes.
9. Las consultas de la bandeja y del listado no devuelven gastos ni pagos de terceros: se apoya
   en RLS, no en filtrado en el cliente.
10. `bun run lint`, `bun run test` y `bun run build` pasan.

## Tech Stack

- Next.js 16.3.6 (App Router) + React 19.2 — leer la guía correspondiente en
  `node_modules/next/dist/docs/` antes de escribir código (regla de `AGENTS.md`).
- Tailwind CSS v4 (tokens en `src/app/globals.css`, modo oscuro por clase `.dark`).
- Supabase (PostgREST + RLS) mediante `@supabase/supabase-js`.
- Vitest para tests unitarios.
- Bun 1.2 como package manager.

## Commands

```
Dev:        bun dev
Lint:       bun run lint
Test:       bun run test
Build:      bun run build
```

## Project Structure

```
src/app/friends/payments/page.tsx       → Server Component de la bandeja
src/app/friends/expenses/page.tsx       → Server Component del listado
src/features/splits/domain/models.ts    → PendingPayment, SharedExpenseSummary
src/features/splits/domain/sharedExpenses.ts → funciones puras del resumen (con tests)
src/features/splits/domain/Split.repository.ts → listPendingPayments, listSharedExpenses, countPendingPayments
src/features/splits/infrastructure/supabase/SupabaseSplit.repository.ts → implementaciones
src/features/splits/components/PaymentsInbox.tsx      → bandeja (Client Component)
src/features/splits/components/SharedExpenseList.tsx  → listado
src/features/splits/components/PendingSettlementCard.tsx → tarjeta extraída de SettlementPanel
src/features/splits/actions/split.action.ts → conteo del badge
src/features/friends/components/FriendsLink.tsx → badge con enlace a /friends/payments
src/features/friends/hooks/usePendingFriendRequests.ts → contador nuevo + evento de refresco
src/features/transactions/components/formatters.ts → formatAppDate (fecha en zona de la app)
```

## Code Style

Sigue el estilo existente: componentes función con props tipadas, `className` opcional al final,
Tailwind para layout, sin comentarios obvios.

- Los **Server Components** leen los datos con `createServerDependencies()` y los pasan como props
  a los componentes cliente.
- Las **mutaciones** siguen el patrón de `split.action.ts`: validar con zod, delegar al caso de
  uso, `revalidatePath()` después de la mutación.
- Los **nombres de dominio** van en inglés en `domain/` (`PendingPayment`,
  `SharedExpenseSummary`) y los textos de UI en español, como en el resto del feature.

## Reglas de estado

### Contenido de la bandeja

```
pending settlement && soy acreedor (creditor_id === me) → "Te esperan"    (acciones)
pending settlement && soy deudor   (debtor_id === me)   → "Esperando tu confirmación" (sin acciones)
```

Un settlement `pending` siempre fue creado por el deudor (`request_settlement` deja
`initiated_by = 'debtor'`). `record_received_payment` crea el settlement ya `confirmed`, así que
nunca aparece en la bandeja.

### Contenido del listado de gastos

Se listan los `shared_expenses` donde el usuario es pagador o participante, ordenados por fecha
descendente. Cada fila muestra la parte del usuario (`myAmount`) y el total del gasto. Solo el
pagador puede editar el gasto: la fila del pagador enlaza a
`/friends/expenses/[expenseId]/edit`; las demás no enlizan.

El listado habla de **gastos**, no de saldos: la fila dice "tu parte" o "pagaste el total", nunca
"te deben X". El balance neto (descontando disputas y pagos ya solicitados) vive en `/friends` y
en el perfil del amigo; mostrar los dos con el mismo nombre confundiría.

Reglas del resumen (`buildSharedExpenseSummaries`):

- Un gasto **activo** del que el usuario ya no tiene parte propia (quedó `voided` al editar el
  reparto) **no se lista**: ya no es parte de ese gasto.
- Las contrapartes de un gasto activo son las partes **no anuladas**: quien salió del reparto no
  aparece.
- En un gasto **anulado** se muestran todas las partes, porque interesa saber con quién se hizo.
- La fila distingue `pending` (por clasificar), `disputed` (en revisión) y `voided` (anulado).

## Testing Strategy

- **Unitario (Vitest):** `buildSharedExpenseSummaries` y `buildPendingPayments` en
  `src/features/splits/domain/sharedExpenses.test.ts`. Casos: pagador y participante, pagador que
  no consumió, participante que salió del reparto (no se lista), gasto anulado (se lista con
  todas las contrapartes), parte en revisión, contraparte sin perfil, y los dos roles de la
  bandeja.
- **Manual:** crear un gasto compartido con un amigo, pedir una liquidación, verificar que
  aparece en la bandeja del acreedor, que el badge cambia, y que confirmar/rechazar actualiza la
  lista.
- **Regresión:** lint + test + build; recorrer `/friends`, `/friends/[userId]`,
  `/friends/payments`, `/friends/expenses` y el login.

## Boundaries

- **Siempre:** respetar la regla de capas server-only del README; no filtrar por `user_id`
  Explicitado en el cliente para autorizar datos (la RLS lo hace); validar entradas con zod en
  las server actions; correr lint, test y build antes de cada commit.
- **Preguntar antes:** agregar dependencias; cambiar textos de UI existentes; tocar la migración
  de `shared_expenses`; cambiar la semántica de `revalidatePath` en `split.action.ts`.
- **Nunca:** escribir en `settlements` o `shared_expenses` desde el cliente (las tablas tienen
  `revoke insert, update, delete`); duplicar la lógica de confirmar/rechazar en la bandeja;
  inventar una columna o RPC nueva para resolver algo que RLS ya resuelve.

## Success Criteria

- [ ] `/friends/payments` existe y separa los dos grupos de pagos pendientes.
- [ ] Confirmar o rechazar un pago desde la bandeja funciona y la lista se actualiza.
- [ ] El badge cuenta los pagos por confirmar y enlaza a `/friends/payments`.
- [ ] `/friends/expenses` lista los gastos compartidos con la parte de cada uno.
- [ ] `/friends` enlaza a las dos pantallas nuevas.
- [ ] Estados vacíos amigables en ambas pantallas.
- [ ] Lint, test y build en verde.

## Open Questions

Ninguna bloqueante. Queda para decidir en una historia aparte: si `/friends/debts` vale la pena
como listado global de saldos, y si el aviso de pagos debería llegar también por push.
