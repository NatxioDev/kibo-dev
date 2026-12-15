-- Textos de notificaciones con la voz de Kibo.
-- "Un kibo" es un cobro y "kibear" es pasarle un cobro a alguien; los pagos usan palabras de siempre.
-- El título lleva la marca y el cuerpo dice qué pasó y qué hacer. Sigue sin montos en el push.
-- Solo cambian los textos: la lógica de cada función es la misma que en
-- 20261118060000_shared_expense_detail_link.sql y 20261118050000_notify_settlements.sql.

-- true cuando dos amigos no se deben nada en ninguna moneda.
create or replace function private.friends_settled(p_a uuid, p_b uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select not exists (
    select 1
    from public.debt_entries as entry
    where (entry.debtor_id = p_a and entry.creditor_id = p_b)
       or (entry.debtor_id = p_b and entry.creditor_id = p_a)
    group by entry.currency
    having private.money_cents(sum(
      case when entry.debtor_id = p_a then entry.amount else -entry.amount end
    )) <> 0
  );
$$;

revoke all on function private.friends_settled(uuid, uuid) from public, anon, authenticated;

create or replace function private.notify_new_shared_expense(
  p_expense_id uuid,
  p_payer_id uuid
)
returns uuid[]
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_payer_name text;
  v_ids uuid[] := '{}';
  v_share record;
  v_id uuid;
begin
  select coalesce(nullif(btrim(profile.display_name), ''), profile.username)
  into v_payer_name
  from public.profiles as profile
  where profile.id = p_payer_id;

  -- Solo deudores reales: ni el que crea el gasto ni shares en cero.
  for v_share in
    select share.id, share.user_id
    from public.shared_expense_shares as share
    where share.shared_expense_id = p_expense_id
      and share.user_id <> p_payer_id
      and share.amount > 0
      and share.status <> 'voided'
  loop
    v_id := private.enqueue_notification(
      v_share.user_id,
      p_payer_id,
      'shared_expense.created',
      'shared_expenses',
      left(coalesce(v_payer_name, 'Alguien'), 40) || ' te kibeó',
      'Te pasó un cobro. Ábrelo para ver cuánto te toca.',
      '/friends/expenses/' || p_expense_id::text,
      jsonb_build_object('expenseId', p_expense_id, 'shareId', v_share.id),
      'shared-expense-' || v_share.id::text,
      'shared_expense.created:' || v_share.id::text
    );

    if v_id is not null then
      v_ids := array_append(v_ids, v_id);
    end if;
  end loop;

  return v_ids;
end;
$$;

create or replace function public.request_settlement(
  p_creditor_id uuid,
  p_amount numeric,
  p_currency text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_id uuid;
  v_notification_ids uuid[] := '{}';
  v_notification uuid;
begin
  if v_uid is null then
    raise exception 'Debes iniciar sesión.' using errcode = 'P0001';
  end if;

  perform private.assert_settlement_amount(v_uid, p_creditor_id, p_amount, p_currency);

  insert into public.settlements (
    debtor_id,
    creditor_id,
    amount,
    currency,
    status,
    initiated_by
  ) values (
    v_uid,
    p_creditor_id,
    round(p_amount, 2),
    p_currency,
    'pending',
    'debtor'
  )
  returning id into v_id;

  v_notification := private.enqueue_notification(
    p_creditor_id,
    v_uid,
    'settlement.requested',
    'payments',
    '¿Te llegó el pago de ' || left(private.notification_actor_name(v_uid), 40) || '?',
    'Dice que ya te pagó. Confírmalo para dejar las cuentas claras.',
    '/friends/' || v_uid::text,
    jsonb_build_object('settlementId', v_id),
    'settlement-' || v_id::text,
    'settlement.requested:' || v_id::text
  );

  if v_notification is not null then
    v_notification_ids := array_append(v_notification_ids, v_notification);
  end if;

  return jsonb_build_object(
    'settlement_id', v_id,
    'notification_ids', to_jsonb(v_notification_ids)
  );
end;
$$;

create or replace function public.confirm_settlement(p_settlement_id uuid)
returns uuid[]
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_row public.settlements;
  v_room numeric;
  v_notification_ids uuid[] := '{}';
  v_notification uuid;
begin
  if v_uid is null then
    raise exception 'Debes iniciar sesión.' using errcode = 'P0001';
  end if;

  select * into v_row
  from public.settlements
  where id = p_settlement_id
  for update;

  if v_row.id is null or v_row.creditor_id <> v_uid or v_row.status <> 'pending' then
    raise exception 'No hay un pago pendiente para confirmar.' using errcode = 'P0001';
  end if;

  v_room := private.net_debtor_owes(v_row.debtor_id, v_row.creditor_id, v_row.currency)
    - private.disputed_debt(v_row.debtor_id, v_row.creditor_id, v_row.currency)
    - (
      private.pending_settlement_total(v_row.debtor_id, v_row.creditor_id, v_row.currency)
      - v_row.amount
    );

  if private.money_cents(v_row.amount) > private.money_cents(v_room) then
    raise exception 'Ese pago ya no coincide con el saldo. Recházalo y pide uno nuevo.' using errcode = 'P0001';
  end if;

  update public.settlements
  set status = 'confirmed',
      confirmed_at = now()
  where id = p_settlement_id;

  perform private.add_payment_entry(
    v_row.debtor_id,
    v_row.creditor_id,
    v_row.amount,
    v_row.currency,
    p_settlement_id,
    v_uid
  );

  v_notification := private.enqueue_notification(
    v_row.debtor_id,
    v_uid,
    'settlement.confirmed',
    'payments',
    case
      when private.friends_settled(v_row.debtor_id, v_row.creditor_id)
        then '¡Cuentas claras con ' || left(private.notification_actor_name(v_uid), 40) || '!'
      else left(private.notification_actor_name(v_uid), 40) || ' confirmó tu pago'
    end,
    case
      when private.friends_settled(v_row.debtor_id, v_row.creditor_id)
        then 'Confirmó tu pago. Ya están a mano.'
      else 'Ya se descontó de lo que le debes.'
    end,
    '/friends/' || v_uid::text,
    jsonb_build_object('settlementId', p_settlement_id),
    'settlement-' || p_settlement_id::text,
    'settlement.confirmed:' || p_settlement_id::text
  );

  if v_notification is not null then
    v_notification_ids := array_append(v_notification_ids, v_notification);
  end if;

  return v_notification_ids;
end;
$$;

create or replace function public.reject_settlement(p_settlement_id uuid)
returns uuid[]
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_debtor_id uuid;
  v_notification_ids uuid[] := '{}';
  v_notification uuid;
begin
  if v_uid is null then
    raise exception 'Debes iniciar sesión.' using errcode = 'P0001';
  end if;

  update public.settlements
  set status = 'rejected'
  where id = p_settlement_id
    and creditor_id = v_uid
    and status = 'pending'
  returning debtor_id into v_debtor_id;

  if v_debtor_id is null then
    raise exception 'No hay un pago pendiente para rechazar.' using errcode = 'P0001';
  end if;

  v_notification := private.enqueue_notification(
    v_debtor_id,
    v_uid,
    'settlement.rejected',
    'payments',
    left(private.notification_actor_name(v_uid), 40) || ' no confirmó tu pago',
    'Tu kibo sigue pendiente. Revisa con ' || left(private.notification_actor_name(v_uid), 40)
      || ' y vuelve a marcar el pago.',
    '/friends/' || v_uid::text,
    jsonb_build_object('settlementId', p_settlement_id),
    'settlement-' || p_settlement_id::text,
    'settlement.rejected:' || p_settlement_id::text
  );

  if v_notification is not null then
    v_notification_ids := array_append(v_notification_ids, v_notification);
  end if;

  return v_notification_ids;
end;
$$;

create or replace function public.record_received_payment(
  p_debtor_id uuid,
  p_amount numeric,
  p_currency text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_id uuid;
  v_notification_ids uuid[] := '{}';
  v_notification uuid;
begin
  if v_uid is null then
    raise exception 'Debes iniciar sesión.' using errcode = 'P0001';
  end if;

  perform private.assert_settlement_amount(p_debtor_id, v_uid, p_amount, p_currency);

  insert into public.settlements (
    debtor_id,
    creditor_id,
    amount,
    currency,
    status,
    initiated_by,
    confirmed_at
  ) values (
    p_debtor_id,
    v_uid,
    round(p_amount, 2),
    p_currency,
    'confirmed',
    'creditor',
    now()
  )
  returning id into v_id;

  perform private.add_payment_entry(p_debtor_id, v_uid, p_amount, p_currency, v_id, v_uid);

  v_notification := private.enqueue_notification(
    p_debtor_id,
    v_uid,
    'settlement.confirmed',
    'payments',
    left(private.notification_actor_name(v_uid), 40) || ' anotó tu pago',
    'Ya figura como pagado. No tienes que hacer nada más.',
    '/friends/' || v_uid::text,
    jsonb_build_object('settlementId', v_id),
    'settlement-' || v_id::text,
    'settlement.received:' || v_id::text
  );

  if v_notification is not null then
    v_notification_ids := array_append(v_notification_ids, v_notification);
  end if;

  return jsonb_build_object(
    'settlement_id', v_id,
    'notification_ids', to_jsonb(v_notification_ids)
  );
end;
$$;

notify pgrst, 'reload schema';
