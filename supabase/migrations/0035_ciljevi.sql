-- 0035 — čitalački cilj: koliko knjiga član želi da pročita u jednoj godini.
--
--   public.ciljevi (clan_id, godina, broj)   jedan red po članu i godini; broj je od 1 do 365
--
-- Ekran „Моја читалачка година" (Profil) iz toga i iz police (datum_kraja) računa „9 od 12". Značke se NE čuvaju: računaju se iz police
-- i cilja, pa nema tabele za njih.
--
-- PRIVATNOST. Cilj vidi i menja samo sam član (politika ciljevi_svoj). Nema politike za bibliotekara ni za povezane čitaoce: cilj nije
-- podatak koji im treba za rad. Uloga postgres/service_role (SQL Editor, skripte) zaobilazi RLS, kao i za sve ostale tabele.
-- Neaktivan član ne može da upisuje (privatno.aktivan_clan(), kao i za policu), ali svoj cilj i dalje čita.
--
-- Briše se sa članom (on delete cascade). Idempotentna. Ovo je NOVA migracija: 0001 do 0034 se ne menjaju.
--
-- Posle puštanja: notify pgrst, 'reload schema';  (na kraju fajla)

create table if not exists public.ciljevi (
  clan_id   uuid not null references public.clanovi(id) on delete cascade,
  godina    smallint not null check (godina between 2000 and 2200),
  broj      smallint not null check (broj between 1 and 365),
  izmenjeno timestamptz not null default now(),

  primary key (clan_id, godina)
);

comment on table public.ciljevi is 'Čitalački cilj člana za godinu (koliko knjiga želi da pročita). Vidi ga samo član.';

drop trigger if exists ciljevi_izmenjeno_bu on public.ciljevi;
create trigger ciljevi_izmenjeno_bu
  before update on public.ciljevi
  for each row execute function privatno.dodirni_izmenjeno();

alter table public.ciljevi enable row level security;

drop policy if exists ciljevi_svoj on public.ciljevi;
create policy ciljevi_svoj on public.ciljevi
  for all to authenticated
  using (clan_id = auth.uid())
  with check (clan_id = auth.uid() and privatno.aktivan_clan());

revoke all on public.ciljevi from anon, authenticated;
grant select, insert, update, delete on public.ciljevi to authenticated;

notify pgrst, 'reload schema';
