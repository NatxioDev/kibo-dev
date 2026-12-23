-- Invitados sin cuenta en un gasto compartido (KIBO-182).
--
-- Quien pagó puede sumar personas que no están en Kibo escribiendo solo su
-- nombre. Su parte queda "por cobrar" en shared_expense_guests, fuera de
-- shared_expense_shares y debt_entries (que piden un perfil). Cada invitado
-- tiene un link con un token largo y aleatorio: ahí ve su monto, puede avisar
-- que ya pagó y, si crea cuenta, guardar su parte en Kibo. Al guardarla, la
-- parte pasa a ser una share + deuda normal, y queda una solicitud de amistad
-- hacia quien pagó.
--
-- Nada de esto cambia create_shared_expense ni normalize_split: la función
-- nueva los usa por dentro.

create type public.shared_expense_guest_status as enum (
  'pending',        -- por cobrar
  'reported_paid',  -- el invitado avisó que pagó; falta que quien pagó lo confirme
  'paid',           -- quien pagó lo marcó como pagado
  'claimed',        -- el invitado creó cuenta y la parte pasó a su Kibo
  'voided'          -- el gasto se eliminó
);

create table public.shared_expense_guests (
  id uuid primary key default gen_random_uuid(),
  shared_expense_id uuid not null references public.shared_expenses (id) on delete cascade,
  payer_id uuid not null references public.profiles (id) on delete cascade,
  position smallint not null,
  display_name text not null,
  amount numeric(12, 2) not null,
  currency text not null,
  status public.shared_expense_guest_status not null default 'pending',
  -- 32 bytes aleatorios en base64url (43 caracteres). Solo se lee por las
  -- funciones de abajo: ninguna política deja leer esta tabla desde el cliente.
  token text not null,
  token_expires_at timestamptz not null,
  -- Quien pagó elige, por link, si se muestra su QR de cobro.
  show_payment_qr boolean not null default false,
  reported_paid_at timestamptz,
  paid_at timestamptz,
  claimed_by uuid references public.profiles (id) on delete set null,
  claimed_share_id uuid references public.shared_expense_shares (id) on delete set null,
  claimed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint shared_expense_guests_name_length check (char_length(display_name) between 1 and 40),
  constraint shared_expense_guests_name_plain check (display_name !~ '[[:cntrl:]]'),
  constraint shared_expense_guests_amount_positive check (amount > 0),
  constraint shared_expense_guests_currency check (currency in ('BOB', 'USD')),
  constraint shared_expense_guests_token_format check (token ~ '^[A-Za-z0-9_-]{43}$'),
  constraint shared_expense_guests_token_unique unique (token),
  constraint shared_expense_guests_position_unique unique (shared_expense_id, position)
);

create index shared_expense_guests_expense_idx
  on public.shared_expense_guests (shared_expense_id);

create index shared_expense_guests_payer_idx
  on public.shared_expense_guests (payer_id, status);

alter table public.shared_expense_guests enable row level security;

-- Sin políticas: anon y authenticated no leen ni escriben la tabla. Todo pasa
-- por las funciones de abajo, que no devuelven el token salvo a quien pagó.
revoke all on public.shared_expense_guests from anon, authenticated;

create or replace function private.new_guest_token()
returns text
language sql
volatile
set search_path = ''
as $$
  select translate(encode(extensions.gen_random_bytes(32), 'base64'), '+/=', '-_');
$$;

-- Un link vale 30 días desde que se crea o se vuelve a compartir.
create or replace function private.guest_link_ttl()
returns interval
language sql
immutable
set search_path = ''
as $$
  select interval '30 days';
$$;

-- Un gasto con invitados sin cuenta no se puede rehacer con
-- replace_shared_expense: la suma de las partes dejaría afuera a los
-- invitados. Solo entra una share nueva cuando un invitado guarda su parte
-- (claim_guest_share). Los que ya guardaron su parte son una share más.
create or replace function private.block_shares_on_guest_expense()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if coalesce(current_setting('kibo.guest_claim', true), '') = 'on' then
    return new;
  end if;

  if exists (
    select 1
    from public.shared_expense_guests as guest
    where guest.shared_expense_id = new.shared_expense_id
      and guest.status in ('pending', 'reported_paid', 'paid')
  ) then
    raise exception 'Este gasto tiene invitados: por ahora puedes cambiar la fecha, el comercio, la nota y la categoría, no el reparto.'
      using errcode = 'P0001';
  end if;

  return new;
