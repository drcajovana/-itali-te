-- 0036 — privatne beleške i citati uz knjigu.
--
--   public.beleske (id, clan_id, knjiga_id, vrsta, tekst, strana)   više redova po članu i knjizi
--
-- vrsta je 'beleska' (šta član misli) ili 'citat' (rečenica iz knjige); strana je neobavezna (na kojoj strani je citat).
--
-- PRIVATNOST. Belešku vidi i menja samo sam član (politika beleske_svoje). Nema politike za bibliotekara, administratora ni za
-- povezane čitaoce, i beleške se ne pojavljuju ni u jednom pogledu (view). To je obećanje iz teksta pravila: „Белешке и цитате које
-- уписујете уз књигу види само ви. Библиотекари их не виде у апликацији.” Uloga postgres/service_role (SQL Editor, skripte) zaobilazi
-- RLS, kao i za sve ostale tabele, pa osoba sa pristupom bazi tehnički može da ih pročita; zato piše „u aplikaciji”.
-- Neaktivan član ne može da upisuje (privatno.aktivan_clan(), kao i za policu), ali svoje beleške i dalje čita.
--
-- Briše se sa članom i sa knjigom (on delete cascade). Najviše 100 beleški po članu i knjizi (okidač), da jedan nalog ne napuni bazu.
--
-- Idempotentna. Ovo je NOVA migracija: 0001 do 0035 se ne menjaju.
--
-- Posle puštanja: notify pgrst, 'reload schema';  (na kraju fajla)

create table if not exists public.beleske (
  id        uuid primary key default gen_random_uuid(),
  clan_id   uuid not null references public.clanovi(id) on delete cascade,
  knjiga_id uuid not null references public.knjige(id) on delete cascade,
  vrsta     text not null default 'beleska' check (vrsta in ('beleska', 'citat')),
  tekst     text not null check (char_length(btrim(tekst)) between 1 and 2000),
  strana    integer check (strana between 1 and 99999),
  kreirano  timestamptz not null default now(),
  izmenjeno timestamptz not null default now()
);

comment on table public.beleske is 'Privatne beleške i citati člana uz knjigu. Vidi ih samo član (nema politike za bibliotekare).';

create index if not exists beleske_clan_knjiga_idx on public.beleske (clan_id, knjiga_id, kreirano desc);

drop trigger if exists beleske_izmenjeno_bu on public.beleske;
create trigger beleske_izmenjeno_bu
  before update on public.beleske
  for each row execute function privatno.dodirni_izmenjeno();

create or replace function privatno.ogranici_beleske()
returns trigger
language plpgsql
set search_path = ''
as $fn$
begin
  if (select count(*) from public.beleske where clan_id = new.clan_id and knjiga_id = new.knjiga_id) >= 100 then
    raise exception 'beleske_previse' using errcode = 'check_violation';
  end if;
  return new;
end;
$fn$;

revoke all on function privatno.ogranici_beleske() from public, anon;
grant execute on function privatno.ogranici_beleske() to authenticated, service_role;

drop trigger if exists beleske_ogranicenje_bi on public.beleske;
create trigger beleske_ogranicenje_bi
  before insert on public.beleske
  for each row execute function privatno.ogranici_beleske();

alter table public.beleske enable row level security;

drop policy if exists beleske_svoje on public.beleske;
create policy beleske_svoje on public.beleske
  for all to authenticated
  using (clan_id = auth.uid())
  with check (clan_id = auth.uid() and privatno.aktivan_clan());

revoke all on public.beleske from anon, authenticated;
grant select, insert, update, delete on public.beleske to authenticated;

notify pgrst, 'reload schema';
