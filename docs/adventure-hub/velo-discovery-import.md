# Importul colecției VELO

[Manifestul versiunii 1](../../apps/api/scripts/adventure-discovery/velo-v1.cjs) pornește cu 16 idei de tură, 6 experiențe editoriale și 17 destinații geografice. Imaginile ilustrative sunt în [biblioteca VELO](../../apps/web/public/assets/adventure/velo) și primesc referințe canonice în registrul media Adventure.

Urmează [fluxul de import canonic](content-import.md) pentru inventar, previzualizare și aprobare. Pentru colecția existentă, folosește simularea pentru a confirma identitățile și relațiile fără scriere. Aplică importul doar în mediul autorizat pentru revizia aprobată.

## Rulare locală

Din `apps/api`, compilează API-ul și folosește o conexiune cu drepturi de scriere în `km0_demo_local` pe serverul PostgreSQL local. Dacă baza are mai mulți administratori activi, poți selecta actorul din audit prin `ADVENTURE_IMPORT_ACTOR`. Configurația de dezvoltare încarcă `DATABASE_URL` din `.env` sau din mediu.

```sh
npm run build
npm run migrate
node --env-file=.env scripts/adventure-discovery/import-velo.cjs --dry-run
```

După aprobarea proprietarului pentru aplicarea locală, folosește același manifest și aceeași bază verificate la simulare.

```sh
node --env-file=.env scripts/adventure-discovery/import-velo.cjs --apply
```

Simularea este modul implicit și verifică manifestul cu schema API, identitățile, fișierele media și relațiile canonice. Raportul marchează separat relațiile nerezolvate și erorile care blochează importul. Aplicarea scrie tranzacțional. Reluarea păstrează UUID-urile, configurația salvată în KM0, reviziile și editările existente. Operatorii pot completa ulterior legăturile lipsă din KM0.

## Rulare în AWS

Construiește [imaginea importatorului](../../infrastructure/aws-trial/Dockerfile.velo-import) peste digestul imaginii API care include migrațiile colecției. Rulează importatorul într-un task ECS dedicat după migrarea bazei. Folosește aceeași rețea privată, același rol de task și aceeași configurație RDS și S3 ca API-ul țintă. Imaginea citește fișierele din `/app/velo-assets`. Taskul implicit face o simulare.

```sh
docker build -f infrastructure/aws-trial/Dockerfile.velo-import --build-arg API_IMAGE="$VELO_API_IMAGE" -t estbike-velo-import .
node scripts/adventure-discovery/import-velo.cjs --aws --dry-run
node scripts/adventure-discovery/import-velo.cjs --aws --apply
```

- `ENVIRONMENT` și `NODE_ENV` au valoarea `production`. Setează `ADVENTURE_IMPORT_DATABASE` explicit la aceeași valoare ca `DATABASE_NAME`. Conexiunea folosește `DATABASE_SECRET_ID` și `DATABASE_SSL_CA_FILE`.
- Setează `ADVENTURE_IMPORT_TASK_FAMILY` la familia taskului dedicat, `ADVENTURE_IMPORT_TARGET` la `staging` pentru simulare sau `production` pentru simulare și aplicare. Atribuie auditul unui administrator activ prin `ADVENTURE_IMPORT_ACTOR_ID`.
- Simularea rulează tranzacția PostgreSQL în mod read-only, validează identitatea taskului, setările de stocare și relațiile din baza țintă. Raportează ghidurile publicate canonice și tratează variantele demonstrative drept relații lipsă. Relațiile opționale lipsă rămân disponibile pentru completare ulterioară în KM0.
- Aplicarea trimite imaginile pentru fișele create în bucketul privat deja configurat. Cheile sunt versionate sub `adventure/velo-discovery/`, iar o cheie existentă este acceptată după verificarea conținutului. Dacă o tranzacție eșuează după încărcare, reluarea poate reutiliza obiectele identice rămase în bucket.

## Verificarea versiunii 1

Pe baza locală, simularea a validat toate cele 28 de fișiere WebP. Importul a păstrat 66 de legături între fișele de conținut, 44 de legături la lecturile individuale și cele 5 lecturi ale paginii de descoperire. Reluarea a găsit 39 de fișe neschimbate și nu a modificat conținutul, media, articolele, configurația, legăturile sau jurnalul de audit.

Articolele canonice existente sunt în registrul editorial local. API-ul le livrează prin configurația de dezvoltare. La momentul importului lipseau din baza locală categoriile canonice de căști de ciclism și lumini de bicicletă, precum și sfaturile VELO deja publicate. Considerațiile de echipament sunt disponibile în corpurile editoriale.

Intervalele de distanță și durată sunt bugete de planificare. Marcajele indică localități, iar fișele au câmpuri pentru repere și etape propuse. Toate cele 22 de concepte apar în registrul de descoperire. Registrul operațional rămâne rezervat traseelor documentate și experiențelor cu organizator eligibil.
