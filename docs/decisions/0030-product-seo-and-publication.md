# 0030. Metadate SEO și publicarea produselor

Stare acceptată

## Context

Fișa de produs arăta titlul de catalog, descrierea curentă și condiția existenței unui SKU. Importurile furnizorilor necesită metadate generate fără o etapă editorială obligatorie pentru fiecare produs. Operatorii au nevoie de previzualizare și de un flux de publicare distinct de salvarea conținutului.

## Decizie

NestJS returnează configurația SEO, valorile automate și adresa canonical în workspace. Schimbarea metadatelor folosește patch-ul versionat al produsului și scrie auditul în aceeași tranzacție. Configurația este un obiect opțional în documentul de prezentare. Înregistrările existente primesc valori automate la citire. Un câmp personalizat păstrează valoarea până la resetarea explicită. Imaginea partajată poate referi un element din aceeași galerie. Înlocuirea în același loc mută și referința socială, iar eliminarea revine la automat.

Adresa canonical derivă din domeniul public EST BIKE și identificatorul produsului. Identificatorul se generează la creare. Numai o ciornă canonică fără o publicare anterioară își poate schimba identificatorul. Produsele demonstrative și URL-urile publicate rămân stabile până la integrarea unui registru de redirecționări.

Migrarea 018 adaugă data primei publicări și o inițializează din starea deja publicată. Comenzile de publicare și retragere își schimbă starea și versiunea sub blocarea rândului, cu audit doar la schimbarea efectivă. Publicarea păstrează verificarea existenței unui SKU. Cererile vechi de publicare fără corp rămân compatibile. KM0 trimite versiunea citită în dialogul comun. Accesul la demo rămâne condiționat de mediul de dezvoltare.

## Consecințe

Previzualizările arată configurația API și editările în curs. Magazinul are integrare separată pentru metadate, robots, sitemap, date structurate și vizibilitate. Search Console necesită un conector, iar publicarea programată și arhivarea necesită propriile operații de platformă. [Contract și integrare WEB](../km0/product-seo-publishing.md)
