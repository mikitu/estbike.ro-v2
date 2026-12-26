import type { ServiceCategoryId } from "./config";

export const serviceCategoryDetails = {
  intretinere: {
    intro: "Pregătește vehiculul pentru următorii kilometri cu o revizie adaptată modelului, rulajului și modului de utilizare.",
    jobs: [
      "Schimb de ulei și înlocuire de filtre, în funcție de model.",
      "Verificarea nivelurilor de lichide și a eventualelor scurgeri.",
      "Verificarea consumabilelor și a punctelor de întreținere prevăzute pentru vehicul.",
    ],
  },
  frane: {
    intro: "Solicită o verificare dacă frânarea s-a schimbat, au apărut zgomote sau se apropie intervalul de întreținere.",
    jobs: [
      "Verificarea uzurii plăcuțelor și discurilor de frână.",
      "Înlocuirea plăcuțelor sau discurilor uzate.",
      "Schimbarea lichidului și aerisirea circuitului, unde este cazul.",
    ],
  },
  suspensie: {
    intro: "Cere o evaluare când apar jocuri, vibrații, pierderi de ulei sau schimbări în comportamentul vehiculului.",
    jobs: [
      "Verificarea furcii, a amortizoarelor și a componentelor de rulare.",
      "Reglaje în funcție de model și de modul de utilizare.",
      "Revizia sau evaluarea opțiunilor de recondiționare a suspensiei.",
    ],
  },
  diagnoza: {
    intro: "Descrie simptomele și condițiile în care apar. Echipa le folosește pentru a stabili ce verificări sunt necesare.",
    jobs: [
      "Verificări pentru zgomote, pierderi de putere sau probleme la pornire.",
      "Citirea erorilor și verificări electrice, în funcție de model.",
      "Reparații mecanice sau electrice în funcție de rezultatul diagnozei.",
    ],
  },
  upgrade: {
    intro: "Spune-ne cum folosești vehiculul și ce vrei să îi adaugi. Echipa poate verifica opțiunile potrivite modelului tău.",
    jobs: [
      "Verificarea compatibilității accesoriilor și kiturilor.",
      "Montaj de protecții și accesorii.",
      "Evaluarea și montajul unui sistem de evacuare compatibil.",
    ],
  },
  sezonier: {
    intro: "Pregătește vehiculul pentru depozitare sau pentru primele ieșiri după o perioadă de pauză.",
    jobs: [
      "Verificări înainte de depozitare, în funcție de vehicul.",
      "Verificarea bateriei, a anvelopelor și a nivelurilor de lichide, unde se aplică.",
      "Verificări la repunerea în circulație după o pauză.",
    ],
  },
} satisfies Record<ServiceCategoryId, { intro: string; jobs: string[] }>;
