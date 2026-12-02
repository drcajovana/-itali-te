import { Navigate, Route, Routes } from "react-router-dom";
import AuthProvider from "./components/AuthProvider.jsx";
import PovratakNaVrh from "./components/PovratakNaVrh.jsx";
import BanerInstalacije from "./components/BanerInstalacije.jsx";
import TrakeLjuske from "./components/TrakeLjuske.jsx";
import RutaZaBibliotekare from "./components/RutaZaBibliotekare.jsx";
import ZasticenaRuta from "./components/ZasticenaRuta.jsx";
import BibliotekarClanovi from "./pages/BibliotekarClanovi.jsx";
import BibliotekarKnjige from "./pages/BibliotekarKnjige.jsx";
import BibliotekarNabavka from "./pages/BibliotekarNabavka.jsx";
import BibliotekarPocetna from "./pages/BibliotekarPocetna.jsx";
import BibliotekarPrijave from "./pages/BibliotekarPrijave.jsx";
import BibliotekarUnos from "./pages/BibliotekarUnos.jsx";
import BibliotekarUtisak from "./pages/BibliotekarUtisak.jsx";
import Knjiga from "./pages/Knjiga.jsx";
import Citaoci from "./pages/Citaoci.jsx";
import CitalacProfil from "./pages/CitalacProfil.jsx";
import Pocetna from "./pages/Pocetna.jsx";
import Prijava from "./pages/Prijava.jsx";
import Pravila from "./pages/Pravila.jsx";
import Pretraga from "./pages/Pretraga.jsx";
import Profil from "./pages/Profil.jsx";
import Uputstvo from "./pages/Uputstvo.jsx";

export default function App() {
  return (
    <AuthProvider>
      <PovratakNaVrh />
      <TrakeLjuske />
      <BanerInstalacije />
      <Routes>
        <Route path="/prijava" element={<Prijava />} />
        <Route path="/pravila" element={<Pravila />} />
        <Route path="/uputstvo" element={<Uputstvo />} />
        <Route element={<ZasticenaRuta />}>
          <Route path="/" element={<Pocetna />} />
          <Route path="/pretraga" element={<Pretraga />} />
          <Route path="/knjiga/:id" element={<Knjiga />} />
          <Route path="/citaoci" element={<Citaoci />} />
          <Route path="/citaoci/:id" element={<CitalacProfil />} />
          <Route path="/profil" element={<Profil />} />
          <Route element={<RutaZaBibliotekare />}>
            <Route path="/bibliotekar" element={<BibliotekarPocetna />} />
            <Route path="/bibliotekar/unos" element={<BibliotekarUnos />} />
            <Route path="/bibliotekar/clanovi" element={<BibliotekarClanovi />} />
            <Route path="/bibliotekar/nabavka" element={<BibliotekarNabavka />} />
            <Route path="/bibliotekar/knjige" element={<BibliotekarKnjige />} />
            <Route path="/bibliotekar/prijave" element={<BibliotekarPrijave />} />
            <Route path="/bibliotekar/utisak" element={<BibliotekarUtisak />} />
          </Route>
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AuthProvider>
  );
}
