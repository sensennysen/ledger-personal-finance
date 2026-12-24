-- LED-389: a card's paid amount is worked out from its payments, not added to and subtracted from.
-- card_statement_shift moved statement_paid_amount by each payment and kept it between 0 and the
-- statement balance, so whatever it cut off was forgotten. Paying 250 and then 200 on a 400 statement
-- showed 400; deleting the 200 left 200, not 250. At the other end, editing the date of a payment made
-- before the statement closed took it off 0, which did nothing, and then added it: paid now.
--
-- Each payment now carries the statement it counts towards: the card's statement_balance_locked_at when
-- the payment was recorded. The paid amount is the sum of the payments that carry the current one, up to
-- the statement balance. Home closes a statement by writing a new lock date and a paid amount of 0, which
-- leaves the earlier payments behind. The stamp is used because dates cannot tell: a payment and the close
-- often fall on the same day, and a payment may be recorded late with an earlier date.

alter table public.credit_card_payments add column if not exists statement_locked_at date;
comment on column public.credit_card_payments.statement_locked_at is
  'The card''s statement_balance_locked_at when the payment was recorded: the statement it counts towards.';

-- Existing payments. One recorded over a day after the close counts towards the current statement (the lock
-- date is local, created_at is UTC). Around the close itself nothing recorded the order, so a payment counts
-- only while it is needed to explain the paid amount the card shows, newest first. No paid amount changes
-- here: a card follows its payments from the next change to one of them.
with ranked as (
  select p.id, a.statement_balance_locked_at as locked_at,
         p.created_at >= (a.statement_balance_locked_at + 1)::timestamp at time zone 'UTC' + interval '12 hours' as after_close,
         coalesce(sum(p.amount) over (partition by p.account_id order by p.created_at desc, p.id
           rows between unbounded preceding and 1 preceding), 0) as newer,
         coalesce(a.statement_paid_amount, 0) as paid
    from public.credit_card_payments p
    join public.accounts a on a.id = p.account_id
   where a.statement_balance is not null
     and a.statement_balance_locked_at is not null
     and p.created_at >= a.statement_balance_locked_at::timestamp at time zone 'UTC' - interval '14 hours'
)
update public.credit_card_payments p
   set statement_locked_at = r.locked_at
  from ranked r
 where r.id = p.id
   and (r.after_close or r.newer < r.paid);

-- Stamps a payment, holding the card row so a close and a payment cannot cross. An Undo puts a deleted
-- transfer back with its first created_at; when that is before the closing day began anywhere (UTC+14),
-- the payment was on an earlier statement and gets no stamp.
create or replace function public.stamp_card_payment_statement()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
declare
  closed date;
begin
  select statement_balance_locked_at into closed
    from public.accounts where id = new.account_id for update;
  if exists (select 1 from public.transactions t
              where t.id = new.transaction_id
                and t.created_at < closed::timestamp at time zone 'UTC' - interval '14 hours') then
    closed := null;
  end if;
  new.statement_locked_at := closed;
  return new;
end;
$$;

drop trigger if exists trg_stamp_card_payment_statement on public.credit_card_payments;
create trigger trg_stamp_card_payment_statement
  before insert on public.credit_card_payments
  for each row execute function public.stamp_card_payment_statement();

-- Sets the card's paid amount from the payments on its current statement. `p_statement` is the changed
-- payment's own stamp: a payment on an earlier statement changes nothing here.
create or replace function public.card_statement_recount(p_card_id uuid, p_statement date)
returns void
language plpgsql
security invoker
set search_path = public
as $$
declare
  card public.accounts%rowtype;
begin
  select * into card from public.accounts where id = p_card_id for update;
  if not found or card.statement_balance is null
     or p_statement is distinct from card.statement_balance_locked_at then
    return;
  end if;
  update public.accounts
     set statement_paid_amount = least(card.statement_balance, (
           select coalesce(sum(p.amount), 0)
             from public.credit_card_payments p
            where p.account_id = p_card_id
              and p.statement_locked_at is not distinct from card.statement_balance_locked_at))
   where id = p_card_id;
