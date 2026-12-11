# Fotografii de produs

NestJS deține bucketul, cheia, dreptul de încărcare, metadatele și asocierile. Browserul primește un formular S3 semnat pentru o singură cheie temporară și o dimensiune exactă. Metadatele persistente identifică obiectul prin bucket și cheie.

```mermaid
flowchart TD
  K[KM0] -->|Solicită autorizare| A[NestJS]
  A -->|Verifică operatorul, produsul și versiunea| DB[(PostgreSQL)]
  A -->|Formular semnat pentru 5 minute| K
  K -->|POST multipart, prefix pending| S[(LocalStack sau AWS S3 privat)]
  K -->|Confirmă încărcarea| A
  A -->|Citește și validează octeții, scrie cheia finală| S
  A -->|Checksum, dimensiuni, asociere, audit| DB
  W[Magazin public] -->|Solicită fotografie asociată unui produs vizibil| A
  A -->|Citește obiectul verificat| S
```

## Dezvoltare locală

Din rădăcina proiectului rulează `docker compose -p estbike -f infrastructure/local/compose.yaml up -d`. Simulatorul dedicat ascultă pe `127.0.0.1:4567`. Scriptul de inițializare creează `estbike-media-dev`, configurează CORS pentru KM0 pe porturile 3001 și 3013 și expiră obiectele `pending/` după o zi. API-ul rulează pe gazdă. SDK-ul și browserul folosesc același endpoint. Dacă API-ul rulează într-un container, configurează un nume rezolvabil din ambele medii înainte de semnare.

| Variabilă server API | Valoare locală |
|---|---|
| AWS_REGION | eu-central-1 |
| AWS_S3_BUCKET | estbike-media-dev |
| AWS_ENDPOINT_URL | http://127.0.0.1:4567 |
| AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY | test, exclusiv pentru simulator |

API-ul activează path-style pentru endpointul local. Pentru vizualizarea fotografiilor deja livrate de magazin, KM0 folosește `ESTBIKE_SITE_BASE_URL` (local, portul 3002). Magazinul folosește `ESTBIKE_API_BASE_URL`; instanța comună pentru această verificare este pe 3008.

## Upload și livrare

1. `POST /v1/staff/products/{id}/uploads` verifică `products.manage`, versiunea, dimensiunea și tipul declarat. Returnează `uploadId`, `url` și `fields`.
2. Browserul trimite direct fișierul și afișează progresul în octeți. Limita este de 8 MiB pe imagine.
3. `POST /v1/staff/products/{id}/uploads/complete` verifică asocierea cu operatorul și produsul. API-ul validează lungimea, formatul JPEG/PNG/WebP, decodarea, dimensiunile și limita de 32 megapixeli. Scrie chiar octeții validați la o cheie finală care include SHA-256.
4. Baza păstrează dimensiunile, MIME, bytes, checksum, nume original, autor, dată, bucket și cheie. Manifestul produsului păstrează ordinea, rolul, culorile, textul alternativ și legenda. Prima imagine cu rol de fotografie de produs este cea principală.
5. KM0 livrează imaginile verificate prin ruta staff autentificată. Magazinul folosește `/assets/managed/{id}` și ruta publică a API-ului. La fiecare cerere, API-ul verifică vizibilitatea și asocierea curentă. O imagine poate servi mai multe mărimi ale aceleiași culori.

## AWS S3 în producție

SDK-ul folosește regiunea, bucketul privat și credențialele rolului IAM al API-ului. Endpointul simulatorului este respins în producție. Setează CORS pentru originea HTTPS a KM0 și POST. Rolul are nevoie de citire și scriere numai pe prefixurile `pending/` și `products/` ale bucketului aprobat. Configurează Block Public Access, criptare, politica de expirare pentru staging și backup conform politicii de infrastructură. Livrarea publică trece prin API și poate fi integrată ulterior cu un CDN cu controlul vizibilității. Autentificarea staff în producție și provizionarea AWS sunt dependențe separate.

## Importul originalelor

Comanda API `node scripts/product-media-import.cjs inventory <product-uuid>` se rulează din `apps/api`, după build, cu `ENVIRONMENT=development` și `DATABASE_URL` pentru baza locală. Inventarul este read-only. Calculează dimensiunile și SHA-256 pentru fiecare original din `apps/web/public/assets`.

Modul `apply` este rezervat importului coordonat cu responsabilul API. Cere simulatorul EST BIKE local și o sesiune activă cu `products.manage` în variabila server `KM0_DEV_STAFF_TOKEN`. Verifică checksumul după citirea obiectului din bucket, păstrează ordinea și rolurile, apoi comite toate asocierile într-o singură tranzacție. La o reluare folosește aceleași chei pentru aceiași octeți și sare peste asocierile deja migrate. Pentru Airoh a fost rulat inventarul. Originalele sunt încă servite de magazin.

Eliminarea din galerie actualizează asocierea. Obiectul rămâne disponibil pentru audit și recuperare. Pentru o curățare fizică ulterioară, inventariază metadatele și obiectele finale fără referințe în toate manifestele, verifică din nou referințele după perioada de retenție și aprobă separat lista de ștergeri. Simulatorul comunitar din această configurație este pentru teste locale; recrearea lui poate pierde obiectele de test.


## Galeria din fișa produsului

Galeriile folosesc rolurile fotografie de produs, fotografie de culoare și banner de descriere. Poți filtra după rol, culoare, text sau lipsa descrierii alternative. Navigarea prin fotografii păstrează imaginea principală salvată până la confirmarea explicită a unei schimbări. Modificarea ordinii, editarea metadatelor și eliminarea mai multor asocieri actualizează manifestul cu versiunea produsului.

Politica de încărcare ajunge la KM0 prin `uploadPolicy`. Adăugarea afișează per fișier progresul, validarea și reîncercarea. Pentru înlocuire, autorizarea primește `replaceSrc`. API-ul verifică asocierea la autorizare și din nou la confirmare, înlocuiește referința în aceeași poziție și păstrează rolul, culorile, legenda și textul alternativ. Fișierul vechi este păstrat în stocarea privată pentru audit. Relațiile dedicate unui SKU și politica de ștergere fizică sunt în registrul de dependențe.

În KM0 de producție, imaginile demonstrative din Showroom folosesc căile relative deja asociate fișelor și sunt livrate prin sesiunea staff. API-ul citește obiectul din prefixul privat `assets/` cu acces IAM doar pentru citire. Logo-urile și fotografiile încărcate în fișe păstrează prioritatea și ruta media existentă. Mediul local de dezvoltare poate servi imaginile statice din aplicația WEB locală.
