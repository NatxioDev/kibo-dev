-- Reparto por productos (KIBO-114/115/117/118) y límite semanal de fotos.
--
-- 1. Detalle de un gasto compartido por productos: líneas del ticket, quién se
--    queda con cada una y ajustes (propina, cubierto, descuento...). Es solo el
--    detalle de cómo se llegó a cada parte: las partes y las deudas siguen
--    saliendo de create_shared_expense, igual que hoy.
-- 2. Cuota semanal de lecturas de foto por usuario. Todos arrancan en 0; un
--    admin la sube a mano en capture_quotas. La semana empieza el lunes 00:00,
--    hora de Bolivia. Una lectura que falla se libera y no cuenta.

-- ---------------------------------------------------------------------------
-- 1. Detalle por productos
-- ---------------------------------------------------------------------------

create type public.shared_expense_item_source as enum ('manual', 'photo');
create type public.shared_expense_adjustment_kind as enum (
  'tip', 'service', 'cover', 'discount', 'tax', 'other'
);
create type public.shared_expense_adjustment_split as enum (
  'proportional', 'equal', 'per_person'
);

create table public.shared_expense_items (
  id uuid primary key default gen_random_uuid(),
  shared_expense_id uuid not null references public.shared_expenses (id) on delete cascade,
  position smallint not null,
  name text not null,
  quantity numeric(10, 3) not null default 1,
  unit_price numeric(12, 2) not null,
  line_total numeric(12, 2) not null,
  source public.shared_expense_item_source not null default 'manual',
  created_at timestamptz not null default now(),
  constraint shared_expense_items_name_length check (char_length(btrim(name)) between 1 and 80),
  constraint shared_expense_items_quantity_positive check (quantity > 0),
  constraint shared_expense_items_unit_price_non_negative check (unit_price >= 0),
  constraint shared_expense_items_line_total_positive check (line_total > 0),
  constraint shared_expense_items_position_unique unique (shared_expense_id, position)
);

