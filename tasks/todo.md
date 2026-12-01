# Tareas: Bandeja de pagos compartidos y listado de gastos

Spec: `docs/specs/friends-payments-inbox.md` · Plan: `tasks/plan.md`

Comandos: `bun run lint` · `bun run test` · `bun run build` · `bun dev`

Antes de cada tarea que toque Next.js, leer la guía relevante en `node_modules/next/dist/docs/`.

---

## Fase 1: Dominio y datos

## Task 1: Tipos de dominio y contrato del repositorio

**Description:** Agregar `PendingPayment` y `SharedExpenseSummary` a
`src/features/splits/domain/models.ts`, y los métodos `listPendingPayments()`,
`listSharedExpenses()` y `countPendingPayments()` a la interfaz `SplitRepository`.

**Acceptance criteria:**
- [x] `PendingPayment` tiene id, amount, currency, role (`creditor` | `debtor`),
      counterparty (`FriendProfile`) y createdAt.
- [x] `SharedExpenseSummary` tiene id, totalAmount, currency, date, merchant, description, status,
      isPayer, myAmount, myConsumes, myShareStatus y counterparties (`FriendProfile[]`).
- [x] `SplitRepository` declara los tres métodos nuevos.

**Verification:**
- [x] Typecheck: `bunx tsc --noEmit -p .`

**Files likely touched:**
- `src/features/splits/domain/models.ts`
- `src/features/splits/domain/Split.repository.ts`

**Estimated scope:** S

---

## Task 2: Implementaciones en `SupabaseSplit.repository`

**Description:** Implementar los tres métodos con consultas `SELECT` dedicadas (no `loadGraph()`).
`listPendingPayments` trae los `settlements` pendientes con el perfil de la contraparte;
`listSharedExpenses` trae los `shared_expenses` del usuario con los shares embebidos, agrupados
por gasto; `countPendingPayments` cuenta con `head: true` los pendientes donde el usuario es
acreedor.

**Acceptance criteria:**
- [x] `listPendingPayments` devuelve los pendientes con `role` calculado según si el usuario es
      acreedor o deudor, ordenados del más nuevo al más viejo.
- [x] `listSharedExpenses` devuelve un item por gasto, con la parte del usuario (`myAmount`) y las
      contrapartes, ordenado por fecha descendente.
- [x] `countPendingPayments` cuenta solo los pendientes donde el usuario es acreedor.
- [x] Las consultas se apoyan en RLS; no se filtran por `user_id` en el cliente.
- [x] Sin llamadas a `loadGraph()` en los tres métodos.

**Verification:**
- [x] Typecheck y lint
- [x] Las tres consultas responden 200 contra el PostgREST real (embed `shared_expense_shares`
      incluido); el conteo con `head` + `count=exact` devuelve el número.

**Files likely touched:**
- `src/features/splits/infrastructure/supabase/SupabaseSplit.repository.ts`

**Estimated scope:** M

---

## Fase 2: Aviso

## Task 3: Badge con pagos por confirmar

**Description:** Agregar `paymentsToConfirm` a `FriendAlertCounts`, incluirlo en
`countFriendAlertsAction`, exponerlo en `useFriendAlerts` y renderizarlo en `FriendsLink`. El
badge pasa a ser un enlace a `/friends/payments` cuando hay pagos por confirmar; el ícono de
amigos sigue apuntando a `/friends`.

**Acceptance criteria:**
- [x] `countFriendAlertsAction` devuelve `paymentsToConfirm`.
- [x] `FriendsLink` incluye el conteo en el `aria-label` y muestra el número de lo que abre.
- [x] El badge es un enlace a `/friends/payments` cuando `paymentsToConfirm > 0`; si no, se
      mantiene como indicador no interactivo con el agregado de siempre.
- [x] `AppTopBar` pasa el nuevo valor y `aria-current` solo marca la ruta exacta.
- [x] Confirmar o rechazar un pago refresca los contadores de la barra superior.

**Verification:**
- [x] Typecheck y lint
- [ ] Manual: el badge cambia al crear una liquidación pendiente y el enlace lleva a la bandeja

**Files likely touched:**
- `src/features/splits/domain/models.ts`
- `src/features/splits/actions/split.action.ts`
- `src/features/friends/hooks/usePendingFriendRequests.ts`
- `src/features/friends/components/FriendsLink.tsx`
- `src/features/settings/components/AppTopBar.tsx`
- `src/features/splits/components/PendingSettlementCard.tsx`

**Estimated scope:** S

---

## Fase 3: Pantallas

## Task 4: Extraer `PendingSettlementCard`

