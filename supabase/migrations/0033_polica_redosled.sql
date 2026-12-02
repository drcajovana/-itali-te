-- 0033 — polica: čitalac sam određuje redosled knjiga.
--
--   redosled   mesto knjige među knjigama ISTOG stanja (Čitam, Pročitano, Želim): 1, 2, 3…; null = čitalac ga nije određivao
--
-- Aplikacija prikazuje prvo knjige bez redosleda (nove, najnovije gore), pa one sa redosledom po broju. Kad čitalac prevuče knjigu,
-- upisuje se redosled cele grupe (1..n). Kolona je na polici, pa važe iste politike i prava kao za ceo red (0003): menja je samo vlasnik,
-- vide je ko i dosad vidi policu. Nema novih tabela ni politika.
--
-- Kad knjiga promeni stanje (npr. iz „Čitam" u „Pročitano"), redosled iz stare grupe nema smisla u novoj: okidač ga vraća na null, osim
-- ako ga isti upis izričito postavlja. Okidač je SECURITY INVOKER i ne čita ništa osim samog reda.
--
-- Idempotentna. Ovo je NOVA migracija: 0001 do 0032 se ne menjaju.

alter table public.polica add column if not exists redosled integer;

alter table public.polica drop constraint if exists polica_redosled_chk;
alter table public.polica add constraint polica_redosled_chk check (redosled is null or redosled between 1 and 100000);

comment on column public.polica.redosled is 'Mesto knjige među knjigama istog stanja na polici čitaoca; null = nije određivano.';

create or replace function privatno.polica_redosled_bu()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $fn$
begin
  if new.status is distinct from old.status and new.redosled is not distinct from old.redosled then
    new.redosled := null;
  end if;
  return new;
end;
$fn$;

drop trigger if exists polica_redosled_bu on public.polica;
create trigger polica_redosled_bu
  before update on public.polica
  for each row execute function privatno.polica_redosled_bu();

-- Nove funkcije u `privatno` inače može da pozove svako.
revoke all on all functions in schema privatno from public, anon;
grant execute on all functions in schema privatno to authenticated, service_role;

notify pgrst, 'reload schema';