end;
$$;

create trigger shared_expense_shares_guest_guard
  before insert on public.shared_expense_shares
  for each row execute function private.block_shares_on_guest_expense();

-- Al eliminar el gasto, los invitados que no pagaron ni guardaron su parte
-- quedan anulados y su link deja de servir.
create or replace function private.void_guests_with_expense()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.shared_expense_guests
  set status = 'voided',
      updated_at = now()
  where shared_expense_id = new.id
    and status in ('pending', 'reported_paid');
  return null;
end;
$$;

create trigger shared_expenses_void_guests
  after update of status on public.shared_expenses
  for each row
  when (new.status = 'voided' and old.status is distinct from 'voided')
  execute function private.void_guests_with_expense();

-- Valida la lista de invitados y devuelve [{name, amount}] limpia.
create or replace function private.normalize_guests(p_guests jsonb, p_friend_count integer)
returns jsonb
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_item jsonb;
  v_name text;
  v_amount numeric;
  v_names text[] := '{}';
  v_clean jsonb := '[]'::jsonb;
begin
  if p_guests is null or jsonb_typeof(p_guests) <> 'array' or jsonb_array_length(p_guests) < 1 then
    raise exception 'Agrega al menos un invitado.' using errcode = 'P0001';
  end if;

  if jsonb_array_length(p_guests) + coalesce(p_friend_count, 0) > 30 then
    raise exception 'Puedes dividir con hasta 30 personas.' using errcode = 'P0001';
  end if;

  for v_item in select value from jsonb_array_elements(p_guests)
  loop
    v_name := regexp_replace(btrim(coalesce(v_item->>'name', '')), '\s+', ' ', 'g');
    v_amount := round(coalesce((v_item->>'amount')::numeric, -1), 2);

    if char_length(v_name) < 1 or char_length(v_name) > 40 or v_name ~ '[[:cntrl:]]' then
      raise exception 'Cada invitado necesita un nombre de hasta 40 caracteres.' using errcode = 'P0001';
    end if;

    if lower(v_name) = any(v_names) then
      raise exception 'Hay dos invitados con el nombre %. Agrega algo para distinguirlos.', v_name
        using errcode = 'P0001';
    end if;

    if v_amount <= 0 then
      raise exception 'La parte de % tiene que ser mayor que 0.', v_name using errcode = 'P0001';
    end if;

    v_names := v_names || lower(v_name);
    v_clean := v_clean || jsonb_build_array(jsonb_build_object('name', v_name, 'amount', v_amount));
  end loop;

  return v_clean;
end;
$$;

