-- LED-410: close_card_statements closes each statement once, on the card's day or at the next call.
begin;
create extension if not exists pgtap with schema extensions;
select plan(38);

insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change)
select '00000000-0000-0000-0000-000000000000', ('d0000000-0000-4000-8000-00000000000' || n)::uuid, 'authenticated', 'authenticated',
       'closing-' || n || '@ledger.test', '', now(), '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', ''
  from generate_series(1, 2) as n;

create function pg_temp.card(p_id int) returns uuid language sql as $$ select ('d1000000-0000-4000-8000-' || lpad(p_id::text, 12, '0'))::uuid $$;
insert into public.accounts (id, user_id, name, type, balance, statement_day, statement_balance, statement_paid_amount, statement_balance_locked_at, is_active)
select pg_temp.card(n), ('d0000000-0000-4000-8000-00000000000' || owner)::uuid, name, type, balance, day, statement, paid, locked, active
  from (values
    (1, 1, 'Bank',              'checking',    5000, null, null, 0,   null::date,        true),
    (2, 1, 'Closes on the 20th', 'credit_card', -550, 20,  400,  250, date '2026-03-20', true),
    (3, 1, 'Closes on the 31st', 'credit_card', -310, 31,  100,  100, date '2025-12-31', true),
    (4, 1, 'New card',          'credit_card', -90,  20,   null, 0,   null,              true),
    (5, 1, 'No statement day',  'credit_card', -70,  null, null, 0,   null,              true),
    (6, 1, 'Archived card',     'credit_card', -60,  1,    60,   0,   date '2026-01-01', false),
    (7, 1, 'In credit',         'credit_card', 25,   20,   80,   80,  date '2026-03-20', true),
    (8, 1, 'Not a card',        'savings',     300,  1,    null, 0,   null,              true),
    (9, 2, 'Somebody else''s',  'credit_card', -500, 1,    10,   5,   date '2026-01-01', true)
  ) as t(n, owner, name, type, balance, day, statement, paid, locked, active);

create function pg_temp.be(p_user int) returns void language sql as $$
  select set_config('request.jwt.claims', format('{"sub":"d0000000-0000-4000-8000-00000000000%s","role":"authenticated"}', p_user), true);
$$;
-- "balance, paid, closed on" of a card.
create function pg_temp.statement(p_id int) returns text language sql as $$
  select concat_ws(', ', coalesce(statement_balance::text, 'none'), statement_paid_amount, coalesce(statement_balance_locked_at::text, 'never'))
    from public.accounts where id = pg_temp.card(p_id)
$$;
create function pg_temp.pay(p_id int, p_card int, p_amount numeric, p_date date) returns void language sql as $$
  insert into public.transactions (id, user_id, account_id, to_account_id, type, amount, description, date)
  values (('d4000000-0000-4000-8000-00000000000' || p_id)::uuid, 'd0000000-0000-4000-8000-000000000001',
          pg_temp.card(1), pg_temp.card(p_card), 'transfer', p_amount, 'Pay card', p_date);
$$;
-- A card's last close, set by hand to try one date.
create function pg_temp.last_closed(p_id int, p_day int, p_locked date) returns void language sql as $$
  update public.accounts set statement_day = p_day, statement_balance = 1, statement_paid_amount = 1, statement_balance_locked_at = p_locked
   where id = pg_temp.card(p_id);
$$;

set local role authenticated;
select pg_temp.be(1);
-- The card that closes on the 31st is tried on its own, further down.
select pg_temp.last_closed(3, 31, '2026-04-30');

-- The day before, on the day, and again on the same day.
select is(public.close_card_statements('2026-04-19'), 0, 'Nothing closes before the statement day');
select is(pg_temp.statement(2), '400.00, 250.00, 2026-03-20', 'and the open statement stays as it was');
select is(public.close_card_statements('2026-04-20'), 3, 'On the day, the cards of that day close');
select is(pg_temp.statement(2), '550.00, 0.00, 2026-04-20', 'with what the card owes, nothing paid and the day');
select is(pg_temp.statement(7), '0.00, 0.00, 2026-04-20', 'A card in credit owes nothing');
select is(pg_temp.statement(4), '90.00, 0.00, 2026-04-20', 'A new card closes for the first time on its day');
select pg_temp.pay(1, 2, 150, '2026-04-20');
select is(public.close_card_statements('2026-04-20'), 0, 'A second call on the same day closes nothing');
select is(pg_temp.statement(2), '550.00, 150.00, 2026-04-20', 'and leaves what was paid since');
select is(public.close_card_statements('2026-05-19'), 0, 'Nor does any call until the next statement day');
select is(public.close_card_statements('2026-04-01'), 0, 'or one from a device whose date is behind');

