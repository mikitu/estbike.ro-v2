# Sfaturi Nea Gică în KM0

Pentru redactare și control editorial, urmează [ghidul Nea Gică](../adventure-hub/daily-tips-authoring.md).

Deschide **Experiență digitală → Sfaturi Nea Gică** sau `/operatiuni/adventure-sfaturi`.

1. Creează o ciornă cu titlu, text, univers și categorie. Titlul acceptă 100 de caractere, iar textul 600.
2. Deschide sfatul, verifică textul salvat și trimite-l la evaluare.
3. Publică din fișă sau alege ziua în **Programează publicarea**. Ambele acțiuni cer drept de publicare. Pentru modificări înainte de aprobare, întoarce fișa în ciornă.
4. Creează o revizie pentru a corecta un sfat public. Publicul continuă să vadă versiunea anterioară până la aprobarea reviziei.
5. Retrage un sfat din homepage și arhivă folosind acțiunea confirmată din fișă.

| Acțiune | Permisiune |
| --- | --- |
| Registru și fișă | `adventure.read` |
| Creare, editare, evaluare, revenire la ciornă și creare de revizie | `adventure.manage` |
| Publicare, programare și retragere | `adventure.publish` |

Registrul oferă căutare după titlu, filtru de stare și paginare. Starea publică și ciorna de lucru apar separat. La conflict de versiune, reîncarcă fișa și verifică modificarea mai recentă. Jurnalul de audit păstrează actorul, data, acțiunea și ID-ul sfatului.

## API și WEB

KM0 folosește `/v1/staff/adventure/daily-tips`, fișa `/{id}` și comanda `/{id}/lifecycle`. Proiecția publică `GET /v1/public/adventure/daily-tips` servește homepage-ul și arhiva Nea Gică de la `/nea-gica`. Comanda `/{id}/schedule` rezervă o zi calendaristică în fusul Europe/Bucharest. Sfatul programat devine vizibil de la miezul nopții. Arhiva ordonează descrescător după data efectivă, iar homepage-ul cere numai sfatul public al zilei curente. O corecție păstrează data și identificatorul.

Migrarea `054_daily_tips.sql` nu adaugă sfaturi. Pentru testul de integrare, folosește o bază temporară locală cu nume de forma `daily_tips_qa_<timestamp>_local`, aplică migrațiile și rulează din `apps/api`, după build:

```sh
DAILY_TIPS_TEST_DATABASE_URL=postgresql://127.0.0.1:5432/daily_tips_qa_123_local \
  node --test test/daily-tips.test.cjs
```

Testul pornește API-ul pe loopback și anulează tranzacția după verificare. Baza de lucru și producția rămân în afara testului.

## Validare locală

Chromium a verificat navigarea KM0, crearea și editarea ciornei, evaluarea, publicarea în tranzacția de test, legătura din homepage spre arhivă, confidențialitatea reviziei, indicatorul pentru un ID nou și retragerea. Au trecut build-urile API, KM0 și WEB, verificările TypeScript și lint pe surse. Suita API locală a trecut 76 de teste, cu 6 teste opționale sărite.

Migrarea 054 a fost aplicată în `km0_demo_local`. Registrul și instantaneele de publicare sunt goale după verificare.