-- Crea un gasto compartido con amigos (opcional) e invitados sin cuenta.
-- p_participants: amigos como en create_shared_expense (puede ser []).
-- p_guests: [{name, amount}]. Payer + amigos + invitados suman p_total.
create or replace function public.create_shared_expense_with_guests(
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
  p_guests jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_friend_count integer;
  v_guests jsonb;
  v_guest jsonb;
  v_guest_cents bigint := 0;
  v_result jsonb;
  v_expense_id uuid;
  v_tx_id uuid;
  v_category_name text;
  v_merchant text := nullif(btrim(p_merchant), '');
  v_description text := nullif(btrim(p_description), '');
  v_position integer := 0;
  v_created jsonb := '[]'::jsonb;
  v_guest_id uuid;
begin
  if v_uid is null then
    raise exception 'Debes iniciar sesión.' using errcode = 'P0001';
  end if;

  if p_participants is null or jsonb_typeof(p_participants) <> 'array' then
    raise exception 'El reparto no es válido.' using errcode = 'P0001';
  end if;

  v_friend_count := jsonb_array_length(p_participants);
  v_guests := private.normalize_guests(p_guests, v_friend_count);

  select coalesce(sum(private.money_cents((item->>'amount')::numeric)), 0)
  into v_guest_cents
  from jsonb_array_elements(v_guests) as item;

  if p_currency not in ('BOB', 'USD') then
    raise exception 'Selecciona una moneda.' using errcode = 'P0001';
  end if;

  if private.money_cents(p_total) <= v_guest_cents and v_friend_count > 0 then
    raise exception 'La suma de las partes tiene que ser el total.' using errcode = 'P0001';
  end if;

  if v_friend_count > 0 then
    -- Amigos: el camino de siempre (valida amistad, crea partes, deudas y
    -- avisos) con el total sin los invitados. Después se guarda el total real.
    v_result := public.create_shared_expense(
      (private.money_cents(p_total) - v_guest_cents)::numeric / 100,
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

    update public.shared_expenses
    set total_amount = round(p_total, 2)
    where id = v_expense_id;
  else
    -- Solo invitados: mismas validaciones que normalize_split, sin amigos.
    if v_merchant is not null and char_length(v_merchant) > 80 then
      raise exception 'El comercio admite como máximo 80 caracteres.' using errcode = 'P0001';
    end if;

    if v_description is not null and char_length(v_description) > 280 then
      raise exception 'La nota admite como máximo 280 caracteres.' using errcode = 'P0001';
    end if;

    if p_date is null then
      raise exception 'La fecha es obligatoria.' using errcode = 'P0001';
    end if;

    if private.money_cents(p_total) <= 0 then
      raise exception 'El monto tiene que ser mayor que 0.' using errcode = 'P0001';
    end if;

    if p_payer_amount is null or p_payer_amount < 0 then
      raise exception 'Tu parte no puede ser negativa.' using errcode = 'P0001';
    end if;

    if p_payer_consumes and private.money_cents(p_payer_amount) <= 0 then
      raise exception 'Si también consumiste, tu parte tiene que ser mayor que 0.' using errcode = 'P0001';
    end if;

    if p_category_id is not null then
      select name into v_category_name
      from public.categories
      where id = p_category_id
        and user_id = v_uid
        and type = 'EXPENSE';

      if v_category_name is null then
        raise exception 'Elige una categoría tuya de gastos.' using errcode = 'P0001';
      end if;
    end if;

    if p_payment_method_id is not null then
      perform 1
      from public.payment_methods
      where id = p_payment_method_id
        and user_id = v_uid;

      if not found then
        raise exception 'El método de pago no es válido.' using errcode = 'P0001';
      end if;
    end if;

    if private.money_cents(round(p_payer_amount, 2)) + v_guest_cents <> private.money_cents(p_total) then
      raise exception 'La suma de las partes tiene que ser el total.' using errcode = 'P0001';
    end if;

    insert into public.shared_expenses (
      payer_id, total_amount, currency, date, merchant, description
    ) values (
      v_uid, round(p_total, 2), p_currency, p_date, v_merchant, v_description
    )
    returning id into v_expense_id;

    v_tx_id := private.insert_split_parts(
      v_expense_id,
      v_uid,
      p_currency,
      p_date,
      v_merchant,
      v_description,
      p_payer_consumes,
      round(p_payer_amount, 2),
      p_category_id,
      p_payment_method_id,
      v_category_name,
      '[]'::jsonb
    );

    v_result := jsonb_build_object(
      'expense_id', v_expense_id,
      'transaction_id', v_tx_id,
      'notification_ids', '[]'::jsonb
    );
  end if;

  for v_guest in select value from jsonb_array_elements(v_guests)
  loop
    insert into public.shared_expense_guests (
      shared_expense_id, payer_id, position, display_name, amount, currency,
      token, token_expires_at
    ) values (
      v_expense_id,
      v_uid,
      v_position,
      v_guest->>'name',
      (v_guest->>'amount')::numeric,
      p_currency,
      private.new_guest_token(),
      now() + private.guest_link_ttl()
    )
    returning id into v_guest_id;

    v_position := v_position + 1;
    v_created := v_created || jsonb_build_array(jsonb_build_object(
      'id', v_guest_id,
      'name', v_guest->>'name',
      'amount', (v_guest->>'amount')::numeric
    ));
  end loop;

  return v_result || jsonb_build_object('guests', v_created);
end;
$$;

-- Invitados de un gasto, para quien pagó. Sin el token.
create or replace function public.list_shared_expense_guests(p_expense_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', guest.id,
        'name', guest.display_name,
        'amount', guest.amount,
        'currency', guest.currency,
        'status', guest.status,
        'show_payment_qr', guest.show_payment_qr,
        'link_expires_at', guest.token_expires_at,
        'reported_paid_at', guest.reported_paid_at,
        'paid_at', guest.paid_at,
        'claimed_by', guest.claimed_by
      )
      order by guest.position
    ),
    '[]'::jsonb
  )
  from public.shared_expense_guests as guest
  where guest.shared_expense_id = p_expense_id
    and guest.payer_id = (select auth.uid());
