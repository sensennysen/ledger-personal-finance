-- LED-417: an entry that repeats is posted on its day, and not before.
-- The phone app posts what is due by itself, also while nobody looks at it, and goes by its own clock. One that is months
-- ahead would have posted months of rent. As in close_card_statements (LED-410), a date that no time zone has reached yet
-- is refused. A row whose next occurrence is posted already still answers null, whatever the date.
create or replace function public.post_recurring_transaction(p_source uuid, p_date date)
returns uuid
language plpgsql
security invoker
set search_path = public
as $$
declare
  src public.transactions;
  posted_id uuid;
begin
  select * into src from public.transactions where id = p_source for update;
  if not found then
    raise exception 'Recurring transaction not found';
  end if;

  -- Not recurring any more, already posted (by this or another device), or past its end date.
  if not src.is_recurring or src.recurrence_interval is null or src.recurrence_next_posted then
    return null;
  end if;
  if src.recurrence_end_date is not null and p_date > src.recurrence_end_date then
    return null;
  end if;
  if p_date is null or p_date <= src.date then
    raise exception 'The next occurrence must be dated after %', src.date;
  end if;
  if p_date > ((now() at time zone 'UTC') + interval '14 hours')::date then
    raise exception 'The date is in the future';
  end if;

  update public.transactions set recurrence_next_posted = true where id = src.id;

  insert into public.transactions (
    user_id, account_id, to_account_id, category_id, subcategory_id, type, amount, currency,
    exchange_rate, destination_amount, description, notes, date, transfer_fee, is_recurring,
    recurrence_interval, recurrence_end_date, receipt_url, tags, goal_id
  ) values (
    src.user_id, src.account_id, src.to_account_id, src.category_id, src.subcategory_id, src.type,
    src.amount, src.currency, src.exchange_rate, src.destination_amount, src.description, src.notes,
    p_date, src.transfer_fee, true, src.recurrence_interval, src.recurrence_end_date, null,
    coalesce(src.tags, '{}'), src.goal_id
  )
  returning id into posted_id;

  return posted_id;
end;
$$;