end;
$$;

create or replace function public.sync_card_payment_on_transfer_insert()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
declare
  credited numeric(18,2);
  pay public.credit_card_payments%rowtype;
begin
  if new.type <> 'transfer' or new.to_account_id is null then
    return new;
  end if;
  if not exists (select 1 from public.accounts where id = new.to_account_id and type = 'credit_card') then
    return new;
  end if;

  -- What the balance trigger credits the card (transferCredit / creditedAmount in the client).
  credited := coalesce(new.destination_amount, round(new.amount * coalesce(new.exchange_rate, 1), 2));
  insert into public.credit_card_payments (user_id, account_id, amount, payment_date, transaction_id)
  values (new.user_id, new.to_account_id, credited, new.date, new.id)
  on conflict (transaction_id) where transaction_id is not null do nothing
  returning * into pay;
  if pay.id is null then
    return new;
  end if;

  perform public.card_statement_recount(pay.account_id, pay.statement_locked_at);
  perform public.card_statement_refresh_last(pay.account_id, null, null);
  return new;
end;
$$;

create or replace function public.sync_card_payment_on_transfer_update()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
declare
  pay public.credit_card_payments%rowtype;
  added public.credit_card_payments%rowtype;
  credited numeric(18,2);
begin
  select * into pay from public.credit_card_payments where transaction_id = old.id for update;
  if found then
    if new.type = 'transfer' and new.to_account_id = pay.account_id then
      credited := coalesce(new.destination_amount, round(new.amount * coalesce(new.exchange_rate, 1), 2));
      update public.credit_card_payments
         set amount = credited, payment_date = new.date
       where id = pay.id;
      perform public.card_statement_recount(pay.account_id, pay.statement_locked_at);
      perform public.card_statement_refresh_last(pay.account_id, pay.amount, pay.payment_date);
      return new;
    end if;

    -- No longer a payment to this card, so it leaves the card's history.
    delete from public.credit_card_payments where id = pay.id;
    perform public.card_statement_recount(pay.account_id, pay.statement_locked_at);
    perform public.card_statement_refresh_last(pay.account_id, pay.amount, pay.payment_date);
  elsif old.type = 'transfer' and old.to_account_id is not distinct from new.to_account_id then
    -- Already a transfer into this destination with no linked payment: left as it was.
    return new;
  end if;

  -- The edit made it a payment to a card it was not paying before.
  if new.type = 'transfer'
     and exists (select 1 from public.accounts where id = new.to_account_id and type = 'credit_card') then
    credited := coalesce(new.destination_amount, round(new.amount * coalesce(new.exchange_rate, 1), 2));
    insert into public.credit_card_payments (user_id, account_id, amount, payment_date, transaction_id)
    values (new.user_id, new.to_account_id, credited, new.date, new.id)
    returning * into added;
    perform public.card_statement_recount(added.account_id, added.statement_locked_at);
    perform public.card_statement_refresh_last(added.account_id, null, null);
  end if;
  return new;
end;
$$;

create or replace function public.sync_card_payment_on_transfer_delete()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
declare
  pay public.credit_card_payments%rowtype;
begin
  select * into pay from public.credit_card_payments where transaction_id = old.id for update;
  if not found then
    return old;
  end if;

  delete from public.credit_card_payments where id = pay.id;
  perform public.card_statement_recount(pay.account_id, pay.statement_locked_at);
  perform public.card_statement_refresh_last(pay.account_id, pay.amount, pay.payment_date);
  return old;
end;
$$;

drop function if exists public.card_statement_shift(uuid, numeric);

revoke all on function public.stamp_card_payment_statement() from public;
revoke all on function public.card_statement_recount(uuid, date) from public;
-- The trigger functions run as the user who changes the transfer, so the helper they call needs it.
grant execute on function public.card_statement_recount(uuid, date) to authenticated;
