-- UrLife — database online (Supabase)
--
-- Da incollare UNA volta in Supabase → SQL Editor → "New query" → Run.
-- È rieseguibile: non cancella dati già presenti.
--
-- Una sola tabella generica `records`: ogni riga è un record di una tabella locale
-- (IndexedDB/Dexie) salvato come JSON. Così aggiungere tabelle all'app non richiede
-- di cambiare il database.
--   user_id     proprietario (dall'account con cui si è entrati)
--   tbl         nome della tabella locale (es. 'transactions', 'settings')
--   id          id del record (UUID; per 'settings' è la chiave, es. 'general')
--   data        il record completo (null se eliminato)
--   updated_at  updatedAt del record sul dispositivo (vince il più recente)
--   deleted     true = eliminato (tombstone)
--   synced_at   quando il server ha ricevuto la modifica (usato per scaricare le novità)

create table if not exists public.records (
  user_id    uuid        not null default auth.uid() references auth.users (id) on delete cascade,
  tbl        text        not null,
  id         text        not null,
  data       jsonb,
  updated_at timestamptz not null,
  deleted    boolean     not null default false,
  synced_at  timestamptz not null default now(),
  primary key (user_id, tbl, id)
);

create index if not exists records_user_synced_idx on public.records (user_id, synced_at);

-- Sicurezza: ognuno vede e modifica solo le proprie righe.
alter table public.records enable row level security;

drop policy if exists "records_select_own" on public.records;
drop policy if exists "records_insert_own" on public.records;
drop policy if exists "records_update_own" on public.records;
drop policy if exists "records_delete_own" on public.records;

create policy "records_select_own" on public.records
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "records_insert_own" on public.records
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "records_update_own" on public.records
  for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "records_delete_own" on public.records
  for delete to authenticated using ((select auth.uid()) = user_id);

-- Ultima modifica vince: un aggiornamento più vecchio di quello salvato (o della stessa ora, cioè
-- la stessa versione rimandata) viene ignorato, anche se arriva dopo (es. da un telefono rimasto
-- offline). synced_at lo decide il server.
create or replace function public.records_before_write()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and new.updated_at <= old.updated_at then
    return null; -- tiene la versione già salvata
  end if;
  new.synced_at := clock_timestamp();
  return new;
end;
$$;

drop trigger if exists records_before_write on public.records;
create trigger records_before_write
  before insert or update on public.records
  for each row execute function public.records_before_write();

-- Aggiornamenti in tempo reale tra dispositivi aperti (Supabase Realtime).
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'records'
  ) then
    alter publication supabase_realtime add table public.records;
  end if;
end;
$$;
