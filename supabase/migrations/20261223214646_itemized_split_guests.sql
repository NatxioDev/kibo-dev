-- Reparto por productos con invitados sin cuenta (KIBO-182).
--
-- Los productos de un invitado se guardan en shared_expense_guest_item_claims,
-- aparte de shared_expense_item_claims (que pide un perfil). El gasto, las
-- partes de los amigos y los invitados salen de create_shared_expense_with_guests.

create table public.shared_expense_guest_item_claims (
  item_id uuid not null references public.shared_expense_items (id) on delete cascade,
  guest_id uuid not null references public.shared_expense_guests (id) on delete cascade,
  weight integer not null default 1,
  primary key (item_id, guest_id),
  constraint shared_expense_guest_item_claims_weight_positive check (weight > 0)
);

create index shared_expense_guest_item_claims_guest_idx
  on public.shared_expense_guest_item_claims (guest_id);

alter table public.shared_expense_guest_item_claims enable row level security;

create policy "Participants can read guest item claims"
  on public.shared_expense_guest_item_claims for select
  to authenticated
  using (
    exists (
      select 1
      from public.shared_expense_items as item
      where item.id = item_id
        and private.can_read_shared_expense(item.shared_expense_id)
    )
  );

revoke insert, update, delete, truncate on public.shared_expense_guest_item_claims from anon, authenticated;

-- Como create_itemized_shared_expense, con invitados.
-- p_guests: [{key, name, amount}], key es el id del invitado en la app ("guest:...").
-- En p_items, cada claim lleva user_id (amigo o quien pagó) o guest_key.
-- En p_adjustments, applies_to puede mezclar user_id y guest_key.
create or replace function public.create_itemized_shared_expense_with_guests(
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
  p_guests jsonb,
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
  v_guest_keys text[] := '{}';
  v_guest_ids uuid[] := '{}';
  v_guest jsonb;
  v_index integer;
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
  v_claim_guest uuid;
  v_weight integer;
  v_applies uuid[];
  v_target text;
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

  if p_guests is null or jsonb_typeof(p_guests) <> 'array' then
    raise exception 'Agrega al menos un invitado.' using errcode = 'P0001';
  end if;

  for v_guest in select value from jsonb_array_elements(p_guests)
  loop
    if coalesce(v_guest->>'key', '') !~ '^guest:[A-Za-z0-9-]{1,40}$'
       or (v_guest->>'key') = any(v_guest_keys) then
      raise exception 'Hay un invitado que no es válido.' using errcode = 'P0001';
    end if;
    v_guest_keys := v_guest_keys || (v_guest->>'key');
  end loop;

  v_result := public.create_shared_expense_with_guests(
    p_total, p_currency, p_date, p_merchant, p_description, p_payer_consumes,
    p_payer_amount, p_category_id, p_payment_method_id, p_participants,
    (select jsonb_agg(jsonb_build_object('name', value->>'name', 'amount', value->'amount'))
     from jsonb_array_elements(p_guests))
  );
  v_expense_id := (v_result->>'expense_id')::uuid;

  -- Los invitados se guardan en el orden de p_guests (position 0, 1, ...).
  select array_agg(guest.id order by guest.position)
  into v_guest_ids
  from public.shared_expense_guests as guest
  where guest.shared_expense_id = v_expense_id;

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
      v_expense_id, v_position, v_name, round(v_quantity, 3), v_unit_price, v_line_total,
      case when v_item->>'source' = 'photo' then 'photo' else 'manual' end::public.shared_expense_item_source
    )
    returning id into v_item_id;

    v_position := v_position + 1;
    v_items_cents := v_items_cents + private.money_cents(v_line_total);

    if v_item ? 'claims' and jsonb_typeof(v_item->'claims') = 'array' then
      for v_claim in select value from jsonb_array_elements(v_item->'claims')
      loop
        v_weight := coalesce((v_claim->>'weight')::integer, 1);
        if v_weight <= 0 then
          raise exception 'Las unidades de cada persona tienen que ser mayores que 0.' using errcode = 'P0001';
        end if;

        if v_claim ? 'guest_key' then
          v_index := array_position(v_guest_keys, v_claim->>'guest_key');
          if v_index is null then
            raise exception 'Un producto está asignado a alguien que no está en el gasto.' using errcode = 'P0001';
          end if;
          v_claim_guest := v_guest_ids[v_index];
          insert into public.shared_expense_guest_item_claims (item_id, guest_id, weight)
          values (v_item_id, v_claim_guest, v_weight);
        else
          if coalesce(v_claim->>'user_id', '') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
            raise exception 'Un producto está asignado a alguien que no es válido.' using errcode = 'P0001';
          end if;
          v_claim_user := (v_claim->>'user_id')::uuid;
          if not v_claim_user = any(v_people) then
            raise exception 'Un producto está asignado a alguien que no está en el gasto.' using errcode = 'P0001';
          end if;
          insert into public.shared_expense_item_claims (item_id, user_id, weight)
          values (v_item_id, v_claim_user, v_weight);
        end if;
      end loop;
    end if;
  end loop;

  v_position := 0;
  for v_adj in select value from jsonb_array_elements(coalesce(p_adjustments, '[]'::jsonb))
  loop
    v_applies := null;
    if v_adj ? 'applies_to' and jsonb_typeof(v_adj->'applies_to') = 'array'
       and jsonb_array_length(v_adj->'applies_to') > 0 then
      v_applies := '{}';
      for v_target in select value from jsonb_array_elements_text(v_adj->'applies_to')
      loop
        if v_target like 'guest:%' then
          v_index := array_position(v_guest_keys, v_target);
          if v_index is null then
            raise exception 'Un ajuste aplica a alguien que no está en el gasto.' using errcode = 'P0001';
          end if;
          v_applies := v_applies || v_guest_ids[v_index];
        elsif v_target ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
              and v_target::uuid = any(v_people) then
          v_applies := v_applies || v_target::uuid;
        else
          raise exception 'Un ajuste aplica a alguien que no está en el gasto.' using errcode = 'P0001';
        end if;
      end loop;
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

revoke all on function public.create_itemized_shared_expense_with_guests(numeric, text, date, text, text, boolean, numeric, uuid, uuid, jsonb, jsonb, jsonb, jsonb) from public, anon;
grant execute on function public.create_itemized_shared_expense_with_guests(numeric, text, date, text, text, boolean, numeric, uuid, uuid, jsonb, jsonb, jsonb, jsonb) to authenticated;