**Description:** Mover la tarjeta de pago pendiente de `SettlementPanel.tsx` a
`src/features/splits/components/PendingSettlementCard.tsx`, con props explícitas
(`settlement`, `counterparty`, `role`) para que sirva tanto en el panel del amigo como en la
bandeja.

**Acceptance criteria:**
- [x] El componente no depende del `profile` del amigo: recibe la contraparte y el rol.
- [x] `SettlementPanel` lo usa y su comportamiento no cambia.

**Verification:**
- [x] Typecheck y lint
- [ ] Manual: `/friends/[userId]` confirma y rechaza igual que antes

**Files likely touched:**
- `src/features/splits/components/PendingSettlementCard.tsx`
- `src/features/splits/components/SettlementPanel.tsx`

**Estimated scope:** S

---

## Task 5: `PaymentsInbox` y `/friends/payments`

**Description:** Componente cliente que recibe los pagos pendientes y los separa en "Te esperan"
(con acciones) y "Esperando tu confirmación" (informativo). Server Component en
`src/app/friends/payments/page.tsx` que lee los datos y los pasa como props.

**Acceptance criteria:**
- [x] Los dos grupos se muestran con persona, monto, moneda y fecha.
- [x] Confirmar o rechazar actualiza la lista sin salir de la pantalla.
- [x] El grupo informativo no ofrece acciones.
- [x] Sin pagos pendientes se muestra un estado vacío.
- [x] La fecha usa la zona horaria de la app, no UTC.

**Verification:**
- [x] Typecheck, lint y build
- [ ] Manual: confirmar un pago pendiente y ver que desaparece de la lista

**Files likely touched:**
- `src/features/splits/components/PaymentsInbox.tsx`
- `src/app/friends/payments/page.tsx`
- `src/features/transactions/components/formatters.ts`

**Estimated scope:** M

---

## Task 6: `SharedExpenseList` y `/friends/expenses`

**Description:** Listado de los gastos compartidos del usuario con la parte que le corresponde a
cada uno. Server Component en `src/app/friends/expenses/page.tsx`.

**Acceptance criteria:**
- [x] Un item por gasto, del más reciente al más viejo.
- [x] Cada fila muestra comercio o descripción, fecha, total y la parte del usuario.
- [x] Solo el pagador enlaza a `/friends/expenses/[expenseId]/edit`.
- [x] Sin gastos compartidos se muestra un estado vacío.
- [x] La fila habla de gastos ("tu parte"), no de saldos ("te deben"), para no contradecir al
      balance de `/friends`.

**Verification:**
- [x] Typecheck, lint y build
- [ ] Manual: la lista coincide con los gastos del historial de cada amigo

**Files likely touched:**
- `src/features/splits/components/SharedExpenseList.tsx`
- `src/app/friends/expenses/page.tsx`

**Estimated scope:** M

---

## Task 7: Puntos de entrada desde `/friends`

**Description:** Agregar a `/friends` los enlaces a `/friends/payments` y `/friends/expenses`.

**Acceptance criteria:**
- [x] Se llega a la bandeja y al listado desde `/friends`.
- [x] La bandeja muestra cuántas liquidaciones están por confirmar.

**Verification:**
- [x] Typecheck, lint y build
- [ ] Manual: recorrido de las cuatro pantallas de amigos

**Files likely touched:**
- `src/app/friends/page.tsx`

**Estimated scope:** S

---

## Task 8: Funciones puras del resumen con tests

**Description:** Sacar la lógica de resumen del adaptador de Supabase a
`src/features/splits/domain/sharedExpenses.ts`, con `buildSharedExpenseSummaries` y
`buildPendingPayments`, y cubrirlas con Vitest.

**Acceptance criteria:**
- [x] `buildSharedExpenseSummaries` no lista un gasto activo del que al usuario lo sacaron al
      editar el reparto.
- [x] Las contrapartes de un gasto activo excluyen las partes anuladas.
- [x] Un gasto anulado se lista con todas sus contrapartes.
- [x] `buildPendingPayments` calcula el rol según si el usuario es acreedor o deudor.
- [x] Tests cubriendo pagador, participante, pagador que no consumió, participante retirado,
      gasto anulado, parte en revisión y contraparte sin perfil.

**Verification:**
- [x] Tests pass: `bun run test` (48 tests, 10 nuevos)

**Files likely touched:**
- `src/features/splits/domain/sharedExpenses.ts`
- `src/features/splits/domain/sharedExpenses.test.ts`
- `src/features/splits/infrastructure/supabase/SupabaseSplit.repository.ts`

**Estimated scope:** M

---

## Checkpoint A: Completo

- [x] lint + test + build en verde
- [ ] `/friends`, `/friends/[userId]`, `/friends/payments` y `/friends/expenses` revisadas
- [x] README actualizado con las rutas nuevas
- [ ] PR abierto
