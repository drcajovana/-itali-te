-- 0038 — zbirni pregled jednog dana (api/novosti.js, čita ga vlasničin Claude Duet) i vreme dodavanja na policu.
--
--   1. polica.kreirano: kada je knjiga dodata na policu. Do sada je postojalo samo „izmenjeno", koje se menja i pri promeni strane, pa se nova
--      knjiga nije razlikovala od napretka. Za redove koji već postoje vreme nije poznato i ostaje NULL (ne izmišlja se).
--      Vrednost postavlja okidač, ne član.
--   2. public.pregled_dana(p_dan date): brojevi i naslovi za jedan dan (Europe/Belgrade).
--
-- PRIVATNOST. Rezultat izlazi iz aplikacije, pa u njemu nema NIČEGA što vodi do člana: ni imena, nadimka, broja karte, id-a, ni teksta utiska,
-- beleške ili prijave. Utisci „samo ja" se ne broje. Naslovi su samo: knjige van fonda koje su dodate tog dana i knjige koje su tog dana dodala
-- bar dva člana. Funkciju sme da pozove samo service_role (anon i authenticated nemaju pravo).
--
-- Nema novih tabela ni politika. Idempotentna. 0001 do 0037 se ne menjaju.

-- 1. vreme dodavanja na policu
alter table public.polica add column if not exists kreirano timestamptz;

comment on column public.polica.kreirano is
  'Kada je knjiga dodata na policu (postavlja okidač). NULL: dodata pre migracije 0038, vreme nije poznato.';

create index if not exists polica_kreirano_idx on public.polica (kreirano) where kreirano is not null;

create or replace function privatno.polica_kreirano_biu()
returns trigger
language plpgsql
set search_path = pg_catalog, public
as $fn$
begin
  if tg_op = 'INSERT' then
    new.kreirano := now();
  else
    new.kreirano := old.kreirano;
  end if;
  return new;
end;
$fn$;

drop trigger if exists polica_kreirano_biu on public.polica;
create trigger polica_kreirano_biu
  before insert or update on public.polica
  for each row execute function privatno.polica_kreirano_biu();

-- 2. pregled dana
create or replace function public.pregled_dana(p_dan date)
returns jsonb
language sql
stable
set search_path = pg_catalog, public
as $fn$
  with granice as (
    select p_dan::timestamp at time zone 'Europe/Belgrade' as od,
           (p_dan + 1)::timestamp at time zone 'Europe/Belgrade' as do_
  ),
  nove as (
    select p.knjiga_id, p.clan_id
      from public.polica p
      join public.clanovi c on c.id = p.clan_id and c.aktivan
      cross join granice g
     where p.kreirano >= g.od and p.kreirano < g.do_
  ),
  -- naslov upisuje član: bez novih redova i kontrolnih znakova, skraćen
  trazene as (
    select regexp_replace(left(k.naslov, 120), '[[:cntrl:]]+', ' ', 'g') as naslov,
           regexp_replace(left(coalesce(k.autor, ''), 80), '[[:cntrl:]]+', ' ', 'g') as autor,
           count(distinct n.clan_id)::integer as citalaca
      from nove n
      join public.knjige k on k.id = n.knjiga_id
     group by k.id, k.naslov, k.autor
    having count(distinct n.clan_id) >= 2
     order by 3 desc, 1
     limit 5
  ),
  van_fonda as (
    select regexp_replace(left(k.naslov, 120), '[[:cntrl:]]+', ' ', 'g') as naslov,
           regexp_replace(left(coalesce(k.autor, ''), 80), '[[:cntrl:]]+', ' ', 'g') as autor
      from public.knjige k
      cross join granice g
     where k.izvor = 'clan' and not k.u_fondu and k.spojena_sa_id is null
       and k.kreirana >= g.od and k.kreirana < g.do_
     order by k.kreirana, k.id
  )
  select jsonb_build_object(
    'dan', p_dan,
    'novo_na_policama', (select count(*) from nove),
    'procitano', (select count(*) from public.polica p join public.clanovi c on c.id = p.clan_id and c.aktivan
                   where p.status = 'procitano' and p.datum_kraja = p_dan),
    'novi_utisci', (select count(*) from public.utisci u cross join granice g
                     where u.vidljivost <> 'samo_ja' and not u.skriven and u.kreiran >= g.od and u.kreiran < g.do_),
    'novi_clanovi', (select count(*) from public.clanovi c cross join granice g
                      where c.aktivan and c.kreiran >= g.od and c.kreiran < g.do_),
    'nove_prijave', (select count(*) from public.prijave r cross join granice g
                      where r.kreirana >= g.od and r.kreirana < g.do_),
    'trazene', coalesce((select jsonb_agg(to_jsonb(t)) from trazene t), '[]'::jsonb),
    'van_fonda_ukupno', (select count(*) from van_fonda),
    'van_fonda', coalesce((select jsonb_agg(to_jsonb(v)) from (select * from van_fonda limit 15) v), '[]'::jsonb)
  );
$fn$;

comment on function public.pregled_dana(date) is
  'Zbirni pregled jednog dana (Europe/Belgrade): samo brojevi i naslovi, ništa što vodi do člana. Samo service_role (api/novosti.js).';

revoke all on function public.pregled_dana(date) from public, anon, authenticated;
grant execute on function public.pregled_dana(date) to service_role;

revoke all on function privatno.polica_kreirano_biu() from public, anon;

notify pgrst, 'reload schema';
