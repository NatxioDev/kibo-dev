-- Link o QR para que cada uno marque lo suyo en un ticket (KIBO-183).
--
-- Antes de guardar un reparto por productos, quien pagó abre una "sesión de
-- marcado" con los productos y las personas. Cada uno abre el link sin
-- cuenta, elige su nombre y marca lo que pidió. Quien pagó ve en vivo qué se
-- marcó, trae esas marcas al editor y guarda el gasto como siempre. El link
-- vence a los 7 días y se cierra al guardar el gasto.
--
-- Nada de esto crea deudas: es solo un borrador compartido.

create type public.split_claim_session_status as enum ('open', 'closed');

create table public.split_claim_sessions (
  id uuid primary key default gen_random_uuid(),
  payer_id uuid not null references public.profiles (id) on delete cascade,
  token text not null,
  status public.split_claim_session_status not null default 'open',
  expires_at timestamptz not null,
  currency text not null,
  merchant text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint split_claim_sessions_token_format check (token ~ '^[A-Za-z0-9_-]{43}$'),
  constraint split_claim_sessions_token_unique unique (token),
  constraint split_claim_sessions_currency check (currency in ('BOB', 'USD')),
  constraint split_claim_sessions_merchant_length check (merchant is null or char_length(merchant) <= 80)
);

create table public.split_claim_session_items (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.split_claim_sessions (id) on delete cascade,
  position smallint not null,
  line_key text not null,
  name text not null,
  quantity numeric(10, 3) not null,
  unit_price numeric(12, 2) not null,
  line_total numeric(12, 2) not null,
  constraint split_claim_session_items_position_unique unique (session_id, position),
  constraint split_claim_session_items_name_length check (char_length(name) between 1 and 80),
  constraint split_claim_session_items_key_length check (char_length(line_key) between 1 and 64),
  constraint split_claim_session_items_quantity_positive check (quantity > 0),
  constraint split_claim_session_items_total_positive check (line_total > 0)
);

create table public.split_claim_session_people (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.split_claim_sessions (id) on delete cascade,
  position smallint not null,
  -- "me" (quien pagó), el id de un amigo o "guest:..." de un invitado.
  person_key text not null,
  display_name text not null,
  marked_at timestamptz,
  constraint split_claim_session_people_position_unique unique (session_id, position),
  constraint split_claim_session_people_key_unique unique (session_id, person_key),
  constraint split_claim_session_people_key_format check (
    person_key = 'me'
    or person_key ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    or person_key ~ '^guest:[A-Za-z0-9-]{1,40}$'
  ),
  constraint split_claim_session_people_name_length check (char_length(display_name) between 1 and 40)
);

create table public.split_claim_marks (
  item_id uuid not null references public.split_claim_session_items (id) on delete cascade,
  person_id uuid not null references public.split_claim_session_people (id) on delete cascade,
  weight integer not null,
  primary key (item_id, person_id),
  constraint split_claim_marks_weight_range check (weight between 1 and 9999)
);

create index split_claim_session_items_session_idx on public.split_claim_session_items (session_id);
create index split_claim_session_people_session_idx on public.split_claim_session_people (session_id);
create index split_claim_marks_person_idx on public.split_claim_marks (person_id);
create index split_claim_sessions_payer_idx on public.split_claim_sessions (payer_id, status);

alter table public.split_claim_sessions enable row level security;
alter table public.split_claim_session_items enable row level security;
alter table public.split_claim_session_people enable row level security;
alter table public.split_claim_marks enable row level security;

-- Sin políticas: todo pasa por las funciones de abajo.
revoke all on public.split_claim_sessions from anon, authenticated;
revoke all on public.split_claim_session_items from anon, authenticated;
revoke all on public.split_claim_session_people from anon, authenticated;
revoke all on public.split_claim_marks from anon, authenticated;

