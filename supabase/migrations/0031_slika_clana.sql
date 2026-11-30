-- 0031 — slika na profilu člana.
--
-- Odluka vlasnice (2026-11-29): član sam postavlja svoju sliku, a vide je SAMO on, čitaoci sa kojima je povezan
-- (prihvaćena veza, bez blokade) i bibliotekari (da bi mogli da uklone neprikladnu). Ostali vide inicijale.
--
--   bucket „slike-clanova": NIJE javan (za razliku od „korice"): slika se čita samo preko privremenog potpisanog
--             linka, koji Storage daje samo onome koga politika pušta. Najviše 512 KB, samo jpeg i webp
--             (pregledač pre slanja iseče kvadrat 256 × 256 i izbaci podatke o snimanju, npr. mesto).
--   čitanje:  privatno.vidi_sliku(ime fajla)
--   upis:     samo aktivan član, samo u svoju fasciklu <svoj id>/<ime>.(webp|jpg)
--   brisanje: svoju sliku član; bibliotekar i administrator bilo čiju
--   izmena:   niko (zamena = nov fajl + brisanje starog)
--
-- Putanja se pamti u postojećoj koloni clanovi.avatar_url (nije adresa, nego putanja u bucket-u). Okidač: sebi je
-- postavlja samo sam član, i samo iz svoje fascikle; tuđu sliku niko ne postavlja, a bibliotekar je samo uklanja
-- (null). Pogled moje_veze dobija kolonu „slika" na kraju; popunjena je samo za prihvaćenu vezu bez blokade.
--
-- RLS tabela u šemi public se ne menja. Idempotentna: može da se pusti proizvoljno puta.
--
-- Posle puštanja: notify pgrst, 'reload schema';

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('slike-clanova', 'slike-clanova', false, 524288, array['image/jpeg', 'image/webp'])
on conflict (id) do update
   set public             = false,
       file_size_limit    = excluded.file_size_limit,
       allowed_mime_types = excluded.allowed_mime_types;

-- ─────────────────────────────────────────────────────────────────────────────
-- Pomoćne funkcije
-- ─────────────────────────────────────────────────────────────────────────────

-- Sme li prijavljeni da vidi sliku člana p_clan. SECURITY DEFINER: čita veze i blokade obe strane.
create or replace function privatno.sme_sliku_clana(p_clan uuid)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public
as $fn$
  select p_clan = auth.uid()
      or privatno.je_bibliotekar()
      or (privatno.aktivan_clan()
          and privatno.su_povezani(auth.uid(), p_clan)
          and not privatno.ima_blokade(auth.uid(), p_clan));
$fn$;

-- Isto, po imenu fajla. CASE: ime koje nije u obliku <uuid>/... ne sme ni da se pretvara u uuid.
create or replace function privatno.vidi_sliku(p_ime text)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public
as $fn$
  select case
    when p_ime ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[A-Za-z0-9_-]{1,64}\.(webp|jpg)$'
      then privatno.sme_sliku_clana(split_part(p_ime, '/', 1)::uuid)
    else false
  end;
$fn$;

-- Putanja slike drugog člana za pogled moje_veze (clanovi ne sme da se čita direktno: RLS).
create or replace function privatno.slika_clana(p_clan uuid)
returns text
language sql
stable
security definer
set search_path = pg_catalog, public
as $fn$
  select c.avatar_url from public.clanovi c
   where c.id = p_clan and c.aktivan and privatno.sme_sliku_clana(p_clan);
$fn$;

-- ─────────────────────────────────────────────────────────────────────────────
-- Politike na storage.objects
-- ─────────────────────────────────────────────────────────────────────────────

drop policy if exists slike_clanova_citanje  on storage.objects;
drop policy if exists slike_clanova_upis     on storage.objects;
drop policy if exists slike_clanova_brisanje on storage.objects;

create policy slike_clanova_citanje on storage.objects
  for select to authenticated
  using (bucket_id = 'slike-clanova' and privatno.vidi_sliku(name));

create policy slike_clanova_upis on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'slike-clanova'
    and privatno.aktivan_clan()
    and name ~ ('^' || auth.uid()::text || '/[A-Za-z0-9_-]{1,64}\.(webp|jpg)$')
  );

create policy slike_clanova_brisanje on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'slike-clanova'
    and (split_part(name, '/', 1) = auth.uid()::text or privatno.je_bibliotekar())
  );

-- ─────────────────────────────────────────────────────────────────────────────
-- Okidač: ko sme da upiše clanovi.avatar_url
-- ─────────────────────────────────────────────────────────────────────────────

create or replace function privatno.clanovi_slika_zastita()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $fn$
begin
  if privatno.servisna_uloga() or new.avatar_url is null then
    return new;
  end if;
  if tg_op = 'UPDATE' and new.avatar_url is not distinct from old.avatar_url then
    return new;
  end if;
  if new.id is distinct from auth.uid() then
    raise exception 'Sliku postavlja samo član za sebe' using errcode = '42501';
  end if;
  if new.avatar_url !~ ('^' || new.id::text || '/[A-Za-z0-9_-]{1,64}\.(webp|jpg)$') then
    raise exception 'Neispravna putanja slike' using errcode = '22023';
  end if;
  return new;
end;
$fn$;

drop trigger if exists clanovi_slika_zastita_biu on public.clanovi;
create trigger clanovi_slika_zastita_biu
  before insert or update on public.clanovi
  for each row execute function privatno.clanovi_slika_zastita();

-- ─────────────────────────────────────────────────────────────────────────────
-- moje_veze: ista kao u 0019, sa kolonom „slika" na kraju
-- ─────────────────────────────────────────────────────────────────────────────

create or replace view public.moje_veze
with (security_invoker = true)
as
select
  v.id,
  case when v.pozivalac_id = auth.uid() then v.pozvani_id else v.pozivalac_id end as clan_id,
  case when v.pozivalac_id = auth.uid() then 'poslat' else 'primljen' end as smer,
  v.status,
  v.kreirana,
  v.potvrdjena,
  privatno.javno_ime(case when v.pozivalac_id = auth.uid() then v.pozvani_id else v.pozivalac_id end) as nadimak,
  privatno.slika_clana(case when v.pozivalac_id = auth.uid() then v.pozvani_id else v.pozivalac_id end) as slika
from public.veze v
where (v.pozivalac_id = auth.uid() or v.pozvani_id = auth.uid())
  and not privatno.ima_blokade(v.pozivalac_id, v.pozvani_id);

comment on view public.moje_veze is
  'Samo moje veze i pozivi, sa nadimkom druge strane i (za prihvaćene) putanjom slike. Bez blokiranih. security_invoker: veze_svoje_select važi.';

revoke all on public.moje_veze from public, anon, authenticated;
grant select on public.moje_veze to authenticated;

revoke all on all functions in schema privatno from public, anon;
grant execute on all functions in schema privatno to authenticated, service_role;

notify pgrst, 'reload schema';
