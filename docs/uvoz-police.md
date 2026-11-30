# Uvoz police iz COBISS dnevnika pozajmica (scripts/uvezi-policu.mjs)

Za člana koji želi da knjige koje je pozajmljivao vidi na svojoj polici. Radi se **samo na zahtev tog člana**.

```bash
npm run admin:uvezi-policu -- --dnevnik="C:\Users\PC\Downloads\export.xlsx" --izbor=uvoz/moja-polica-za-pregled.csv          # probno
npm run admin:uvezi-policu -- --dnevnik=... --izbor=... --upisi                                                              # upis
```

- **Nalog** je onaj čiji je broj kartice u dnevniku; ne zadaje se ručno. Dnevnik sa dva broja kartice se odbija.
- **Izbor**: CSV sa prvom kolonom „citala (da/ne)" i kolonom „COBISS ID". Bez `--izbor` uzimaju se knjige nošene kući.
- **Poklapanje**: COBISS ID preko CSV-ova uvoza fonda (`uvoz/`, `uvoz/zanrovi/`), inače naslov i prezime autora, samo kad je kandidat jedan.
  Knjiga koje nema u bazi se prvo uveze kao deo fonda (`admin:cobiss-csv`, `admin:uvezi-fond`), pa se skripta pusti ponovo.
- **Upis**: `procitano`, **bez datuma čitanja** (ni početak ni kraj). Što je već na polici se ne menja. `izmenjeno` je ista oznaka za sve uvezene
  (2000-01-01), pa stoje ispod knjiga koje je član sam označio; datum pozajmice se nigde ne čuva.
- Knjiga koju član posle uvoza ukloni sa police vraća se pri sledećem `--upisi`, osim ako se u spisku označi sa „ne".
- Dnevnik i spisak su lični podaci: ne idu na GitHub (`uvoz/` je van gita).
- Policu vide član, povezani članovi i bibliotekari (politike iz 0003); to se ovim ne menja.
