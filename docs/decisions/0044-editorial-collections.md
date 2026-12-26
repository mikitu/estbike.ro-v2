# 0044 · Colecții geografice și comparații editoriale

Implementat local pentru EST-92. Acceptarea vizuală și publicarea reală rămân separate.

## Problemă

Articolele aveau chei de import și URL-uri stabile. Copierea datelor între lista numerotată, comparație și hartă ar permite ordini divergente, acces neconfirmat sau valori din altă configurație. Același risc există pentru modele și recomandări.

## Decizie

Contractul editorial v1 păstrează documentele existente și adaugă opțiuni de prezentare. NestJS rezolvă referințele și validează publicarea. WEB și previzualizarea KM0 folosesc același articol. Studio generează controalele din schema publicată. Clientul folosește contractul regenerat în packages/contracts/api.d.ts.

O colecție conține identificatori de element stabili și referințe unice. Elementele vizibile determină numerotarea, rândurile, marcajele și lista din Adventure Map. Adresa transmite slugul și universul. Coordonatele vin din registrul Adventure. O destinație oferă context geografic. Pentru trasee sunt necesare versiunea aprobată, universul corespunzător și verificarea curentă a accesului. Filtrul editorial poate restrânge activitatea unui traseu. Nu poate acorda acces. Versiunile sintetice nu sunt eligibile. Rezolvarea dinamică elimină datele retrase fără a rescrie reviziile.

Vehicle Review selectează câmpuri din configurația Showroom. Datele tehnice ale variantelor locale de referință nu creează oferte. Buying Guide poate genera comparația, rezumatul și exemplele din carduri. WEB folosește proiecția publică de model și pentru descoperirea articolului din Showroom.

## Migrare și control

Fără migrare SQL. Seed-ul verifică mediul local, baza km0_demo_local și identitatea sursei, apoi importă prin fluxul existent de revizii. Păstrează modificările manuale, rolurile, controlul versiunilor și izolarea datelor locale. Publicarea de teste reale cere dovezi. Nu se introduc conturi, prețuri, acces My Garage, coșuri, comenzi sau verificări de compatibilitate implicite. Pentru retragerea unui articol se folosește arhivarea sau o revizie anterioară din Studio.

[Verificări, referințe și limite](../adventure-hub/collections-acceptance.md)