-- Abre una sesión de marcado. p_people: [{key, name}] (sin "me": quien pagó
-- se suma solo). p_items: [{key, name, quantity, unit_price, line_total}].
create or replace function public.open_split_claim_session(
  p_currency text,
  p_merchant text,
  p_people jsonb,
  p_items jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_session_id uuid;
  v_token text := private.new_guest_token();
  v_person jsonb;
  v_item jsonb;
  v_position integer := 1;
  v_name text;
  v_key text;
  v_payer_name text;
  v_merchant text := nullif(btrim(p_merchant), '');
  v_open integer;
begin
  if v_uid is null then
    raise exception 'Debes iniciar sesión.' using errcode = 'P0001';
  end if;

  if p_currency not in ('BOB', 'USD') then
    raise exception 'Selecciona una moneda.' using errcode = 'P0001';
  end if;

  if p_people is null or jsonb_typeof(p_people) <> 'array'
     or jsonb_array_length(p_people) < 1 or jsonb_array_length(p_people) > 29 then
    raise exception 'Elige entre 1 y 29 personas además de ti.' using errcode = 'P0001';
  end if;

  if p_items is null or jsonb_typeof(p_items) <> 'array'
     or jsonb_array_length(p_items) < 1 or jsonb_array_length(p_items) > 100 then
    raise exception 'Agrega entre 1 y 100 productos.' using errcode = 'P0001';
  end if;

  -- Un tope por persona para que nadie llene la base de links.
  select count(*) into v_open
  from public.split_claim_sessions
  where payer_id = v_uid
    and status = 'open'
    and expires_at > now();
  if v_open >= 10 then
    raise exception 'Ya tienes 10 links para marcar abiertos. Guarda o cierra alguno.' using errcode = 'P0001';
  end if;

  insert into public.split_claim_sessions (payer_id, token, expires_at, currency, merchant)
  values (v_uid, v_token, now() + interval '7 days', p_currency, left(v_merchant, 80))
  returning id into v_session_id;

  select coalesce(nullif(btrim(profile.display_name), ''), profile.username, 'Quien pagó')
  into v_payer_name
  from public.profiles as profile
  where profile.id = v_uid;

  insert into public.split_claim_session_people (session_id, position, person_key, display_name)
  values (v_session_id, 0, 'me', left(coalesce(v_payer_name, 'Quien pagó'), 40));

  for v_person in select value from jsonb_array_elements(p_people)
  loop
    v_key := coalesce(v_person->>'key', '');
    v_name := regexp_replace(btrim(coalesce(v_person->>'name', '')), '\s+', ' ', 'g');
    if v_key = 'me' or char_length(v_name) < 1 then
      raise exception 'Hay una persona que no es válida.' using errcode = 'P0001';
    end if;
    -- Un amigo tiene que ser amigo de verdad: su nombre sale del perfil.
    if v_key ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
      if not private.are_friends(v_uid, v_key::uuid) then
        raise exception 'Solo puedes sumar amigos aceptados.' using errcode = 'P0001';
      end if;
      select coalesce(nullif(btrim(profile.display_name), ''), profile.username, v_name)
      into v_name
      from public.profiles as profile
      where profile.id = v_key::uuid;
    end if;

    insert into public.split_claim_session_people (session_id, position, person_key, display_name)
    values (v_session_id, v_position, v_key, left(v_name, 40));
    v_position := v_position + 1;
  end loop;

  v_position := 0;
  for v_item in select value from jsonb_array_elements(p_items)
  loop
    insert into public.split_claim_session_items (
      session_id, position, line_key, name, quantity, unit_price, line_total
    ) values (
      v_session_id,
      v_position,
      coalesce(v_item->>'key', ''),
      btrim(coalesce(v_item->>'name', '')),
      round(coalesce((v_item->>'quantity')::numeric, 1), 3),
      round(coalesce((v_item->>'unit_price')::numeric, 0), 2),
      round(coalesce((v_item->>'line_total')::numeric, 0), 2)
    );
    v_position := v_position + 1;
  end loop;

  return jsonb_build_object('id', v_session_id, 'token', v_token);
end;
$$;

-- Estado de una sesión: productos, personas y marcas.
create or replace function private.split_claim_session_state(p_session_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'merchant', session.merchant,
    'currency', session.currency,
    'status', case
      when session.status = 'open' and session.expires_at < now() then 'expired'
      else session.status::text
    end,
    'expires_at', session.expires_at,
    'items', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', item.id,
        'key', item.line_key,
        'name', item.name,
        'quantity', item.quantity,
        'unit_price', item.unit_price,
        'line_total', item.line_total,
        'marks', coalesce((
          select jsonb_agg(jsonb_build_object('person_id', mark.person_id, 'weight', mark.weight))
          from public.split_claim_marks as mark
          where mark.item_id = item.id
        ), '[]'::jsonb)
      ) order by item.position)
      from public.split_claim_session_items as item
      where item.session_id = session.id
    ), '[]'::jsonb),
    'people', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', person.id,
        'name', person.display_name,
        'is_payer', person.person_key = 'me',
        'marked', person.marked_at is not null
      ) order by person.position)
      from public.split_claim_session_people as person
      where person.session_id = session.id
    ), '[]'::jsonb)
  )
  from public.split_claim_sessions as session
  where session.id = p_session_id;
$$;

