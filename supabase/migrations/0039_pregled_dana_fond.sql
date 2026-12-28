-- 0039: dnevni pregled (0038) kaže i koliko je novih knjiga na policama iz fonda, a koliko nije.
--
-- public.pregled_dana dobija dva broja: novo_iz_fonda i novo_van_fonda (zbir je novo_na_policama). Ostalo je isto kao u 0038: samo brojevi i
-- naslovi, ništa što vodi do člana, samo service_role. Sličnost sa knjigama iz fonda računa aplikacija (src/lib/provera-fonda.js), ne baza.
--
-- Nema novih tabela, kolona ni politika. Idempotentna. 0001 do 0038 se ne menjaju.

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
    select p.knjiga_id, p.clan_id, k.u_fondu
      from public.polica p
      join public.knjige k on k.id = p.knjiga_id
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
    'novo_iz_fonda', (select count(*) from nove where u_fondu),
    'novo_van_fonda', (select count(*) from nove where not u_fondu),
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

notify pgrst, 'reload schema';
