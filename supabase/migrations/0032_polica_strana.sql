-- 0032 — polica: strana na kojoj je čitalac stao i broj strana NJEGOVOG izdanja.
--
-- Do sada se napredak beležio samo u procentima (0017). Čitalac sada klizačem ili brojem bira stranu; aplikacija iz nje računa procenat i
-- i dalje ga čuva u `napredak` (početni ekran i profil čitaoca ga čitaju kao i dosad).
--
--   strana         strana na kojoj je stao (0 = nije počeo); null = nije upisana
--   ukupno_strana  koliko strana ima knjiga koju čita; upisuje ga čitalac, na svojoj polici (katalog se ne menja)
--
-- Kolone su na polici, pa važe iste politike i prava kao za ceo red (0003): menja ih samo vlasnik, vide ih ko i dosad vidi policu.
-- Nema novih tabela ni politika. Idempotentna. Ovo je NOVA migracija: 0001 do 0031 se ne menjaju.

alter table public.polica add column if not exists strana smallint;
alter table public.polica add column if not exists ukupno_strana smallint;

alter table public.polica drop constraint if exists polica_ukupno_strana_chk;
alter table public.polica add constraint polica_ukupno_strana_chk check (ukupno_strana is null or ukupno_strana between 1 and 10000);

alter table public.polica drop constraint if exists polica_strana_chk;
alter table public.polica add constraint polica_strana_chk
  check (strana is null or (strana between 0 and 10000 and (ukupno_strana is null or strana <= ukupno_strana)));

comment on column public.polica.strana is 'Strana na kojoj je čitalac stao; procenat se čuva u napredak.';
comment on column public.polica.ukupno_strana is 'Broj strana izdanja koje čitalac čita (upisuje ga sam).';

notify pgrst, 'reload schema';
