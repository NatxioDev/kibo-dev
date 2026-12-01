-- KIBO-79: la FK transactions.account_id → accounts.id no pasa por RLS.
-- Un insert/update directo con el UUID de una cuenta ajena se aceptaba.

create or replace function private.assert_transaction_account_owner()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.account_id is null then
    return new;
  end if;

  if not exists (
    select 1
    from public.accounts as account
    where account.id = new.account_id
      and account.user_id = new.user_id
  ) then
    raise exception 'La cuenta seleccionada no está disponible.'
      using errcode = 'P0001';
  end if;

  return new;
end;
$$;

drop trigger if exists transactions_account_owner on public.transactions;

create trigger transactions_account_owner
  before insert or update of account_id, user_id on public.transactions
  for each row
  execute function private.assert_transaction_account_owner();
