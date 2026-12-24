-- LED-389: a card's paid amount is the sum of the payments counted towards its current statement.
begin;
create extension if not exists pgtap with schema extensions;
select plan(17);

insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change)
values
  ('00000000-0000-0000-0000-000000000000', 'c0000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated',
   'card-owner@ledger.test', '', now(), '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', '');
insert into public.accounts (id, user_id, name, type, balance, statement_balance, statement_balance_locked_at) values
  ('c1000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001', 'Bank', 'checking', 5000, null, null),
  ('c1000000-0000-4000-8000-000000000002', 'c0000000-0000-4000-8000-000000000001', 'Savings', 'savings', 0, null, null),
  ('c1000000-0000-4000-8000-000000000003', 'c0000000-0000-4000-8000-000000000001', 'Card', 'credit_card', -550, 400, '2026-11-20'),
  ('c1000000-0000-4000-8000-000000000004', 'c0000000-0000-4000-8000-000000000001', 'Other card', 'credit_card', -300, 300, '2026-11-20'),
  ('c1000000-0000-4000-8000-000000000005', 'c0000000-0000-4000-8000-000000000001', 'New card', 'credit_card', -90, null, null);

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"c0000000-0000-4000-8000-000000000001","role":"authenticated"}', true);

create function pg_temp.pay(p_id int, p_card int, p_amount numeric, p_date date) returns void language sql as $$
  insert into public.transactions (id, user_id, account_id, to_account_id, type, amount, description, date)
  values (('c4000000-0000-4000-8000-00000000000' || p_id)::uuid, 'c0000000-0000-4000-8000-000000000001',
          'c1000000-0000-4000-8000-000000000001', ('c1000000-0000-4000-8000-00000000000' || p_card)::uuid,
          'transfer', p_amount, 'Pay card', p_date);
$$;
create function pg_temp.tx(p_id int) returns uuid language sql as $$ select ('c4000000-0000-4000-8000-00000000000' || p_id)::uuid $$;
create function pg_temp.paid(p_card int) returns numeric language sql as $$
  select statement_paid_amount from public.accounts where id = ('c1000000-0000-4000-8000-00000000000' || p_card)::uuid
$$;

-- Paying past the statement, then taking a payment back.
select pg_temp.pay(1, 3, 250, '2026-11-25');
select pg_temp.pay(2, 3, 200, '2026-11-26');
select is(pg_temp.paid(3), 400.00::numeric, 'Paying past the statement shows the statement as paid');
delete from public.transactions where id = pg_temp.tx(2);
select is(pg_temp.paid(3), 250.00::numeric, 'Deleting the second payment leaves the first one whole');
select pg_temp.pay(2, 3, 200, '2026-11-26');
select is(pg_temp.paid(3), 400.00::numeric, 'Undoing the delete pays it again');
update public.transactions set amount = 100 where id = pg_temp.tx(2);
select is(pg_temp.paid(3), 350.00::numeric, 'Lowering an overpayment counts the whole of both');

-- A payment moved to another card, then off cards altogether.
update public.transactions set to_account_id = 'c1000000-0000-4000-8000-000000000004' where id = pg_temp.tx(2);
select is(pg_temp.paid(3), 250.00::numeric, 'A payment moved to another card leaves this one');
select is(pg_temp.paid(4), 100.00::numeric, 'and counts on the other card');
update public.transactions set to_account_id = 'c1000000-0000-4000-8000-000000000002' where id = pg_temp.tx(2);
select is(pg_temp.paid(4), 0.00::numeric, 'A transfer that no longer pays a card is taken back');

-- The next statement closes, as Home writes it.
update public.accounts set statement_balance = 500, statement_paid_amount = 0, statement_balance_locked_at = '2026-12-20'
 where id = 'c1000000-0000-4000-8000-000000000003';
update public.transactions set date = '2026-11-24' where id = pg_temp.tx(1);
select is(pg_temp.paid(3), 0.00::numeric, 'Editing an earlier statement''s payment is not a payment now');
update public.transactions set amount = 300 where id = pg_temp.tx(1);
select is(pg_temp.paid(3), 0.00::numeric, 'nor is changing its amount');
select is((select amount from public.credit_card_payments where transaction_id = pg_temp.tx(1)), 300.00::numeric,
  'The history still follows the edit');
select pg_temp.pay(3, 3, 120, '2026-12-19');
select is(pg_temp.paid(3), 120.00::numeric, 'A payment recorded after the close counts, even dated before it');
delete from public.transactions where id = pg_temp.tx(1);
select is(pg_temp.paid(3), 120.00::numeric, 'Deleting an earlier statement''s payment leaves this one alone');
insert into public.transactions (id, user_id, account_id, to_account_id, type, amount, description, date, created_at)
values (pg_temp.tx(6), 'c0000000-0000-4000-8000-000000000001', 'c1000000-0000-4000-8000-000000000001',
        'c1000000-0000-4000-8000-000000000003', 'transfer', 300, 'Pay card', '2026-11-24', '2026-11-25T08:00:00Z');
select is(pg_temp.paid(3), 120.00::numeric, 'Undoing that delete does not count it as paid now');
select is((select count(*) from public.credit_card_payments where transaction_id = pg_temp.tx(6)), 1::bigint,
  'The undone payment is back in the history');
update public.transactions set amount = 700 where id = pg_temp.tx(3);
select is(pg_temp.paid(3), 500.00::numeric, 'The paid amount stops at the statement');

-- A card with no statement yet.
select pg_temp.pay(4, 5, 40, '2026-12-21');
select is(pg_temp.paid(5), 0::numeric, 'With no statement the paid amount is left alone');
update public.accounts set statement_balance = 50, statement_paid_amount = 0, statement_balance_locked_at = '2026-12-21'
 where id = 'c1000000-0000-4000-8000-000000000005';
select pg_temp.pay(5, 5, 10, '2026-12-21');
select is(pg_temp.paid(5), 10.00::numeric, 'A payment made earlier on the closing day is not counted again');

select * from finish();
rollback;