-- Cards and accounts that never close.
select is(pg_temp.statement(5), 'none, 0.00, never', 'A card without a statement day never closes');
select is(pg_temp.statement(6), '60.00, 0.00, 2026-01-01', 'nor does an archived card');
select is(pg_temp.statement(8), 'none, 0.00, never', 'nor an account that is not a card');

-- Payments keep to their statement (LED-389).
select pg_temp.pay(2, 2, 100, '2026-05-20');
select is(pg_temp.statement(2), '550.00, 250.00, 2026-04-20', 'A payment before the close counts on the open statement');
select is(public.close_card_statements('2026-05-20'), 3, 'The next statement closes a month later');
select is(pg_temp.statement(2), '300.00, 0.00, 2026-05-20', 'without the payments made before it');
select pg_temp.pay(3, 2, 40, '2026-05-20');
select is(pg_temp.statement(2), '300.00, 40.00, 2026-05-20', 'A payment after the close counts on the new one, on the same day too');
update public.transactions set amount = 90 where id = 'd4000000-0000-4000-8000-000000000002';
select is(pg_temp.statement(2), '300.00, 40.00, 2026-05-20', 'A changed payment of the old statement stays out of it');

-- A missed month closes at the next call, and the one after that on its own day.
select is(public.close_card_statements('2026-07-05'), 4, 'A statement day that nobody was there for closes at the next call');
select is(pg_temp.statement(2), '270.00, 0.00, 2026-07-05', 'on the day of that call');
select is(public.close_card_statements('2026-07-06'), 0, 'only once');
select is(public.close_card_statements('2026-07-20'), 3, 'and July''s closes on its day');
select pg_temp.last_closed(2, 20, '2026-01-20');
select is(public.close_card_statements('2026-07-25'), 1, 'After several missed months it closes once');

-- A card that has never closed waits for this month's statement day.
select pg_temp.last_closed(4, 20, null), pg_temp.last_closed(3, 31, '2026-07-31');
select is(public.close_card_statements('2026-08-19'), 0, 'A card that never closed doesn''t catch up on last month');
select is(public.close_card_statements('2026-08-25'), 3, 'It closes once this month''s day has come, that day or later');

-- Shorter months. Only the card of the 31st can close on these dates.
select pg_temp.last_closed(2, 20, '2026-08-25'), pg_temp.last_closed(4, 20, '2026-08-25'), pg_temp.last_closed(7, 20, '2026-08-25');
select pg_temp.last_closed(3, 31, '2026-01-31');
select is(public.close_card_statements('2026-02-27'), 0, 'The 31st hasn''t come on February 27');
select is(public.close_card_statements('2026-02-28'), 1, 'February''s last day is the 31st''s');
select is(pg_temp.statement(3), '310.00, 0.00, 2026-02-28', 'and is the day it closed');
select is(public.close_card_statements('2026-03-30'), 0, 'March has a 31st, so the 30th is not it');
select is(public.close_card_statements('2026-03-31'), 1, 'and the 31st is');
select is(public.close_card_statements('2026-04-30'), 1, 'April closes on the 30th');
select pg_temp.last_closed(3, 30, '2024-01-30');
select is(public.close_card_statements('2024-02-28'), 0, 'In a leap year February''s last day is the 29th');
select is(public.close_card_statements('2024-02-29'), 1, 'which is when the 30th closes');

-- Dates that can't be today.
select throws_ok($$select public.close_card_statements(null)$$, 'P0001', 'A date is required', 'A call needs a date');
select throws_ok($$select public.close_card_statements(((now() at time zone 'UTC') + interval '14 hours')::date + 1)$$,
  'P0001', 'The date is in the future', 'A date that no time zone has reached is refused');

-- Other people's cards.
reset role;
select is(pg_temp.statement(9), '10.00, 5.00, 2026-01-01', 'Nobody else''s statement was closed');
select pg_temp.be(2);
set local role authenticated;
select is(public.close_card_statements('2026-08-25'), 1, 'The other user closes their own card');
reset role;
select set_config('request.jwt.claims', '', true);
select is(public.close_card_statements('2026-09-25'), 0, 'Without a signed-in user nothing closes, whatever the role');

select * from finish();
rollback;
