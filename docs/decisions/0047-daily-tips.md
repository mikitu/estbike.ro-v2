# 0047 · Publicarea sfaturilor Nea Gică

Implementat local pentru EST-116.

## Context

Homepage-ul și arhiva au nevoie de aceeași sursă pentru sfaturi scurte și de un ID stabil pentru preferințele WEB. Studio editorial gestionează articole cu blocuri, iar sfaturile necesită câmpuri scurte și propriul registru. Fluxul rămâne în domeniul Adventure Hub.

## Decizie

Migrarea 054 creează un registru PostgreSQL cu UUID, univers, temă editorială, titlu și text. Universul reutilizează codurile Showroom și Adventure. Temele pentru sfaturi sunt echipament, întreținere, pilotaj și pregătire. Codurile exprimă clasificare editorială.

KM0 deschide o ciornă, o salvează și o trimite la evaluare. Ciorna trimisă poate fi returnată la editare sau publicată manual. O revizie a unui sfat public rămâne privată până la publicare. Retragerea îl elimină imediat din ambele suprafețe publice. O nouă evaluare poate publica din nou același sfat. ID-ul și data primei publicări se păstrează la corectare sau republicare.

Publicarea adaugă o versiune în registrul instantaneelor și actualizează referința publică în aceeași tranzacție. Operațiile de scriere verifică versiunea sub blocare de rând și scriu în audit fără a copia corpul sfatului. Permisiunile existente Adventure controlează citirea, redactarea și publicarea. Retragerea și publicarea necesită `adventure.publish`.

## Compatibilitate și verificare

Migrarea este aditivă și pornește cu registrul gol. Rolul bazei de date pentru API are nevoie de SELECT, INSERT și UPDATE pe registru și de SELECT și INSERT pe instantanee. Contractele publice și staff se adaugă la OpenAPI. Arhiva WEB de la `/nea-gica` citește proiecția publică paginată, ordonată după prima publicare. Homepage-ul cere un singur rezultat. Publicul primește doar ID-ul, clasificarea, textul și data de publicare.

Testele HTTP folosesc o bază PostgreSQL temporară pe loopback. Ciornele, conturile de test și instantaneele rămân într-o tranzacție anulată după verificare. Procedura și detaliile de operare sunt în [documentația KM0](../km0/daily-tips.md).

## Programarea zilnică · EST-118

Migrarea 055 adaugă ziua de publicare și impune o singură rezervare activă pe dată. Un editor cu `adventure.publish` poate programa un sfat în evaluare sau poate schimba data unei versiuni deja aprobate fără a îi modifica textul sau UUID-ul. Comanda verifică versiunea curentă și respinge datele trecute după calendarul Europe/Bucharest.

API-ul proiectează data programată la miezul nopții, ora României, și ascunde sfatul până atunci. Dacă nu există o programare, folosește prima publicare. Arhiva ordonează descrescător după data efectivă, iar homepage-ul cere `scope=today`. Într-o zi fără sfat public, homepage-ul omite panoul. Nu este necesară o sarcină periodică. Accesul se recalculează la fiecare citire, iar instantaneele aprobate anterior rămân în auditul local.
