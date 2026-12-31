-- LED-410: card statements close in the database, so that every app closes the same ones once.
-- The web app's Home closed them from its own copy of the accounts: on or after the statement day, once in a
-- calendar month. A copy from before the close, on another device, closed the statement again and set its paid
-- amount back to 0. A statement dated the 29th, 30th or 31st never closed in a shorter month, and a month was
-- skipped when nobody opened Home between the statement day and the month's end.
--
-- close_card_statements closes a card whose latest statement day is after the day it last closed. In a shorter
-- month the statement day is the month's last day. A card that has never closed waits for this month's. It
-- writes what Home wrote: what the card owes now, nothing paid, and the day, which each later payment is
-- stamped with (LED-389). It is one UPDATE, so of two calls at the same moment the second waits for the row,
-- finds the new day on it and leaves it alone. Returns how many statements it closed.
--
-- `p_today` is the caller's own date, because the server only knows it in UTC. A date that no time zone has
-- reached is refused: a device with its clock ahead would close statements early, and they would stay closed
-- until that date came.
--
-- SECURITY INVOKER: row level security applies. The owner is named as well, so that a role that row level
-- security doesn't hold back closes nobody's statements.

create or replace function public.close_card_statements(p_today date)
returns integer
language plpgsql
security invoker
set search_path = public
as $$
declare
  this_month date := date_trunc('month', p_today);
  last_month date := this_month - interval '1 month';
  next_month date := this_month + interval '1 month';
  closed integer;
begin
  if p_today is null then
    raise exception 'A date is required';
  end if;
  if p_today > ((now() at time zone 'UTC') + interval '14 hours')::date then
    raise exception 'The date is in the future';
  end if;

  update public.accounts a
     set statement_balance = greatest(0, -a.balance),
         statement_paid_amount = 0,
         statement_balance_locked_at = p_today
   where a.user_id = auth.uid()
     and a.type = 'credit_card'
     and a.is_active
     and a.statement_day is not null
     and case
           when least(this_month + a.statement_day, next_month) - 1 <= p_today
             then least(this_month + a.statement_day, next_month) - 1
           else least(last_month + a.statement_day, this_month) - 1
         end > coalesce(a.statement_balance_locked_at, this_month - 1);
  get diagnostics closed = row_count;
  return closed;
end;
$$;

revoke all on function public.close_card_statements(date) from public;
grant execute on function public.close_card_statements(date) to authenticated;
