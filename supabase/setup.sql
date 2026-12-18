-- ─────────────────────────────────────────────────────────────────────
-- zaproszenie-szablon: database for ONE client (all of their events).
-- Run ONCE in the client's new Supabase project:
--   Supabase → SQL Editor → New query → paste this whole file → Run.
-- Safe to run again (it only adds what's missing).
--
-- How it's protected:
--   - guests never touch the tables: their reply goes through the "rsvp"
--     edge function, which uses the service role on the server
--   - the host has no login: the guest list opens with a private link
--     (admin.html#k=<key>); only the key's sha256 fingerprint is stored here
--   - replies are deleted 30 days after the event, every night at 03:00 UTC
-- Each event is one row in "events", added by .private/<event>.sql
-- (made by tools/register.mjs).
-- ─────────────────────────────────────────────────────────────────────

create extension if not exists pgcrypto with schema extensions;

create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  created_at timestamptz not null default now()
);
-- event settings (added one by one so this also upgrades an older setup)
alter table public.events add column if not exists admin_key_hash text;   -- sha256 of the private guest-list key
alter table public.events add column if not exists site text;             -- https://their-domain/<event-slug>
alter table public.events add column if not exists sender text;           -- the name guests see the email from
alter table public.events add column if not exists event_date date;       -- for the 30-day clean-up
alter table public.events add column if not exists notify boolean not null default false;  -- email the host on every reply
alter table public.events add column if not exists notify_to text;        -- where; empty = CONTACT_NOTIFY_TO secret

create table if not exists public.rsvps (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  answers jsonb not null default '{}'::jsonb,   -- attending, plus_one, email (yes only), message, own questions
  created_at timestamptz not null default now()
);
create index if not exists rsvps_event_idx on public.rsvps(event_id, created_at);

-- row level security on, with no policies: the public (anon) key can read or
-- change nothing directly. Only the functions below and the edge function can.
alter table public.events enable row level security;
alter table public.rsvps  enable row level security;
-- newer projects don't hand tables to the API roles automatically: be explicit
revoke all on public.events, public.rsvps from anon, authenticated;
grant usage on schema public to service_role;
grant select, insert, update, delete on public.events, public.rsvps to service_role;

-- ── host: the private link's key → the event (internal helper) ──
create or replace function public.host_event(p_slug text, p_key text)
returns uuid language sql stable security definer set search_path = public, extensions as $$
  select id from public.events
  where slug = p_slug and admin_key_hash is not null
    and admin_key_hash = encode(digest(coalesce(p_key, ''), 'sha256'), 'hex');
$$;
revoke execute on function public.host_event(text, text) from public, anon, authenticated;

-- ── host: read the guest list ──
create or replace function public.host_rsvps(p_slug text, p_key text)
returns setof public.rsvps language plpgsql security definer set search_path = public as $$
declare eid uuid := public.host_event(p_slug, p_key);
begin
  if eid is null then raise exception 'not allowed'; end if;
  return query select * from public.rsvps where event_id = eid order by created_at;
end $$;

-- ── host: remove one reply ──
create or replace function public.host_delete_rsvp(p_slug text, p_key text, p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare eid uuid := public.host_event(p_slug, p_key);
begin
  if eid is null then raise exception 'not allowed'; end if;
  delete from public.rsvps where id = p_id and event_id = eid;
end $$;
revoke execute on function public.host_rsvps(text, text) from public;
revoke execute on function public.host_delete_rsvp(text, text, uuid) from public;
grant execute on function public.host_rsvps(text, text) to anon, authenticated;
grant execute on function public.host_delete_rsvp(text, text, uuid) to anon, authenticated;

-- ── privacy: replies (names, emails, messages) go 30 days after the event ──
create or replace function public.purge_old_rsvps()
returns integer language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  delete from public.rsvps r using public.events e
   where r.event_id = e.id and e.event_date is not null and e.event_date < current_date - 30;
  get diagnostics n = row_count;
  return n;
end $$;
revoke execute on function public.purge_old_rsvps() from public, anon, authenticated;

create extension if not exists pg_cron;
select cron.unschedule('purge-old-rsvps') where exists (select 1 from cron.job where jobname = 'purge-old-rsvps');
select cron.schedule('purge-old-rsvps', '0 3 * * *', 'select public.purge_old_rsvps()');

-- ── did it work? one row: the first five columns should say true ──
select
  to_regclass('public.events') is not null                                    as events_table,
  to_regclass('public.rsvps') is not null                                     as rsvps_table,
  (select relrowsecurity from pg_class where oid = 'public.rsvps'::regclass)  as rsvps_locked,
  to_regprocedure('public.host_rsvps(text,text)') is not null                 as guest_list_function,
  exists (select 1 from cron.job where jobname = 'purge-old-rsvps')           as nightly_cleanup,
  (select count(*) from public.events)                                        as events_so_far;
