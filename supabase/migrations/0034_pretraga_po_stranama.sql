-- 0034: pretraga po stranama („Прикажи још").
-- trazi_knjige dobija treći argument preskoci (koliko prvih rezultata da preskoči). Uslov pretrage, redosled i prava su isti kao u 0010,
-- uz dodatni k.id na kraju redosleda da se knjige istog naslova ne ponavljaju između strana. Nema novih politika. Idempotentna.

-- Stara funkcija sa dva argumenta mora da se ukloni: uz podrazumevane vrednosti poziv sa dva argumenta bio bi dvosmislen.
-- Aplikacija koja zove samo upit i najvise radi i sa novom funkcijom.
drop function if exists public.trazi_knjige(text, integer);

create or replace function public.trazi_knjige(upit text, najvise integer default 20, preskoci integer default 0)
returns table (
  id             uuid,
  naslov         text,
  autor          text,
  izdavac        text,
  godina         smallint,
  isbn           text,
  korice_url     text,
  korice_izvor   text,
  u_fondu        boolean,
  broj_primeraka integer,
  broj_slobodnih integer
)
language sql
stable
set search_path = public, pg_temp
as $fn$
  with ulaz as (
    select
      -- (btrim posle zamene: upit od samih džokera mora da postane prazan, ne da
      -- ostane niz razmaka koji prođe proveru dužine i vrati sve knjige)
      btrim(translate(privatno.norm_tekst(btrim(coalesce(upit, ''))), '%_', '  ')) as tekst,
      -- „978-86-521-2603-3", „9788652126033" i ispravan ISBN-10 su isti ISBN; NULL ako upit nije ISBN
      privatno.isbn13(coalesce(upit, '')) as isbn
  ),
  reci as (
    select r
      from ulaz, string_to_table(ulaz.tekst, ' ') as r
     where r <> ''
  )
  select k.id, k.naslov, k.autor, k.izdavac, k.godina, k.isbn,
         k.korice_url, k.korice_izvor, k.u_fondu, k.broj_primeraka, k.broj_slobodnih
    from public.knjige k, ulaz
   where k.spojena_sa_id is null           -- spojeni duplikati se ne prikazuju
     and length(ulaz.tekst) >= 2
     and (
           (ulaz.isbn is not null and k.isbn = ulaz.isbn)
        or
           -- svaka reč iz upita mora da stoji u naslovu ili autoru
           not exists (
             select 1 from reci
              where privatno.norm_tekst(coalesce(k.naslov, '') || ' ' || coalesce(k.autor, ''))
                    not like '%' || reci.r || '%'
           )
         )
   order by k.u_fondu desc,                                              -- naše knjige prvo
            (privatno.norm_tekst(k.naslov) like ulaz.tekst || '%') desc, -- pa one koje počinju upitom
            k.naslov,
            k.id                                                         -- isti redosled na svakoj strani
   limit least(greatest(coalesce(najvise, 20), 1), 50)
  offset greatest(coalesce(preskoci, 0), 0);
$fn$;

comment on function public.trazi_knjige(text, integer, integer) is
  'Pretraga knjiga po naslovu, autoru ili ISBN-u, po stranama; ćirilica i latinica daju iste rezultate.';

revoke all on function public.trazi_knjige(text, integer, integer) from public, anon;
grant execute on function public.trazi_knjige(text, integer, integer) to authenticated;

notify pgrst, 'reload schema';
