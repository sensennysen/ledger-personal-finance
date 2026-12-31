-- LED-417: post_recurring_transaction posts an occurrence once, and none that is ahead of every clock.
begin;
create extension if not exists pgtap with schema extensions;
select plan(12);

insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change)
select '00000000-0000-0000-0000-000000000000', ('d2000000-0000-4000-8000-00000000000' || n)::uuid, 'authenticated', 'authenticated',
       'repeating-' || n || '@ledger.test', '', now(), '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', ''
  from generate_series(1, 2) as n;
insert into public.accounts (id, user_id, name, type, balance)
select ('d3000000-0000-4000-8000-00000000000' || n)::uuid, ('d2000000-0000-4000-8000-00000000000' || n)::uuid, 'Bank', 'checking', 1000
  from generate_series(1, 2) as n;

-- The latest date that it is anywhere on earth.
create function pg_temp.latest() returns date language sql as $$ select ((now() at time zone 'UTC') + interval '14 hours')::date $$;
create function pg_temp.entry(p_id int) returns uuid language sql as $$ select ('d4000000-0000-4000-8000-' || lpad(p_id::text, 12, '0'))::uuid $$;
insert into public.transactions (id, user_id, account_id, type, amount, currency, exchange_rate, description, date, is_recurring, recurrence_interval)
select pg_temp.entry(n), ('d2000000-0000-4000-8000-00000000000' || owner)::uuid, ('d3000000-0000-4000-8000-00000000000' || owner)::uuid,
       'expense', 10, 'USD', 1, 'Rent ' || n, pg_temp.latest() - 30, repeats, case when repeats then 'monthly' end
  from (values (1, 1, true), (2, 1, true), (3, 1, false), (4, 2, true)) as t(n, owner, repeats);

create function pg_temp.dates(p_name text) returns text language sql as $$
  select string_agg((date - pg_temp.latest()) || case when recurrence_next_posted then ' posted' else '' end, ', ' order by date)
    from public.transactions where description = p_name;
$$;

select set_config('request.jwt.claims', '{"sub":"d2000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
set local role authenticated;

select isnt(public.post_recurring_transaction(pg_temp.entry(1), pg_temp.latest() - 5), null, 'What is due is posted');
select is(pg_temp.dates('Rent 1'), '-30 posted, -5', 'on its day, and the one before it doesn''t repeat any more');
select is(public.post_recurring_transaction(pg_temp.entry(1), pg_temp.latest() - 5), null, 'Asked again, as by another device, it posts nothing');
select is(public.post_recurring_transaction(pg_temp.entry(1), pg_temp.latest() + 90), null, 'and says so whatever the date');
select is(pg_temp.dates('Rent 1'), '-30 posted, -5', 'so it is there once');

select throws_ok('select public.post_recurring_transaction(pg_temp.entry(2), pg_temp.latest() + 1)',
  'P0001', 'The date is in the future', 'A date that no time zone has reached is refused');
select is(pg_temp.dates('Rent 2'), '-30', 'and leaves the entry as it was');
select isnt(public.post_recurring_transaction(pg_temp.entry(2), pg_temp.latest()), null, 'What is due today where the day begins first is posted');
select is(pg_temp.dates('Rent 2'), '-30 posted, 0', 'with that date');

select is(public.post_recurring_transaction(pg_temp.entry(3), pg_temp.latest()), null, 'An entry that doesn''t repeat has no next one');
select throws_ok('select public.post_recurring_transaction(pg_temp.entry(4), pg_temp.latest())',
  'P0001', 'Recurring transaction not found', 'Somebody else''s entry is not found');
reset role;
select is(pg_temp.dates('Rent 4'), '-30', 'and stays as it was');

select * from finish();
rollback;
