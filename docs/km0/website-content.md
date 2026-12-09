# Website și CMS în KM0

[Website și CMS](http://127.0.0.1:3013/operatiuni/cms) pornește de la cele 41 de rute Next.js din `apps/web/app`, inclusiv șabloanele dinamice. Testul de acoperire detectează orice rută adăugată, eliminată sau mapată de două ori. Registrul este în `apps/km0/lib/website-pages.ts`. Antetul, subsolul, campaniile și biblioteca media au intrări partajate. Linkurile către site pleacă de la `ESTBIKE_SITE_BASE_URL`, implicit `http://localhost:3002`.

În mediu local, paginile citesc conținutul asociat adresei din `GET /v1/public/website/page`. Pentru paginile dinamice, operatorul introduce adresa concretă. KM0 afișează textele sub secțiuni cu nume editoriale, iar operațiile de catalog, showroom și service deschid modulele lor. Colecțiile tehnice de bootstrap rămân în API pentru dezvoltare.

## Dependențe pentru editarea conținutului

- Listarea și citirea documentelor editoriale după cheie de pagină și, pentru șabloane, identificator de resursă. Rutele au nevoie de o regulă clară de asociere cu documentul, inclusiv identificatori stabili pentru secțiuni.
- Tipuri de secțiuni și definiții de câmp aprobate pentru texte, SEO, media, linkuri, selecții canonice, ordine și vizibilitate. Extrasele `cms-source` sunt inventar de referință.
- Salvarea ciornei cu o versiune așteptată, validare pe câmpuri și conflict 409. Acțiuni distincte pentru publicare, retragere și restaurare din istoric, cu permisiuni server-side și audit.
- Aceeași referință pentru citirea versiunii publicate din site. Paginile de cont, checkout și My Garage gestionează aici doar conținutul editorial al interfeței. Datele individuale rămân în API-urile clientului, comenzilor, atelierului și loialității.
- Pentru catalog și showroom rămân necesare operațiile de actualizare a înregistrărilor deja existente. KM0 folosește fișele canonice și permisiunile API deja cunoscute.

Aplicarea metadatelor produsului, Open Graph, robots, canonical, sitemap și redirecționări este descrisă în [integrarea WEB pentru SEO și publicare](product-seo-publishing.md#integrare-pentru-aplicația-web).
