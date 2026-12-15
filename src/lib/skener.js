// Skeniranje bar-koda knjige kamerom: koristi se ugrađeni BarcodeDetector pregledača (bez nove biblioteke). Slika ne napušta uređaj
// i ne čuva se; čita se samo broj sa bar-koda. Gde pregledač nema BarcodeDetector (npr. mnogi iPhone-i i računari), ništa se ne nudi,
// a unos ISBN-a rukom ostaje kao i do sada. Logika (šta je ISBN, koja je greška) je u skener-logika.js.

// Da li uređaj može da skenira: bezbedan kontekst (HTTPS), kamera i detektor za EAN-13.
export async function podrzanSkener() {
  try {
    if (typeof window === "undefined" || !window.isSecureContext || !("BarcodeDetector" in window) || !navigator.mediaDevices?.getUserMedia) return false;
    return (await window.BarcodeDetector.getSupportedFormats()).includes("ean_13");
  } catch {
    return false;
  }
}

// ISBN-13 je u bar-kodu knjige zapisan kao EAN-13.
export const napraviDetektor = () => new window.BarcodeDetector({ formats: ["ean_13"] });

// Zadnja kamera ako je ima (na telefonu), inače bilo koja; bez zvuka.
export const otvoriKameru = () => navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