$$;

-- Devuelve el token del link para compartirlo. Si el link venció, lo renueva
-- con un token nuevo; si sigue vigente, extiende la fecha y guarda la opción
-- de mostrar el QR de cobro.
create or replace function public.share_guest_link(
  p_guest_id uuid,
  p_show_payment_qr boolean
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_guest public.shared_expense_guests;
begin
  select * into v_guest
  from public.shared_expense_guests
  where id = p_guest_id
  for update;

  if v_guest.id is null or v_guest.payer_id is distinct from v_uid then
    raise exception 'No encontramos a ese invitado.' using errcode = 'P0001';
  end if;

  if v_guest.status not in ('pending', 'reported_paid') then
    raise exception 'Ese invitado ya no tiene nada por pagar.' using errcode = 'P0001';
  end if;

  update public.shared_expense_guests
  set token = case when token_expires_at < now() then private.new_guest_token() else token end,
      token_expires_at = now() + private.guest_link_ttl(),
      show_payment_qr = coalesce(p_show_payment_qr, false),
      updated_at = now()
  where id = p_guest_id
  returning * into v_guest;

  return jsonb_build_object(
    'token', v_guest.token,
    'expires_at', v_guest.token_expires_at
  );
end;
$$;

-- Quien pagó marca (o desmarca) que un invitado ya le pagó.
create or replace function public.set_guest_paid(p_guest_id uuid, p_paid boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_guest public.shared_expense_guests;
begin
  select * into v_guest
  from public.shared_expense_guests
  where id = p_guest_id
  for update;

  if v_guest.id is null or v_guest.payer_id is distinct from v_uid then
    raise exception 'No encontramos a ese invitado.' using errcode = 'P0001';
  end if;

  if p_paid then
    if v_guest.status not in ('pending', 'reported_paid') then
      raise exception 'Ese invitado ya no tiene nada por pagar.' using errcode = 'P0001';
    end if;

    update public.shared_expense_guests
    set status = 'paid', paid_at = now(), updated_at = now()
    where id = p_guest_id;
  else
    if v_guest.status <> 'paid' then
      raise exception 'Ese invitado no está marcado como pagado.' using errcode = 'P0001';
    end if;

    update public.shared_expense_guests
    set status = 'pending', paid_at = null, reported_paid_at = null, updated_at = now()
    where id = p_guest_id;
  end if;
end;
$$;

-- Lo que ve el invitado al abrir su link, sin sesión. Solo su parte: ni el
-- total, ni la nota, ni a los demás, ni el id de quien pagó.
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
    'expires_at', v_guest.token_expires_at
  );
end;
$$;

-- El invitado avisa desde su link que ya pagó. Se puede llamar sin sesión:
-- el token es la credencial. Solo cambia de "por cobrar" a "avisó que pagó",
-- una vez, y le llega un aviso a quien pagó.
create or replace function public.report_guest_paid(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_guest public.shared_expense_guests;
  v_notification uuid;
begin
  if p_token is null or p_token !~ '^[A-Za-z0-9_-]{43}$' then
    raise exception 'Este link no es válido.' using errcode = 'P0001';
  end if;

  select * into v_guest
  from public.shared_expense_guests
  where token = p_token
  for update;

  if v_guest.id is null then
    raise exception 'Este link no es válido.' using errcode = 'P0001';
  end if;

  if v_guest.status = 'reported_paid' then
    return jsonb_build_object('notification_ids', '[]'::jsonb);
  end if;

  if v_guest.status <> 'pending' then
    raise exception 'Esta parte ya no está por cobrar.' using errcode = 'P0001';
  end if;

  if v_guest.token_expires_at < now() then
    raise exception 'Este link venció. Pídele uno nuevo a quien pagó.' using errcode = 'P0001';
  end if;

  update public.shared_expense_guests
  set status = 'reported_paid', reported_paid_at = now(), updated_at = now()
  where id = v_guest.id;

  v_notification := private.enqueue_notification(
    v_guest.payer_id,
    null,
    'shared_expense.updated',
    'shared_expenses',
    'Te avisaron un pago',
    v_guest.display_name || ' dice que ya te pagó. Confírmalo cuando te llegue.',
    '/friends/expenses/' || v_guest.shared_expense_id::text,
    jsonb_build_object('expenseId', v_guest.shared_expense_id, 'guestId', v_guest.id),
    'guest-' || v_guest.id::text,
    'guest.reported_paid:' || v_guest.id::text
  );

  return jsonb_build_object(
    'notification_ids',
    case when v_notification is null then '[]'::jsonb else jsonb_build_array(v_notification) end
  );
end;
$$;

-- El invitado, ya con cuenta, guarda su parte en Kibo: se vuelve una share
-- pendiente + deuda normal hacia quien pagó, y queda una solicitud de amistad
-- si no eran amigos. Idempotente para la misma persona.
create or replace function public.claim_guest_share(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_guest public.shared_expense_guests;
  v_expense public.shared_expenses;
  v_category_name text;
  v_share_id uuid;
  v_notification uuid;
  v_name text;
begin
  if v_uid is null then
    raise exception 'Debes iniciar sesión.' using errcode = 'P0001';
  end if;

  if p_token is null or p_token !~ '^[A-Za-z0-9_-]{43}$' then
    raise exception 'Este link no es válido.' using errcode = 'P0001';
  end if;

  select * into v_guest
  from public.shared_expense_guests
  where token = p_token
  for update;

  if v_guest.id is null then
    raise exception 'Este link no es válido.' using errcode = 'P0001';
  end if;

  if v_guest.status = 'claimed' then
    if v_guest.claimed_by = v_uid then
      return jsonb_build_object(
        'expense_id', v_guest.shared_expense_id,
        'payer_id', v_guest.payer_id,
        'notification_ids', '[]'::jsonb
      );
    end if;
    raise exception 'Esta parte ya la guardó otra persona.' using errcode = 'P0001';
  end if;

  if v_guest.status = 'paid' then
    raise exception 'Esta parte ya está pagada.' using errcode = 'P0001';
  end if;

  if v_guest.status = 'voided' then
    raise exception 'Este gasto ya no está activo.' using errcode = 'P0001';
  end if;

  if v_guest.token_expires_at < now() then
    raise exception 'Este link venció. Pídele uno nuevo a quien pagó.' using errcode = 'P0001';
  end if;

  if v_guest.payer_id = v_uid then
    raise exception 'Este link es para tu invitado, no para ti.' using errcode = 'P0001';
  end if;

  select * into v_expense
  from public.shared_expenses
  where id = v_guest.shared_expense_id
  for update;

  if v_expense.status <> 'active' then
    raise exception 'Este gasto ya no está activo.' using errcode = 'P0001';
  end if;

  if exists (
    select 1
    from public.shared_expense_shares
    where shared_expense_id = v_expense.id
      and user_id = v_uid
      and status <> 'voided'
  ) then
    raise exception 'Ya estás en este gasto.' using errcode = 'P0001';
  end if;

  select category_name_snapshot into v_category_name
  from public.shared_expense_shares
  where shared_expense_id = v_expense.id
    and user_id = v_guest.payer_id
    and status <> 'voided'
  limit 1;

  perform set_config('kibo.guest_claim', 'on', true);

  insert into public.shared_expense_shares (
    shared_expense_id, user_id, amount, consumes, status, category_name_snapshot
  ) values (
    v_expense.id, v_uid, v_guest.amount, true, 'pending', v_category_name
  )
  returning id into v_share_id;

  perform set_config('kibo.guest_claim', 'off', true);

  insert into public.debt_entries (
    debtor_id, creditor_id, amount, currency, kind, shared_expense_id, created_by
  ) values (
    v_uid, v_guest.payer_id, v_guest.amount, v_guest.currency, 'share', v_expense.id, v_uid
  );

  update public.shared_expense_guests
  set status = 'claimed',
      claimed_by = v_uid,
      claimed_share_id = v_share_id,
      claimed_at = now(),
      updated_at = now()
  where id = v_guest.id;

  -- Solicitud de amistad hacia quien pagó, si no existe ninguna entre los dos.
  insert into public.friendships (requester_id, addressee_id, status)
  values (v_uid, v_guest.payer_id, 'pending')
  on conflict do nothing;

  select coalesce(nullif(btrim(profile.display_name), ''), profile.username)
  into v_name
  from public.profiles as profile
  where profile.id = v_uid;

  v_notification := private.enqueue_notification(
    v_guest.payer_id,
    v_uid,
    'shared_expense.updated',
    'shared_expenses',
    'Se sumó a Kibo',
    coalesce(v_name, v_guest.display_name) || ' guardó su parte del gasto en Kibo.',
    '/friends/expenses/' || v_expense.id::text,
    jsonb_build_object('expenseId', v_expense.id, 'guestId', v_guest.id),
    'guest-' || v_guest.id::text,
    'guest.claimed:' || v_guest.id::text
  );

  return jsonb_build_object(
    'expense_id', v_expense.id,
    'payer_id', v_guest.payer_id,
    'notification_ids',
    case when v_notification is null then '[]'::jsonb else jsonb_build_array(v_notification) end
  );
end;
$$;

-- Solo para el servidor (service_role): de quién es el QR que se muestra en
-- un link. Null si el link no lo muestra, venció o ya no está por cobrar.
create or replace function public.guest_payment_qr_owner(p_token text)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select guest.payer_id
  from public.shared_expense_guests as guest
  where p_token ~ '^[A-Za-z0-9_-]{43}$'
    and guest.token = p_token
    and guest.show_payment_qr
    and guest.status in ('pending', 'reported_paid')
    and guest.token_expires_at >= now();
$$;

revoke all on function private.new_guest_token() from public;
revoke all on function private.normalize_guests(jsonb, integer) from public;
revoke all on function public.create_shared_expense_with_guests(numeric, text, date, text, text, boolean, numeric, uuid, uuid, jsonb, jsonb) from public, anon;
revoke all on function public.list_shared_expense_guests(uuid) from public, anon;
revoke all on function public.share_guest_link(uuid, boolean) from public, anon;
revoke all on function public.set_guest_paid(uuid, boolean) from public, anon;
revoke all on function public.get_guest_view(text) from public;
revoke all on function public.report_guest_paid(text) from public;
revoke all on function public.claim_guest_share(text) from public, anon;
revoke all on function public.guest_payment_qr_owner(text) from public, anon, authenticated;

grant execute on function public.create_shared_expense_with_guests(numeric, text, date, text, text, boolean, numeric, uuid, uuid, jsonb, jsonb) to authenticated;
grant execute on function public.list_shared_expense_guests(uuid) to authenticated;
grant execute on function public.share_guest_link(uuid, boolean) to authenticated;
grant execute on function public.set_guest_paid(uuid, boolean) to authenticated;
grant execute on function public.get_guest_view(text) to anon, authenticated;
grant execute on function public.report_guest_paid(text) to anon, authenticated;
grant execute on function public.claim_guest_share(text) to authenticated;
grant execute on function public.guest_payment_qr_owner(text) to service_role;