create table public.shared_expense_item_claims (
  item_id uuid not null references public.shared_expense_items (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  weight integer not null default 1,
  primary key (item_id, user_id),
  constraint shared_expense_item_claims_weight_positive check (weight > 0)
);

create table public.shared_expense_adjustments (
  id uuid primary key default gen_random_uuid(),
  shared_expense_id uuid not null references public.shared_expenses (id) on delete cascade,
  position smallint not null,
  kind public.shared_expense_adjustment_kind not null,
  -- percent: value en centésimas de punto (1000 = 10 %). fixed: value en centavos.
  is_percent boolean not null,
  value integer not null,
  split public.shared_expense_adjustment_split not null,
  applies_to uuid[],
  -- Monto final del ajuste en la moneda del gasto (negativo para descuentos).
  amount numeric(12, 2) not null,
  created_at timestamptz not null default now(),
  constraint shared_expense_adjustments_value_non_negative check (value >= 0),
  constraint shared_expense_adjustments_percent_range check (not is_percent or value <= 10000),
  constraint shared_expense_adjustments_position_unique unique (shared_expense_id, position)
);

create index shared_expense_item_claims_user_idx
  on public.shared_expense_item_claims (user_id);

alter table public.shared_expense_items enable row level security;
alter table public.shared_expense_item_claims enable row level security;
alter table public.shared_expense_adjustments enable row level security;

create policy "Participants can read items"
  on public.shared_expense_items for select
  to authenticated
  using (private.can_read_shared_expense(shared_expense_id));

create policy "Participants can read item claims"
  on public.shared_expense_item_claims for select
  to authenticated
  using (
    exists (
      select 1
      from public.shared_expense_items as item
      where item.id = item_id
        and private.can_read_shared_expense(item.shared_expense_id)
    )
  );

create policy "Participants can read adjustments"
  on public.shared_expense_adjustments for select
  to authenticated
  using (private.can_read_shared_expense(shared_expense_id));

-- Solo se escriben por la función de abajo.
revoke insert, update, delete, truncate on public.shared_expense_items from anon, authenticated;
revoke insert, update, delete, truncate on public.shared_expense_item_claims from anon, authenticated;
revoke insert, update, delete, truncate on public.shared_expense_adjustments from anon, authenticated;

-- Crea el gasto compartido con las partes ya calculadas (motor en la app) y
-- guarda el detalle. Verifica que productos + ajustes sumen el total y que
-- cada asignación sea de alguien que está en el gasto.
create or replace function public.create_itemized_shared_expense(
  p_total numeric,
  p_currency text,
  p_date date,
  p_merchant text,
  p_description text,
  p_payer_consumes boolean,
  p_payer_amount numeric,
  p_category_id uuid,
  p_payment_method_id uuid,
  p_participants jsonb,
  p_items jsonb,
  p_adjustments jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_result jsonb;
  v_expense_id uuid;
  v_people uuid[];
  v_item jsonb;
  v_claim jsonb;
  v_adj jsonb;
  v_item_id uuid;
  v_position integer := 0;
  v_items_cents bigint := 0;
  v_adjust_cents bigint := 0;
  v_quantity numeric;
  v_unit_price numeric;
  v_line_total numeric;
  v_name text;
  v_claim_user uuid;
  v_weight integer;
  v_applies uuid[];
begin
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) < 1 then
    raise exception 'Agrega al menos un producto.' using errcode = 'P0001';
  end if;

  if jsonb_array_length(p_items) > 100 then
    raise exception 'Un ticket admite hasta 100 productos.' using errcode = 'P0001';
  end if;

  if p_adjustments is not null and jsonb_typeof(p_adjustments) <> 'array' then
    raise exception 'Los ajustes no son válidos.' using errcode = 'P0001';
  end if;

  if p_adjustments is not null and jsonb_array_length(p_adjustments) > 10 then
    raise exception 'Puedes agregar hasta 10 ajustes.' using errcode = 'P0001';
  end if;

  -- Crea el gasto, las partes, las deudas y los avisos como siempre.
  v_result := public.create_shared_expense(
    p_total,
    p_currency,
    p_date,
    p_merchant,
    p_description,
    p_payer_consumes,
    p_payer_amount,
    p_category_id,
    p_payment_method_id,
    p_participants
  );
  v_expense_id := (v_result->>'expense_id')::uuid;

  select array_agg(share.user_id)
  into v_people
  from public.shared_expense_shares as share
  where share.shared_expense_id = v_expense_id
    and share.status <> 'voided';
  v_people := coalesce(v_people, '{}') || v_uid;

  for v_item in select value from jsonb_array_elements(p_items)
  loop
    v_name := btrim(coalesce(v_item->>'name', ''));
    v_quantity := coalesce((v_item->>'quantity')::numeric, 1);
    v_unit_price := round(coalesce((v_item->>'unit_price')::numeric, -1), 2);
    v_line_total := round(coalesce((v_item->>'line_total')::numeric, -1), 2);

    if char_length(v_name) < 1 or char_length(v_name) > 80 then
      raise exception 'Cada producto necesita un nombre de hasta 80 caracteres.' using errcode = 'P0001';
    end if;

    if v_quantity <= 0 or v_unit_price < 0 or v_line_total <= 0 then
      raise exception 'Revisa la cantidad y el precio de %.', v_name using errcode = 'P0001';
    end if;

    insert into public.shared_expense_items (
      shared_expense_id, position, name, quantity, unit_price, line_total, source
    ) values (
      v_expense_id,
      v_position,
      v_name,
      round(v_quantity, 3),
      v_unit_price,
      v_line_total,
      case when v_item->>'source' = 'photo' then 'photo' else 'manual' end::public.shared_expense_item_source
    )
    returning id into v_item_id;

    v_position := v_position + 1;
    v_items_cents := v_items_cents + private.money_cents(v_line_total);

    if v_item ? 'claims' and jsonb_typeof(v_item->'claims') = 'array' then
      for v_claim in select value from jsonb_array_elements(v_item->'claims')
      loop
        if coalesce(v_claim->>'user_id', '') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
          raise exception 'Un producto está asignado a alguien que no es válido.' using errcode = 'P0001';
        end if;

        v_claim_user := (v_claim->>'user_id')::uuid;
        v_weight := coalesce((v_claim->>'weight')::integer, 1);

        if not v_claim_user = any(v_people) then
          raise exception 'Un producto está asignado a alguien que no está en el gasto.' using errcode = 'P0001';
        end if;

        if v_weight <= 0 then
          raise exception 'Las unidades de cada persona tienen que ser mayores que 0.' using errcode = 'P0001';
        end if;

        insert into public.shared_expense_item_claims (item_id, user_id, weight)
        values (v_item_id, v_claim_user, v_weight);
      end loop;
    end if;
  end loop;

  v_position := 0;
  for v_adj in select value from jsonb_array_elements(coalesce(p_adjustments, '[]'::jsonb))
  loop
    v_applies := null;
    if v_adj ? 'applies_to' and jsonb_typeof(v_adj->'applies_to') = 'array'
       and jsonb_array_length(v_adj->'applies_to') > 0 then
      select array_agg(value::uuid) into v_applies
      from jsonb_array_elements_text(v_adj->'applies_to');

      if exists (select 1 from unnest(v_applies) as person where not person = any(v_people)) then
        raise exception 'Un ajuste aplica a alguien que no está en el gasto.' using errcode = 'P0001';
      end if;
    end if;

    insert into public.shared_expense_adjustments (
      shared_expense_id, position, kind, is_percent, value, split, applies_to, amount
    ) values (
      v_expense_id,
      v_position,
      (v_adj->>'kind')::public.shared_expense_adjustment_kind,
      coalesce((v_adj->>'is_percent')::boolean, false),
      coalesce((v_adj->>'value')::integer, -1),
      (v_adj->>'split')::public.shared_expense_adjustment_split,
      v_applies,
      round((v_adj->>'amount')::numeric, 2)
    );

    v_position := v_position + 1;
    v_adjust_cents := v_adjust_cents + private.money_cents(round((v_adj->>'amount')::numeric, 2));
  end loop;

  if v_items_cents + v_adjust_cents <> private.money_cents(p_total) then
    raise exception 'Los productos y los ajustes tienen que sumar el total.' using errcode = 'P0001';
  end if;

  return v_result;
end;
$$;

revoke all on function public.create_itemized_shared_expense(numeric, text, date, text, text, boolean, numeric, uuid, uuid, jsonb, jsonb, jsonb) from public;
grant execute on function public.create_itemized_shared_expense(numeric, text, date, text, text, boolean, numeric, uuid, uuid, jsonb, jsonb, jsonb) to authenticated;

-- Si el gasto se edita con montos (replace) o se anula, el detalle por
-- productos ya no describe las partes: se borra junto con las partes viejas.
create or replace function private.drop_items_when_shares_voided()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.shared_expense_items where shared_expense_id = new.shared_expense_id;
  delete from public.shared_expense_adjustments where shared_expense_id = new.shared_expense_id;
  return null;
end;
$$;

create trigger shared_expense_shares_drop_items
  after update of status on public.shared_expense_shares
  for each row
  when (new.status = 'voided' and old.status is distinct from 'voided')
  execute function private.drop_items_when_shares_voided();

-- ---------------------------------------------------------------------------
-- 2. Límite semanal de fotos
-- ---------------------------------------------------------------------------

create table public.capture_quotas (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  weekly_limit integer not null default 0,
  note text,
  updated_at timestamptz not null default now(),
  constraint capture_quotas_weekly_limit_non_negative check (weekly_limit >= 0)
);

create type public.capture_usage_status as enum ('reserved', 'done', 'released');

create table public.capture_usage (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null default 'ticket',
  request_id uuid not null,
  status public.capture_usage_status not null default 'reserved',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint capture_usage_kind check (kind in ('ticket')),
  constraint capture_usage_request_unique unique (user_id, request_id)
);

create index capture_usage_user_created_idx
  on public.capture_usage (user_id, created_at desc);

alter table public.capture_quotas enable row level security;
alter table public.capture_usage enable row level security;

create policy "Users can read their quota"
  on public.capture_quotas for select
  to authenticated
  using (user_id = (select auth.uid()));

create policy "Users can read their usage"
  on public.capture_usage for select
  to authenticated
  using (user_id = (select auth.uid()));

revoke insert, update, delete, truncate on public.capture_quotas from anon, authenticated;
revoke insert, update, delete, truncate on public.capture_usage from anon, authenticated;

-- Lunes 00:00 de la semana actual, hora de Bolivia.
create or replace function private.capture_week_start(p_at timestamptz default now())
returns timestamptz
language sql
stable
set search_path = ''
as $$
  select pg_catalog.date_trunc('week', p_at at time zone 'America/La_Paz') at time zone 'America/La_Paz';
$$;

create or replace function private.capture_quota_state(p_uid uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with quota as (
    select coalesce(
      (select weekly_limit from public.capture_quotas where user_id = p_uid),
      0
    ) as weekly_limit
  ),
  used as (
    select count(*)::integer as used
    from public.capture_usage
    where user_id = p_uid
      and status <> 'released'
      and created_at >= private.capture_week_start()
  )
  select jsonb_build_object(
    'weekly_limit', quota.weekly_limit,
    'used', used.used,
    'remaining', greatest(quota.weekly_limit - used.used, 0),
    'resets_at', private.capture_week_start() + interval '7 days'
  )
  from quota, used;
$$;

create or replace function public.get_capture_quota()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'Debes iniciar sesión.' using errcode = 'P0001';
  end if;

  return private.capture_quota_state(v_uid);
end;
$$;

-- Reserva una lectura antes de llamar al modelo. Con el mismo request_id
-- devuelve la misma reserva (un reintento no cuenta dos veces).
create or replace function public.reserve_capture(p_request_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_state jsonb;
  v_existing public.capture_usage%rowtype;
begin
  if v_uid is null then
    raise exception 'Debes iniciar sesión.' using errcode = 'P0001';
  end if;

  if p_request_id is null then
    raise exception 'Falta el identificador de la lectura.' using errcode = 'P0001';
  end if;

  -- Serializa las reservas de un mismo usuario.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('capture:' || v_uid::text, 0));

  select * into v_existing
  from public.capture_usage
  where user_id = v_uid and request_id = p_request_id;

  if found then
    if v_existing.status = 'released' then
      raise exception 'Esta lectura ya se canceló. Saca la foto de nuevo.' using errcode = 'P0001';
    end if;
    return private.capture_quota_state(v_uid) || jsonb_build_object('usage_id', v_existing.id);
  end if;

  v_state := private.capture_quota_state(v_uid);
  if (v_state->>'remaining')::integer <= 0 then
    raise exception 'capture_quota_exceeded' using errcode = 'P0001',
      detail = v_state::text;
  end if;

  insert into public.capture_usage (user_id, request_id)
  values (v_uid, p_request_id)
  returning * into v_existing;

  return private.capture_quota_state(v_uid) || jsonb_build_object('usage_id', v_existing.id);
end;
$$;

-- Cierra una reserva. Solo el servidor (service_role) la marca hecha o la
-- libera, para que nadie pueda devolverse fotos ya leídas.
create or replace function public.finish_capture(p_usage_id uuid, p_succeeded boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.capture_usage
  set status = case when p_succeeded then 'done' else 'released' end::public.capture_usage_status,
      updated_at = now()
  where id = p_usage_id
    and status = 'reserved';
end;
$$;

revoke all on function public.get_capture_quota() from public;
revoke all on function public.reserve_capture(uuid) from public;
revoke all on function public.finish_capture(uuid, boolean) from public, anon, authenticated;

grant execute on function public.get_capture_quota() to authenticated;
grant execute on function public.reserve_capture(uuid) to authenticated;
grant execute on function public.finish_capture(uuid, boolean) to service_role;

revoke all on all functions in schema private from public, anon, authenticated;
grant execute on function private.can_read_shared_expense(uuid) to authenticated;

notify pgrst, 'reload schema';
