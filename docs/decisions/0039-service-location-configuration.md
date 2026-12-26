# 0039 — Configurarea locațiilor de service în KM0

Status: Accepted

[EST-91](https://estbike.atlassian.net/browse/EST-91)

Registrul `business_locations` rămâne sursa locațiilor pentru KM0 și pentru wizard. Migrarea 044 adaugă adresa opțională, revizia și starea publicării online. Valorile implicite păstrează afișarea atelierelor eligibile anterior. Identificatorii și relațiile existente se păstrează când se schimbă denumirea, adresa, funcțiile sau starea.

În KM0 → Administrare → Magazine și locații, registrul permite căutare paginată, creare și editare. Conturile fără `locations.all` văd doar locațiile active alocate. Editarea cere `locations.manage` și `locations.all`, verifică revizia așteptată și înregistrează auditul în aceeași tranzacție.

Wizardul afișează locațiile active care au funcția `workshop` și publicarea online activată. Aceleași condiții se verifică la trimitere. Oprirea publicării online oprește solicitările noi de pe site și păstrează locația disponibilă pentru operațiunile din KM0 cât timp locația este activă. Wizardul reîncarcă lista când intră în pasul de selectare a locației.

În baza locală `km0_demo_local`, înregistrările existente `constanta` și `campina` se afișează ca **Constanța** și **Brebu**, cu adresele deja existente în catalogul local. Atelierul demonstrativ din București rămâne disponibil în KM0 și are publicarea online oprită.
