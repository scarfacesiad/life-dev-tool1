-- UrLife — notifica del check-in ad app chiusa (Web Push), facoltativa
--
-- Da incollare in Supabase → SQL Editor → "New query" → Run, DOPO `schema.sql`.
-- È rieseguibile: non cancella iscrizioni già presenti.
--
-- Come funziona:
--   1. l'app iscrive il dispositivo (tabella `push_subscriptions`, con il fuso orario);
--   2. ogni 5 minuti pg_cron chiama la Edge Function `checkin-push` (via pg_net);
--   3. la funzione legge da `records` l'orario del check-in e se oggi è già fatto, e manda il push
--      ai dispositivi per cui è l'ora (una volta al giorno per dispositivo).
-- Le chiavi VAPID le genera la funzione da sola alla prima chiamata e le salva in `push_config`.

create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

-- Dispositivi iscritti alle notifiche push.
--   endpoint        indirizzo del servizio push del browser (unico per dispositivo/browser)
--   p256dh, auth    chiavi del dispositivo per cifrare il messaggio
--   time_zone       fuso orario del dispositivo (es. 'Europe/Rome')
--   origin          indirizzo dell'app (usato come contatto nella firma VAPID)
--   last_sent_day   ultimo giorno logico notificato (una notifica al giorno)
create table if not exists public.push_subscriptions (
  endpoint      text        primary key,
  user_id       uuid        not null default auth.uid() references auth.users (id) on delete cascade,
  p256dh        text        not null,
  auth          text        not null,
  time_zone     text        not null default 'Europe/Rome',
  origin        text,
  last_sent_day text,
  failures      integer     not null default 0,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create index if not exists push_subscriptions_user_idx on public.push_subscriptions (user_id);

alter table public.push_subscriptions enable row level security;

drop policy if exists "push_select_own" on public.push_subscriptions;
drop policy if exists "push_delete_own" on public.push_subscriptions;
create policy "push_select_own" on public.push_subscriptions
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "push_delete_own" on public.push_subscriptions
  for delete to authenticated using ((select auth.uid()) = user_id);
-- l'inserimento/aggiornamento passa da urlife_push_register (sotto)

-- Configurazione del server: chiavi VAPID, segreto del cron, indirizzo della funzione.
-- Nessuna regola RLS = nessun accesso dall'app; la legge solo il server (service role / cron).
create table if not exists public.push_config (
  key   text primary key,
  value text not null
);
alter table public.push_config enable row level security;
revoke all on public.push_config from anon, authenticated;

insert into public.push_config (key, value)
values ('cron_secret', replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''))
on conflict (key) do nothing;

-- Iscrive (o aggiorna) questo dispositivo per l'account con cui si è entrati. Se lo stesso browser
-- era iscritto con un altro account, passa a quello attuale.
create or replace function public.urlife_push_register(
  p_endpoint text, p_p256dh text, p_auth text, p_time_zone text, p_origin text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'not signed in';
  end if;
  insert into public.push_subscriptions as s (endpoint, user_id, p256dh, auth, time_zone, origin)
  values (p_endpoint, auth.uid(), p_p256dh, p_auth, coalesce(nullif(p_time_zone, ''), 'Europe/Rome'), p_origin)
  on conflict (endpoint) do update set
    user_id = excluded.user_id,
    p256dh = excluded.p256dh,
    auth = excluded.auth,
    time_zone = excluded.time_zone,
    origin = excluded.origin,
    failures = 0,
    -- con un altro account si riparte (la notifica di oggi può arrivare anche al nuovo)
    last_sent_day = case
      when s.user_id = excluded.user_id then s.last_sent_day
    end,
    updated_at = now();
end;
$$;

revoke all on function public.urlife_push_register(text, text, text, text, text) from public, anon;
grant execute on function public.urlife_push_register(text, text, text, text, text) to authenticated;

-- Per la funzione: i dispositivi con la notifica attiva, con impostazioni e check-in fatti di recente.
create or replace function public.urlife_push_targets()
returns table (
  endpoint      text,
  user_id       uuid,
  p256dh        text,
  auth          text,
  time_zone     text,
  origin        text,
  last_sent_day text,
  checkin       jsonb,
  general       jsonb,
  done_days     text[]
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    s.endpoint, s.user_id, s.p256dh, s.auth, s.time_zone, s.origin, s.last_sent_day,
    c.data -> 'value',
    g.data -> 'value',
    coalesce((
      select array_agg(r.data ->> 'day')
      from public.records r
      where r.user_id = s.user_id
        and r.tbl = 'checkins'
        and not r.deleted
        and r.data ->> 'completedAt' is not null
        and r.data ->> 'day' >= to_char(now() - interval '3 days', 'YYYY-MM-DD')
    ), '{}')
  from public.push_subscriptions s
  join public.records c
    on c.user_id = s.user_id and c.tbl = 'settings' and c.id = 'checkin' and not c.deleted
  left join public.records g
    on g.user_id = s.user_id and g.tbl = 'settings' and g.id = 'general' and not g.deleted
  where (c.data -> 'value' ->> 'notificationsEnabled') = 'true';
$$;

revoke all on function public.urlife_push_targets() from public, anon, authenticated;
grant execute on function public.urlife_push_targets() to service_role;

-- Chiamata dal cron: sveglia la funzione solo se è già stata installata (la funzione salva il suo
-- indirizzo alla prima chiamata dell'app) e se c'è almeno un dispositivo iscritto.
create or replace function public.urlife_push_tick()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_url text;
  v_secret text;
  v_key text;
  v_headers jsonb;
begin
  select value into v_url from public.push_config where key = 'function_url';
  select value into v_secret from public.push_config where key = 'cron_secret';
  select value into v_key from public.push_config where key = 'function_key';
  if v_url is null or v_secret is null then
    return;
  end if;
  if not exists (select 1 from public.push_subscriptions) then
    return;
  end if;
  v_headers := jsonb_build_object('Content-Type', 'application/json', 'x-urlife-cron', v_secret);
  if v_key is not null then
    v_headers := v_headers || jsonb_build_object('apikey', v_key, 'Authorization', 'Bearer ' || v_key);
  end if;
  perform net.http_post(
    url := v_url,
    body := '{"action":"run"}'::jsonb,
    headers := v_headers,
    timeout_milliseconds := 30000
  );
end;
$$;

revoke all on function public.urlife_push_tick() from public, anon, authenticated;

-- Ogni 5 minuti (stesso nome = aggiorna il job se esiste già).
select cron.schedule('urlife-checkin-push', '*/5 * * * *', 'select public.urlife_push_tick()');
