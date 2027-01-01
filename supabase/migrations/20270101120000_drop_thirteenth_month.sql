-- LED-433: 13th month pay is gone from the web app and was never built for the phone (owner, 2027-01-01).
-- This deletes every saved pick. The transactions that were picked stay as they are, and so does
-- categories.counts_as_salary: Home marks the income of those categories as a payday.
--
-- Deploy the client first: the page of an older one reads these tables.
drop function if exists public.set_thirteenth_month_picks(integer, uuid[], boolean);
drop table if exists public.thirteenth_month_picks;
drop table if exists public.thirteenth_month_selections;
-- The trigger that called it went with its table.
drop function if exists public.enforce_thirteenth_month_pick_ownership();
