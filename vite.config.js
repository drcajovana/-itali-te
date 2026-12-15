import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { VitePWA } from "vite-plugin-pwa";
import { tekst } from "./src/lib/tekst.js";
import { ocrDatoteke } from "./scripts/vite-ocr-plugin.mjs";

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    ocrDatoteke(), // datoteke za čitanje teksta sa slike, na našem sajtu (/ocr/); vidi scripts/vite-ocr-plugin.mjs
    {
      // Naslov stranice i opis za pregled linka dolaze iz src/lib/tekst.js, ne iz index.html.
      name: "tekst-u-html",
      transformIndexHtml: (html) =>
        html.replaceAll("%NAZIV%", tekst.aplikacija.naziv).replaceAll("%OPIS%", tekst.aplikacija.opis),
    },
    VitePWA({
      // „prompt": nova verzija čeka dok korisnik ne dodirne dugme na traci (src/lib/pwa.js), umesto da se
      // tiho primeni ili da zastareli keš ostane neprimetan.
      registerType: "prompt",
      manifest: {
        name: tekst.aplikacija.naziv,
        short_name: tekst.aplikacija.naziv,
        description: tekst.aplikacija.opis,
        lang: tekst.aplikacija.jezik,
        id: "/",
        start_url: "/",
        scope: "/",
        display: "standalone",
        orientation: "portrait",
        // Ekran učitavanja na telefonu: ceo bordo, kao pozadina ikone, da se ne mešaju bež i bordo.
        background_color: "#4d0000",
        theme_color: "#4d0000", // traka statusa na ekranu učitavanja; u samoj aplikaciji važi bež iz index.html
        icons: [
          { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
          { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
          { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
      },
      workbox: {
        // Plan, tačka 4: Service Worker NIKAD ne presreće POST zahteve.
        // Ljuska (html, js, css, slike, fontovi) se čuva pri instalaciji, pa se aplikacija pokreće bez mreže; ekrani
        // koji traže podatke tada pokazuju poruku o vezi (TrakeLjuske i greške ekrana). Nikakvog runtimeCaching-a
        // nema: Supabase i /api pozivi uvek idu na mrežu, a POST ne hvata nijedna ruta.
        globPatterns: ["**/*.{js,css,html,svg,png,woff2,webmanifest}"],
        // og.png: slika za pregled linka (čitaju je samo druge aplikacije); ocr/**: teške datoteke za čitanje teksta sa slike, preuzimaju se tek na zahtev
        globIgnores: ["og.png", "ocr/**"],
        navigateFallback: "/index.html",
        navigateFallbackDenylist: [/^\/api\//],
        runtimeCaching: [],
        cleanupOutdatedCaches: true,
      },
    }),
  ],
});
