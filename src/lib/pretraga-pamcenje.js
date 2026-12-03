// Pamti ekran pretrage po zapisu u istoriji pregledača (location.key), da „Nazad" sa stranice knjige vrati isti
// spisak i isto mesto na strani. Samo u memoriji: ništa se ne upisuje na uređaj, a osvežavanje stranice sve briše.
// Novi ulazak na pretragu (donji meni, link) ima nov ključ, pa počinje prazan.
const NAJVISE = 20;
const zapisi = new Map();

export function zapamti(kljuc, clanId, stanje) {
  zapisi.delete(kljuc); // poslednje korišćeni ide na kraj
  zapisi.set(kljuc, { clanId, stanje });
  if (zapisi.size > NAJVISE) zapisi.delete(zapisi.keys().next().value);
}

// Samo za istog člana: na deljenom telefonu drugi član ne sme da vidi tuđu pretragu.
export function priseti(kljuc, clanId) {
  const zapis = zapisi.get(kljuc);
  return zapis && zapis.clanId === clanId ? zapis.stanje : null;
}