-- Lo que ve quien abre el link, sin sesión. No incluye las claves de los
-- amigos (sus ids de usuario) ni el token.
create or replace function public.get_split_claim_session(p_token text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_session public.split_claim_sessions;
begin
  if p_token is null or p_token !~ '^[A-Za-z0-9_-]{43}$' then
    return null;
  end if;

  select * into v_session
  from public.split_claim_sessions
  where token = p_token;

  if v_session.id is null then
    return null;
  end if;

  return private.split_claim_session_state(v_session.id) - 'expires_at';
end;
$$;

-- Una persona guarda lo que marcó. Reemplaza solo sus propias marcas, así dos
-- personas marcando a la vez no se pisan.
create or replace function public.set_split_claim_marks(
  p_token text,
  p_person_id uuid,
  p_marks jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_session public.split_claim_sessions;
  v_person public.split_claim_session_people;
  v_mark jsonb;
  v_item_id uuid;
  v_weight integer;
  v_quantity numeric;
begin
  if p_token is null or p_token !~ '^[A-Za-z0-9_-]{43}$' then
    raise exception 'Este link no es válido.' using errcode = 'P0001';
  end if;

  select * into v_session
  from public.split_claim_sessions
  where token = p_token;

  if v_session.id is null then
    raise exception 'Este link no es válido.' using errcode = 'P0001';
  end if;

  if v_session.status <> 'open' then
    raise exception 'Este link ya se cerró: el gasto ya se guardó.' using errcode = 'P0001';
  end if;

  if v_session.expires_at < now() then
    raise exception 'Este link venció. Pídele uno nuevo a quien pagó.' using errcode = 'P0001';
  end if;

  select * into v_person
  from public.split_claim_session_people
  where id = p_person_id
    and session_id = v_session.id
  for update;

  if v_person.id is null then
    raise exception 'Elige tu nombre de la lista.' using errcode = 'P0001';
  end if;

  if p_marks is null or jsonb_typeof(p_marks) <> 'array' or jsonb_array_length(p_marks) > 100 then
    raise exception 'Lo que marcaste no es válido.' using errcode = 'P0001';
  end if;

  delete from public.split_claim_marks where person_id = v_person.id;

  for v_mark in select value from jsonb_array_elements(p_marks)
  loop
    if coalesce(v_mark->>'item_id', '') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
      raise exception 'Lo que marcaste no es válido.' using errcode = 'P0001';
    end if;
    v_item_id := (v_mark->>'item_id')::uuid;
    v_weight := coalesce((v_mark->>'weight')::integer, 1);

    select quantity into v_quantity
    from public.split_claim_session_items
    where id = v_item_id
      and session_id = v_session.id;

    if v_quantity is null then
      raise exception 'Ese producto no es de este ticket.' using errcode = 'P0001';
    end if;

    if v_weight < 1 or v_weight > greatest(1, ceil(v_quantity))::integer then
      raise exception 'Revisa las unidades que marcaste.' using errcode = 'P0001';
    end if;

    insert into public.split_claim_marks (item_id, person_id, weight)
    values (v_item_id, v_person.id, v_weight)
    on conflict (item_id, person_id) do update set weight = excluded.weight;
  end loop;

  update public.split_claim_session_people
  set marked_at = now()
  where id = v_person.id;

  update public.split_claim_sessions
  set updated_at = now()
  where id = v_session.id;
end;
$$;

-- Para quien pagó: el estado con las claves de cada persona, para traer las
-- marcas al editor. Solo lee sus propias sesiones.
create or replace function public.get_split_claim_session_for_payer(p_session_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_session public.split_claim_sessions;
begin
  select * into v_session
  from public.split_claim_sessions
  where id = p_session_id
    and payer_id = (select auth.uid());

  if v_session.id is null then
    raise exception 'No encontramos ese link.' using errcode = 'P0001';
  end if;

  return private.split_claim_session_state(v_session.id) || jsonb_build_object(
    'token', v_session.token,
    'person_keys', coalesce((
      select jsonb_object_agg(person.id::text, person.person_key)
      from public.split_claim_session_people as person
      where person.session_id = v_session.id
    ), '{}'::jsonb)
  );
end;
$$;

create or replace function public.close_split_claim_session(p_session_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.split_claim_sessions
  set status = 'closed', updated_at = now()
  where id = p_session_id
    and payer_id = (select auth.uid());
$$;

revoke all on function public.open_split_claim_session(text, text, jsonb, jsonb) from public, anon;
revoke all on function private.split_claim_session_state(uuid) from public;
revoke all on function public.get_split_claim_session(text) from public;
revoke all on function public.set_split_claim_marks(text, uuid, jsonb) from public;
revoke all on function public.get_split_claim_session_for_payer(uuid) from public, anon;
revoke all on function public.close_split_claim_session(uuid) from public, anon;

grant execute on function public.open_split_claim_session(text, text, jsonb, jsonb) to authenticated;
grant execute on function public.get_split_claim_session(text) to anon, authenticated;
grant execute on function public.set_split_claim_marks(text, uuid, jsonb) to anon, authenticated;
grant execute on function public.get_split_claim_session_for_payer(uuid) to authenticated;
grant execute on function public.close_split_claim_session(uuid) to authenticated;
