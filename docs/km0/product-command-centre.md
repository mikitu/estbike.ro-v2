# Centrul de comandă al fișei de produs

Prezentarea generală afișează fotografia principală și permite răsfoirea fotografiilor de produs și de culoare. Bannerul de descriere rămâne în galeria media. Răsfoirea schimbă imaginea observată doar în prezentarea generală. Antetul folosește imaginea principală salvată.

Sinteza include identitatea, descrierile, stările secțiunilor, numărul de SKU-uri, asocierile, elementele media, exemplele de feedback și extrasul de audit. Stările descriu datele găsite în fiecare domeniu. Regula backend de publicare verifică existența unui SKU. Un scor de completitudine și reguli pe categorie necesită un model separat.

Prețul de bază vine din registrul disponibil al produsului. Intervalul pe SKU folosește valorile confirmate pentru fiecare monedă și indică acoperirea când lipsesc prețuri. Stocul fizic vine din soldurile din depozitele accesibile și distinge soldurile zero de SKU-urile fără sold înregistrat. Rezervările, disponibilul net, promoțiile și performanța comercială rămân indisponibile în acest rezumat.

Panoul de publicare distinge starea canonică, previzualizarea demo, preferința de indexare și includerea neconfirmată în sitemap. Publicarea din acțiunea rapidă folosește același dialog și aceeași comandă versionată ca antetul și secțiunea SEO. Formularul de identitate este deschis în sertarul comun de editare și salvează secțiunea existentă, fără regenerarea URL-ului.

## Navigare

| Grup | Destinație implicită | Rândul de secțiuni |
|---|---|---|
| Prezentare generală | Fișa produsului | Prezentare generală |
| Informații produs | Imagini și media | Imagini și media, Specificații și atribute, Variante SKU |
| Comercial | Prețuri și promoții | Prețuri și promoții, Stocuri și locații |
| Relații și clienți | Compatibilitate | Compatibilitate, Produse asociate, Recenzii și întrebări |
| Publicare și audit | SEO și publicare | SEO și publicare, Istoric |

Fișa folosește rutele existente `/operatiuni/produse/{id}` și `?tab=…`. Parametrii istorici `actiune`, `varianta` și `salvat` își păstrează semantica. Destinația implicită este prima secțiune accesibilă. Configurația de navigație din `apps/km0/features/product-workspace/navigation.ts` păstrează grupurile, destinațiile și granturile de citire. Accesul direct verifică aceleași granturi. Modificările nesalvate folosesc protecția comună a fișei la părăsirea secțiunii. Navigația rămâne vizibilă la derularea verticală pe ferestrele desktop cu spațiu suficient și se așază pe mai multe rânduri pe ferestre înguste.

## Date

Next.js folosește răspunsurile autorizate din `GET /v1/staff/products/{id}` și `GET /v1/staff/products/{id}/workspace`, cu aceeași versiune a fișei. Clasificarea de compatibilitate este cerută în paralel din ruta de produs și pagina transmite doar clasificarea către rezumat. Indisponibilitatea acelei rute nu ascunde celelalte date. Workspace-ul rămâne sursa comună pentru galerie, specificații, prețuri și solduri, feedback, istoric și publicare. Actualizările confirmate se reflectă la reîncărcarea aceleiași fișe. Accesul la prețuri, stoc, compatibilitate și audit folosește permisiunile domeniilor.

[Capabilitățile celor unsprezece secțiuni](product-editor-capabilities.md)
