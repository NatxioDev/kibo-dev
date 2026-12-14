-- KIBO-106: reintentos de push con pg_cron + pg_net y retención de notificaciones.
--
-- El primer envío lo sigue disparando la app (sendPush) apenas crea la
-- notificación. Este cron solo levanta lo que quedó pendiente: envíos que
-- fallaron, invocaciones que nunca llegaron y leases vencidos.
--
-- Secrets: la URL de send-push y el secret de invocación viven en Vault
-- (`send_push_url` y `push_trigger_secret`). Nunca en esta migración; ver
-- README → Web Push para crearlos.

create extension if not exists pg_net with schema extensions;
create extension if not exists pg_cron;

-- Envíos hechos (el primero incluido). send-push lo incrementa al reclamar la fila.
alter table public.notifications
  add column if not exists push_attempts smallint not null default 0;

-- Con push_status = 'sending', push_next_attempt_at es el vencimiento del lease.
create index if not exists notifications_push_due_idx
  on public.notifications (push_next_attempt_at)
  where push_status in ('pending', 'sending');

create index if not exists notifications_read_at_idx
  on public.notifications (read_at)
  where read_at is not null;

-- Los `failed` previos usaban un reintento a 5 minutos que nunca corrió.
-- Quedan como fallos definitivos: un push de hace días ya no sirve.
update public.notifications
set push_next_attempt_at = null
where push_status = 'failed';

-- Backoff tras el intento N fallido: 1m / 5m / 30m / 2h / 6h. Después del
-- sexto envío (5 reintentos) no hay más. Debe coincidir con
-- supabase/functions/send-push/retry.ts.
create or replace function private.push_retry_delay(p_attempts integer)
returns interval
language sql
immutable
set search_path = ''
as $$
  select case
    when p_attempts is null or p_attempts < 1 then interval '1 minute'
    when p_attempts = 1 then interval '1 minute'
    when p_attempts = 2 then interval '5 minutes'
    when p_attempts = 3 then interval '30 minutes'
    when p_attempts = 4 then interval '2 hours'
    when p_attempts = 5 then interval '6 hours'
    else null
  end;
$$;

-- Corre cada minuto desde pg_cron. Devuelve cuántas invocaciones encoló.
create or replace function private.dispatch_pending_pushes(p_limit integer default 50)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_url text;
  v_secret text;
  v_id uuid;
  v_count integer := 0;
begin
  select decrypted_secret into v_url
  from vault.decrypted_secrets
  where name = 'send_push_url';

  select decrypted_secret into v_secret
  from vault.decrypted_secrets
  where name = 'push_trigger_secret';

  if v_url is null or v_secret is null then
    raise notice '[push-retry] faltan send_push_url o push_trigger_secret en Vault';
    return 0;
  end if;

  -- 1. Un push de más de un día ya no aporta: se da por fallido.
  update public.notifications
  set push_status = 'failed',
      push_next_attempt_at = null
  where push_status in ('pending', 'sending')
    and created_at < now() - interval '24 hours';

  -- 2. Leases vencidos: la invocación murió sin cerrar la fila. Cuenta como un
  --    intento fallido y sigue el mismo backoff.
  update public.notifications
  set push_status = case
        when private.push_retry_delay(push_attempts) is null
          then 'failed'::public.push_status
        else 'pending'::public.push_status
      end,
      push_next_attempt_at = now() + private.push_retry_delay(push_attempts)
  where push_status = 'sending'
    and push_next_attempt_at <= now();

  -- 3. Pendientes vencidos. Al primer envío se le dan 30 segundos para que lo
  --    haga la app y no invocar dos veces (igual send-push lo reclama una sola).
  for v_id in
    select id
    from public.notifications
    where push_status = 'pending'
      and push_next_attempt_at <= now()
      and (push_attempts > 0 or created_at < now() - interval '30 seconds')
    order by push_next_attempt_at
    limit greatest(p_limit, 1)
  loop
    perform net.http_post(
      url := v_url,
      body := jsonb_build_object('notificationId', v_id),
      headers := jsonb_build_object(
        'Authorization', 'Bearer ' || v_secret,
        'Content-Type', 'application/json'
      ),
      timeout_milliseconds := 10000
    );
    v_count := v_count + 1;
  end loop;

  return v_count;
end;
$$;

-- Retención: las notificaciones leídas se borran a los 90 días.
create or replace function private.purge_read_notifications()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  delete from public.notifications
  where read_at is not null
    and read_at < now() - interval '90 days';

  get diagnostics v_count = row_count;

  return v_count;
end;
$$;

revoke all on function private.push_retry_delay(integer) from public, anon, authenticated;
revoke all on function private.dispatch_pending_pushes(integer) from public, anon, authenticated;
revoke all on function private.purge_read_notifications() from public, anon, authenticated;

-- cron.schedule con nombre reemplaza el job si ya existe.
select cron.schedule(
  'push-retry',
  '* * * * *',
  'select private.dispatch_pending_pushes()'
);

select cron.schedule(
  'notifications-retention',
  '15 4 * * *',
  'select private.purge_read_notifications()'
);
