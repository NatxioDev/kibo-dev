# Implementation Plan: Bandeja de pagos compartidos y listado de gastos

Spec: [`docs/specs/friends-payments-inbox.md`](../docs/specs/friends-payments-inbox.md) · Tareas: [`tasks/todo.md`](./todo.md)

## Overview

Agregar dos pantallas que cierran el circuito del feature de gastos compartidos: una bandeja de
pagos pendientes (con aviso en el badge que ya existe) y un listado de los gastos compartidos.
Ambas se apoyan en consultas `SELECT` que las políticas RLS actuales ya permiten: no hay
migraciones ni RPCs nuevas.

## Architecture Decisions

- **Sin tocar la base de datos.** `settlements` tiene `auth.uid() in (debtor_id, creditor_id)` y
  `shared_expenses` usa `private.can_read_shared_expense(id)`. Un `select` sobre esas tablas ya
  devuelve exactamente lo que el usuario puede ver.
- **Consultas dedicadas, no `loadGraph()`.** `loadGraph()` carga el grafo completo (entradas,
  shares, settlements y perfiles) y se usa para calcular balances. La bandeja y el listado solo
  necesitan una fila por pago y una por gasto: van con su propia query, más barata.
- **El badge cuenta solo lo accionable.** `countPendingPayments()` cuenta los `pending` donde
  `creditor_id = me`. Un pago que el usuario pidió y el otro debe confirmar no suma al badge
  porque no requiere acción.
- **El badge es un enlace independiente del ícono de amigos.** El ícono sigue yendo a
  `/friends` (donde están solicitudes, sin clasificar y disputas); el badge apunta a
  `/friends/payments` cuando hay pagos por confirmar.
- **La tarjeta de pago pendiente se extrae de `SettlementPanel`** a un componente compartido para
  que la bandeja no duplique la lógica de confirmar/rechazar.
- **El listado de gastos se arma desde `shared_expenses` con los shares embebidos**, agrupados por
  gasto en el repositorio.
- **La lógica de resumen va en funciones puras** (`domain/sharedExpenses.ts`), no en el adaptador
  de Supabase: `buildSharedExpenseSummaries` y `buildPendingPayments`, con tests. El adaptador
  solo trae filas y las delega.
- **`revalidatePath("/friends", "layout")` ya cubre las rutas nuevas.** Next 16 deriva un tag
  implícito por cada segmento de la ruta del archivo (`_N_T_/friends/layout`), exista o no un
  `layout.tsx` en ese segmento, así que la invalidación alcanza a `/friends/payments` y a
  `/friends/expenses`. Las llamadas explícitas a esas dos rutas quedan igual, por si la
  invalidación por layout cambiara.

## Task List

### Fase 1: Dominio y datos
- [ ] Task 1: Tipos de dominio (`PendingPayment`, `SharedExpenseSummary`) y métodos del repositorio
- [ ] Task 2: `SupabaseSplit.repository` — `listPendingPayments`, `listSharedExpenses`, `countPendingPayments`

### Fase 2: Aviso
- [ ] Task 3: `FriendAlertCounts.paymentsToConfirm` + acción + hook + `FriendsLink` + `AppTopBar`

### Fase 3: Pantallas
- [ ] Task 4: Extraer `PendingSettlementCard` de `SettlementPanel`
- [ ] Task 5: `PaymentsInbox` + `/friends/payments`
- [ ] Task 6: `SharedExpenseList` + `/friends/expenses`
- [ ] Task 7: Puntos de entrada desde `/friends`

### Checkpoint A: Completo
- [ ] lint + test + build en verde; recorrido manual de las cuatro pantallas

## Dependency Graph

```
1 Tipos ──┬── 2 Repositorio ──┬── 3 Badge
           │                   └── 5 Bandeja ──┐
           └── 4 Card ──────────────┘          ├── 7 Entradas ── Checkpoint A
                              6 Listado ─────────┘
```

`3` (badge) y `4` (card extraído) son independientes entre sí. `5` necesita `2` y `4`. `6`
necesita `2`. `7` necesita `5` y `6`.

## Risks and Mitigations

| Risk | Impact | Mitigation |
|------|--------|------------|
| El `select` embebido de shares no respeta RLS como se espera | Alto | La política de shares es `can_read_shared_expense(shared_expense_id)`, que es la misma función que protege el gasto padre; verificar en un entorno con datos reales |
| El badge cuenta pagos que no son accionables | Medio | `countPendingPayments()` filtra por `creditor_id = me` |
| `revalidatePath("/friends", "layout")` no cubre las rutas nuevas | Bajo | Next deriva un tag implícito por segmento de ruta, así que sí las cubre; igual se agregan las rutas explícitas |
| Duplicar la lógica de confirmar/rechazar | Medio | Se extrae `PendingSettlementCard` y los dos lugares la usan |
| Romper el `SettlementPanel` al extraer la tarjeta | Medio | La extracción es un movimiento de código sin cambio de comportamiento; se revisa el flujo de `/friends/[userId]` |

## Open Questions

Ninguna bloqueante. La migración de `shared_expenses` y el `shared_expense_shares` embebido se
verifican contra un entorno con datos reales antes de mergear.
