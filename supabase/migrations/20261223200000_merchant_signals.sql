-- KIBO-64: señales para recomendar comercios frecuentes al crear un gasto.
--
-- Sin tabla nueva: el comercio sigue siendo texto libre en transactions.merchant.
-- Esta función agrupa los comercios del usuario de los últimos 12 meses por una
-- clave normalizada (minúsculas, espacios simples, sin tildes) y devuelve
-- señales. El ranking se calcula en TypeScript (features/merchants/domain).
--
-- Solo agrega una función y un índice; no toca datos.

-- También le sirve a KIBO-22 (búsqueda por comercio).
create index if not exists transactions_user_date_merchant_idx
  on public.transactions (user_id, date desc)
  where merchant is not null;

create or replace function public.list_merchant_signals(
  p_type text default 'EXPENSE',
  p_limit integer default 50
)
returns table (
  key text,
  display_name text,
  uses integer,
  last_used_at date,
  active_months integer,
  uses_90d integer,
  total_expenses integer
)
language sql
stable
security invoker
set search_path = ''
as $$
  with mine as (
    select
      t.date,
      t.created_at,
      btrim(regexp_replace(t.merchant, '\s+', ' ', 'g')) as name
    from public.transactions t
    where t.user_id = (select auth.uid())
      and t.type = p_type
      and t.merchant is not null
      and t.date >= current_date - interval '12 months'
  ),
  keyed as (
    select
      m.*,
      lower(translate(
        m.name,
        'ÁÀÂÄÉÈÊËÍÌÎÏÓÒÔÖÚÙÛÜÑáàâäéèêëíìîïóòôöúùûüñ',
        'AAAAEEEEIIIIOOOOUUUUNaaaaeeeeiiiioooouuuun'
      )) as k
    from mine m
    where m.name <> ''
  ),
  total as (
    select count(*)::integer as n
    from public.transactions t
    where t.user_id = (select auth.uid())
      and t.type = p_type
  )
  select
    keyed.k as key,
    (array_agg(keyed.name order by keyed.date desc, keyed.created_at desc))[1] as display_name,
    count(*)::integer as uses,
    max(keyed.date) as last_used_at,
    -- Meses distintos con uso en los últimos 6: premia lo que se repite en el tiempo.
    (count(distinct date_trunc('month', keyed.date))
      filter (where keyed.date >= current_date - interval '6 months'))::integer as active_months,
    (count(*) filter (where keyed.date >= current_date - 90))::integer as uses_90d,
    (select n from total) as total_expenses
  from keyed
  group by keyed.k
  order by count(*) desc, max(keyed.date) desc
  limit least(greatest(coalesce(p_limit, 50), 1), 100);
$$;

revoke execute on function public.list_merchant_signals(text, integer) from public, anon;
grant execute on function public.list_merchant_signals(text, integer) to authenticated;
