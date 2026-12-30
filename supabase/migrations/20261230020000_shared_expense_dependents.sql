-- Niños a cargo de un adulto en un gasto compartido.
--
-- Un niño consume (tiene su parte y sus productos), pero no paga: su parte se
-- suma a la de un adulto del gasto (quien pagó, un amigo o un invitado). Las
-- partes, deudas y links de siempre ya traen el monto sumado; esta tabla solo
-- guarda quién es el niño, cuánto le tocó y a cargo de quién está, para
-- mostrarlo en "Quién consumió qué".

create table public.shared_expense_dependents (
  id uuid primary key default gen_random_uuid(),
  shared_expense_id uuid not null references public.shared_expenses (id) on delete cascade,
  payer_id uuid not null references public.profiles (id) on delete cascade,
  position smallint not null,
  display_name text not null,
  amount numeric(12, 2) not null,
  -- Quien paga por el niño: quien pagó el gasto o un amigo (responsible_user_id),
  -- o un invitado sin cuenta (responsible_guest_id).
  responsible_user_id uuid references public.profiles (id) on delete cascade,
  responsible_guest_id uuid references public.shared_expense_guests (id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint shared_expense_dependents_name_length check (char_length(display_name) between 1 and 40),
  constraint shared_expense_dependents_name_plain check (display_name !~ '[[:cntrl:]]'),
  constraint shared_expense_dependents_amount_positive check (amount > 0),
  constraint shared_expense_dependents_one_responsible check (
    (responsible_user_id is null) <> (responsible_guest_id is null)
  ),
  constraint shared_expense_dependents_position_unique unique (shared_expense_id, position)
);

create index shared_expense_dependents_expense_idx
  on public.shared_expense_dependents (shared_expense_id);

create index shared_expense_dependents_user_idx
  on public.shared_expense_dependents (responsible_user_id)
  where responsible_user_id is not null;

create index shared_expense_dependents_guest_idx
  on public.shared_expense_dependents (responsible_guest_id)
  where responsible_guest_id is not null;

create table public.shared_expense_dependent_item_claims (
  item_id uuid not null references public.shared_expense_items (id) on delete cascade,
  dependent_id uuid not null references public.shared_expense_dependents (id) on delete cascade,
  weight integer not null default 1,
  primary key (item_id, dependent_id),
  constraint shared_expense_dependent_item_claims_weight_positive check (weight > 0)
);

create index shared_expense_dependent_item_claims_dependent_idx
  on public.shared_expense_dependent_item_claims (dependent_id);

alter table public.shared_expense_dependents enable row level security;
alter table public.shared_expense_dependent_item_claims enable row level security;

-- Quien pagó ve a todos los niños del gasto; un adulto ve a los que están a
-- su cargo (también si era invitado y después se unió a Kibo). Es security
-- definer porque los invitados no se pueden leer directamente.
create or replace function private.can_read_dependent(
  p_payer_id uuid,
  p_responsible_user_id uuid,
  p_responsible_guest_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    p_payer_id = (select auth.uid())
    or p_responsible_user_id = (select auth.uid())
    or (
      p_responsible_guest_id is not null
      and exists (
        select 1
        from public.shared_expense_guests as guest
        where guest.id = p_responsible_guest_id
          and guest.claimed_by = (select auth.uid())
      )
    );
$$;

revoke all on function private.can_read_dependent(uuid, uuid, uuid) from public, anon;
grant execute on function private.can_read_dependent(uuid, uuid, uuid) to authenticated;

create policy "Payer and responsible can read dependents"
  on public.shared_expense_dependents for select
  to authenticated
  using (private.can_read_dependent(payer_id, responsible_user_id, responsible_guest_id));

create policy "Payer and responsible can read dependent item claims"
  on public.shared_expense_dependent_item_claims for select
  to authenticated
  using (
    exists (
      select 1
      from public.shared_expense_dependents as dependent
      where dependent.id = dependent_id
    )
  );

revoke insert, update, delete, truncate on public.shared_expense_dependents from anon, authenticated;
revoke insert, update, delete, truncate on public.shared_expense_dependent_item_claims from anon, authenticated;
revoke select on public.shared_expense_dependents from anon;
revoke select on public.shared_expense_dependent_item_claims from anon;
grant select on public.shared_expense_dependents to authenticated;
grant select on public.shared_expense_dependent_item_claims to authenticated;

-- Con niños a cargo el reparto queda fijo, como con invitados: cambiarlo
-- dejaría la parte del niño desfasada de la del adulto.
create or replace function private.block_shares_on_dependent_expense()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Un invitado que se une a Kibo pasa su parte a una share: eso sí se permite.
  if coalesce(current_setting('kibo.guest_claim', true), '') = 'on' then
    return new;
  end if;

  if exists (
    select 1
    from public.shared_expense_dependents as dependent
    where dependent.shared_expense_id = new.shared_expense_id
  ) then
    raise exception 'Este gasto tiene niños a cargo: por ahora puedes cambiar la fecha, el comercio, la nota y la categoría, no el reparto.'
      using errcode = 'P0001';
  end if;

  return new;
end;
$$;

create trigger shared_expense_shares_dependent_guard
  before insert on public.shared_expense_shares
  for each row execute function private.block_shares_on_dependent_expense();

-- Guarda los niños de un gasto recién creado.
-- p_dependents: [{name, amount, responsible, claims}]
--   responsible: {"kind": "payer"} | {"kind": "user", "user_id": uuid}
--                | {"kind": "guest", "guest_index": n} (n: posición en p_guests, desde 0)
--   claims: [{item_index, weight}] (item_index: posición en p_items, desde 0)
-- La parte de cada niño ya viene sumada a la de su adulto; aquí se comprueba
-- que el adulto esté en el gasto y que su parte alcance para sus niños.
create or replace function private.attach_shared_expense_dependents(
  p_expense_id uuid,
  p_uid uuid,
  p_dependents jsonb
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_dependent jsonb;
  v_claim jsonb;
  v_name text;
  v_amount numeric;
  v_names text[] := '{}';
  v_position integer := 0;
  v_kind text;
  v_user uuid;
  v_guest uuid;
  v_guest_ids uuid[];
  v_item_ids uuid[];
  v_people uuid[];
  v_index integer;
  v_weight integer;
  v_dependent_id uuid;
  v_over record;
begin
  if p_dependents is null or jsonb_typeof(p_dependents) <> 'array' or jsonb_array_length(p_dependents) < 1 then
    raise exception 'Agrega al menos un niño.' using errcode = 'P0001';
  end if;

  if jsonb_array_length(p_dependents) > 29 then
    raise exception 'Puedes dividir con hasta 30 personas.' using errcode = 'P0001';
  end if;

  perform 1
  from public.shared_expenses as expense
  where expense.id = p_expense_id
    and expense.payer_id = p_uid;

  if not found then
    raise exception 'No encontramos ese gasto compartido.' using errcode = 'P0001';
  end if;

  select coalesce(array_agg(guest.id order by guest.position), '{}')
  into v_guest_ids
  from public.shared_expense_guests as guest
  where guest.shared_expense_id = p_expense_id;

  select coalesce(array_agg(item.id order by item.position), '{}')
  into v_item_ids
  from public.shared_expense_items as item
  where item.shared_expense_id = p_expense_id;

  select coalesce(array_agg(share.user_id), '{}')
  into v_people
  from public.shared_expense_shares as share
  where share.shared_expense_id = p_expense_id
    and share.status <> 'voided';

  if jsonb_array_length(p_dependents) + coalesce(array_length(v_people, 1), 0)
     + coalesce(array_length(v_guest_ids, 1), 0) > 31 then
    raise exception 'Puedes dividir con hasta 30 personas.' using errcode = 'P0001';
  end if;

  for v_dependent in select value from jsonb_array_elements(p_dependents)
  loop
    v_name := regexp_replace(btrim(coalesce(v_dependent->>'name', '')), '\s+', ' ', 'g');
    v_amount := round(coalesce((v_dependent->>'amount')::numeric, -1), 2);

    if char_length(v_name) < 1 or char_length(v_name) > 40 or v_name ~ '[[:cntrl:]]' then
      raise exception 'Cada niño necesita un nombre de hasta 40 caracteres.' using errcode = 'P0001';
    end if;

    if lower(v_name) = any(v_names) then
      raise exception 'Hay dos niños con el nombre %. Agrega algo para distinguirlos.', v_name
        using errcode = 'P0001';
    end if;

    if v_amount <= 0 then
      raise exception 'La parte de % tiene que ser mayor que 0.', v_name using errcode = 'P0001';
    end if;

    v_kind := v_dependent->'responsible'->>'kind';
    v_user := null;
    v_guest := null;

    if v_kind = 'payer' then
      v_user := p_uid;
    elsif v_kind = 'user' then
      if coalesce(v_dependent->'responsible'->>'user_id', '') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
        raise exception 'Elige quién paga por %.', v_name using errcode = 'P0001';
      end if;
      v_user := (v_dependent->'responsible'->>'user_id')::uuid;
      if not v_user = any(v_people) then
        raise exception 'Quien paga por % tiene que estar en el gasto.', v_name using errcode = 'P0001';
      end if;
    elsif v_kind = 'guest' then
      v_index := (v_dependent->'responsible'->>'guest_index')::integer;
      if v_index is null or v_index < 0 or v_index >= coalesce(array_length(v_guest_ids, 1), 0) then
        raise exception 'Quien paga por % tiene que estar en el gasto.', v_name using errcode = 'P0001';
      end if;
      v_guest := v_guest_ids[v_index + 1];
    else
      raise exception 'Elige quién paga por %.', v_name using errcode = 'P0001';
    end if;

    insert into public.shared_expense_dependents (
      shared_expense_id, payer_id, position, display_name, amount,
      responsible_user_id, responsible_guest_id
    ) values (
      p_expense_id, p_uid, v_position, v_name, v_amount, v_user, v_guest
    )
    returning id into v_dependent_id;

    v_names := v_names || lower(v_name);
    v_position := v_position + 1;

    if v_dependent ? 'claims' then
      if jsonb_typeof(v_dependent->'claims') <> 'array' then
        raise exception 'Los productos de % no son válidos.', v_name using errcode = 'P0001';
      end if;

      for v_claim in select value from jsonb_array_elements(v_dependent->'claims')
      loop
        v_index := (v_claim->>'item_index')::integer;
        v_weight := coalesce((v_claim->>'weight')::integer, 1);
        if v_index is null or v_index < 0 or v_index >= coalesce(array_length(v_item_ids, 1), 0) then
          raise exception 'Un producto de % no está en el ticket.', v_name using errcode = 'P0001';
        end if;
        if v_weight <= 0 then
          raise exception 'Las unidades de cada persona tienen que ser mayores que 0.' using errcode = 'P0001';
        end if;
        insert into public.shared_expense_dependent_item_claims (item_id, dependent_id, weight)
        values (v_item_ids[v_index + 1], v_dependent_id, v_weight);
      end loop;
    end if;
  end loop;

  -- La parte guardada de cada adulto incluye la de sus niños.
  for v_over in
    select dependent.responsible_user_id as user_id,
           dependent.responsible_guest_id as guest_id,
           sum(private.money_cents(dependent.amount)) as cents
    from public.shared_expense_dependents as dependent
    where dependent.shared_expense_id = p_expense_id
    group by dependent.responsible_user_id, dependent.responsible_guest_id
  loop
    if v_over.user_id is not null then
      perform 1
      from public.shared_expense_shares as share
      where share.shared_expense_id = p_expense_id
        and share.user_id = v_over.user_id
        and share.status <> 'voided'
        and private.money_cents(share.amount) >= v_over.cents;
    else
      perform 1
      from public.shared_expense_guests as guest
      where guest.id = v_over.guest_id
        and private.money_cents(guest.amount) >= v_over.cents;
    end if;

    if not found then
      raise exception 'La parte de un adulto tiene que incluir la de sus niños.' using errcode = 'P0001';
    end if;
  end loop;

  return v_position;
end;
$$;

-- Crea un gasto compartido con niños a cargo, en una sola transacción.
-- p_kind: 'plain' (create_shared_expense), 'guests' (create_shared_expense_with_guests),
-- 'itemized' (create_itemized_shared_expense) o 'itemized_guests'
-- (create_itemized_shared_expense_with_guests).
-- p_args: los argumentos de esa función por nombre (p_total, p_currency, ...).
-- p_dependents: como en private.attach_shared_expense_dependents.
create or replace function public.create_shared_expense_with_dependents(
  p_kind text,
  p_args jsonb,
  p_dependents jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_result jsonb;
  v_count integer;
begin
  if v_uid is null then
    raise exception 'Debes iniciar sesión.' using errcode = 'P0001';
  end if;

  if p_args is null or jsonb_typeof(p_args) <> 'object' then
    raise exception 'El reparto no es válido.' using errcode = 'P0001';
  end if;

  if p_kind = 'plain' then
    v_result := public.create_shared_expense(
      (p_args->>'p_total')::numeric,
      p_args->>'p_currency',
      (p_args->>'p_date')::date,
      p_args->>'p_merchant',
      p_args->>'p_description',
      (p_args->>'p_payer_consumes')::boolean,
      (p_args->>'p_payer_amount')::numeric,
      nullif(p_args->>'p_category_id', '')::uuid,
      nullif(p_args->>'p_payment_method_id', '')::uuid,
      coalesce(p_args->'p_participants', '[]'::jsonb)
    );
  elsif p_kind = 'guests' then
    v_result := public.create_shared_expense_with_guests(
      (p_args->>'p_total')::numeric,
      p_args->>'p_currency',
      (p_args->>'p_date')::date,
      p_args->>'p_merchant',
      p_args->>'p_description',
      (p_args->>'p_payer_consumes')::boolean,
      (p_args->>'p_payer_amount')::numeric,
      nullif(p_args->>'p_category_id', '')::uuid,
      nullif(p_args->>'p_payment_method_id', '')::uuid,
      coalesce(p_args->'p_participants', '[]'::jsonb),
      p_args->'p_guests'
    );
  elsif p_kind = 'itemized' then
    v_result := public.create_itemized_shared_expense(
      (p_args->>'p_total')::numeric,
      p_args->>'p_currency',
      (p_args->>'p_date')::date,
      p_args->>'p_merchant',
      p_args->>'p_description',
      (p_args->>'p_payer_consumes')::boolean,
      (p_args->>'p_payer_amount')::numeric,
      nullif(p_args->>'p_category_id', '')::uuid,
      nullif(p_args->>'p_payment_method_id', '')::uuid,
      coalesce(p_args->'p_participants', '[]'::jsonb),
      p_args->'p_items',
      p_args->'p_adjustments'
    );
  elsif p_kind = 'itemized_guests' then
    v_result := public.create_itemized_shared_expense_with_guests(
      (p_args->>'p_total')::numeric,
      p_args->>'p_currency',
      (p_args->>'p_date')::date,
      p_args->>'p_merchant',
      p_args->>'p_description',
      (p_args->>'p_payer_consumes')::boolean,
      (p_args->>'p_payer_amount')::numeric,
      nullif(p_args->>'p_category_id', '')::uuid,
      nullif(p_args->>'p_payment_method_id', '')::uuid,
      coalesce(p_args->'p_participants', '[]'::jsonb),
      p_args->'p_guests',
      p_args->'p_items',
      p_args->'p_adjustments'
    );
  else
    raise exception 'El reparto no es válido.' using errcode = 'P0001';
  end if;

  v_count := private.attach_shared_expense_dependents(
    (v_result->>'expense_id')::uuid,
    v_uid,
    p_dependents
  );

  return v_result || jsonb_build_object('dependent_count', v_count);
end;
$$;

revoke all on function private.attach_shared_expense_dependents(uuid, uuid, jsonb) from public, anon, authenticated;
revoke all on function private.block_shares_on_dependent_expense() from public, anon, authenticated;
revoke all on function public.create_shared_expense_with_dependents(text, jsonb, jsonb) from public, anon;
grant execute on function public.create_shared_expense_with_dependents(text, jsonb, jsonb) to authenticated;

-- El link del invitado dice si su parte incluye la de niños a su cargo.
create or replace function public.get_guest_view(p_token text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_guest public.shared_expense_guests;
  v_expense public.shared_expenses;
  v_payer_name text;
  v_status text;
  v_dependents jsonb;
begin
  if p_token is null or p_token !~ '^[A-Za-z0-9_-]{43}$' then
    return null;
  end if;

  select * into v_guest
  from public.shared_expense_guests
  where token = p_token;

  if v_guest.id is null then
    return null;
  end if;

  select * into v_expense
  from public.shared_expenses
  where id = v_guest.shared_expense_id;

  select coalesce(nullif(btrim(profile.display_name), ''), profile.username)
  into v_payer_name
  from public.profiles as profile
  where profile.id = v_guest.payer_id;

  v_status := case
    when v_guest.status in ('pending', 'reported_paid') and v_guest.token_expires_at < now()
      then 'expired'
    else v_guest.status::text
  end;

  select coalesce(
    jsonb_agg(
      jsonb_build_object('name', dependent.display_name, 'amount', dependent.amount)
      order by dependent.position
    ),
    '[]'::jsonb
  )
  into v_dependents
  from public.shared_expense_dependents as dependent
  where dependent.responsible_guest_id = v_guest.id;

  return jsonb_build_object(
    'guest_name', v_guest.display_name,
    'amount', v_guest.amount,
    'currency', v_guest.currency,
    'status', v_status,
    'payer_name', coalesce(v_payer_name, 'Alguien'),
    'merchant', v_expense.merchant,
    'date', v_expense.date,
    'show_payment_qr', v_guest.show_payment_qr
      and v_status in ('pending', 'reported_paid')
      and exists (select 1 from public.payment_qrs where user_id = v_guest.payer_id),
    'expires_at', v_guest.token_expires_at,
    'dependents', v_dependents
  );
end;
$$;
