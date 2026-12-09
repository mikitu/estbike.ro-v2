# SEO și publicare

Fișa citește `seo` și `publication` din `GET /v1/staff/products/{id}/workspace` cu `products.read`. Salvarea secțiunii `seo` cere `products.manage` și versiunea produsului. Actualizarea poate întoarce HTTP 400 pentru câmpuri invalide sau HTTP 409 pentru conflicte de versiune și URL.

## Generare și URL

- Titlul automat folosește numele produsului urmat de „| EST BIKE”. Descrierea automată folosește descrierea scurtă existentă și, în lipsa ei, descrierea de catalog. Câmpurile personalizate sunt independente. Resetarea unui câmp salvează `null` și folosește din nou valoarea generată.
- Titlul și descrierea de distribuire preiau implicit valorile SEO efective. Imaginea folosește implicit fotografia principală. Operatorul poate selecta o imagine din galeria produsului. Înlocuirea imaginii în galerie păstrează asocierea socială, iar eliminarea ei reactivează alegerea automată.
- Identificatorul se generează la creare și rămâne stabil la redenumire. O ciornă canonică fără publicare anterioară permite o schimbare explicită, validată de API pentru format, unicitate și coliziune cu rutele configurate. Produsele demo și produsele publicate sau retrase își păstrează URL-ul. Redirecturile permanente și override-ul canonical așteaptă un registru de adrese aprobat.
- Adresa canonical propusă derivă din `ESTBIKE_PUBLIC_SITE_ORIGIN` (implicit `https://estbike.ro`) și `/produse/{slug}`. Linkul local al paginii demo folosește configurația separată `ESTBIKE_SITE_BASE_URL`. Previzualizările desktop, mobil și social folosesc configurația salvată sau ciorna aflată în editare.
- Importurile de furnizor trebuie să actualizeze câmpurile canonice pe care le dețin și să păstreze personalizările SEO și URL-urile deja alocate. Șabloanele pe categorie și configurarea lor în CMS sunt în așteptare.

## Publicarea din KM0

`POST /v1/staff/products/{id}/publish` și `POST /v1/staff/products/{id}/unpublish` folosesc `products.publish`. Corpul poate include `expectedVersion`, transmis de dialogul KM0. Publicarea cere cel puțin un SKU. Lungimile editoriale, media, distribuirea și preferința de indexare au rol informativ. Salvarea SEO este o operație separată.

Cataloagele API folosesc trei stări determinate de datele de publicare, Ciornă, Publicat și Retras. Retragerea păstrează SKU-urile, imaginile și relațiile și scoate produsele canonice din catalogul API public. La publicare se păstrează data primei apariții. Istoricul afișează ultimele cinci schimbări cu operatorul și ora. Consultarea istoricului cere `products.manage`. Programarea, aprobarea și arhivarea necesită operații separate. Produsele demonstrative se gestionează numai când mediul de dezvoltare permite conținut demo.

## Integrare pentru aplicația WEB

1. Consumă proiecția canonicală a produsului și configurația de SEO din NestJS. În Next.js, aplică titlul, descrierea, canonical, robots și Open Graph prin sistemul de metadata. Folosește URL-ul public al imaginii selectate și regula de vizibilitate a galeriei.
2. Aplică vizibilitatea catalogului public pentru paginile de produs. Pentru demo, staging, ciorne și retrageri, folosește o politică care previne indexarea accidentală. Un toggle în KM0 înregistrează preferința. Afișarea metadatelor pe WEB și starea efectivă la motorul de căutare se confirmă separat.
3. Generează sitemap-ul din produsele canonice publicate, eligibile și vizibile. Disponibilitatea în stoc rămâne o informație separată. Confirmarea includerii în sitemap și inspecția Search Console necesită surse verificabile. Search Console poate furniza ulterior starea, data inspecției și metricile de căutare.
4. Leagă schimbările de URL pentru paginile consacrate de un redirect permanent validat în registrul comun. Verifică unicitatea sursei și evită buclele.
5. Derivă datele structurate Product și Offer din informațiile publice aprobate despre produs, preț, stoc, marcă, identificatori și variante. Exclude agregatele și recenziile demonstrative din datele structurate de producție.
