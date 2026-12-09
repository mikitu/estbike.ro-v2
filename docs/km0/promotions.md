# Promoții și campanii

Centrul se deschide din **Operațiuni comerciale → Promoții și campanii**, la `/operatiuni/promotii`. Spațiile și selecțiile folosesc parametri URL. Fișa se poate deschide și la `/operatiuni/promotii/{id}`. Modulul folosește shellul, antetul, fișele, tabelele, formularele și paginarea existente în KM0.

Campania stabilește regula procentuală sau monetară, perioada, pragurile, plafonul, limitele și condiția de client verificat. Codurile dintr-o campanie pot avea ferestre și limite proprii. API-ul returnează valoarea completă a codului o dată, la creare. Eligibilitatea folosește ID-uri canonice pentru marcă, categorie, produs, variantă și client. Categoriile pot include descendenții. Excluderile prevalează și API-ul decide eligibilitatea la calcul.

Datele se introduc și se afișează în fusul Europe/Bucharest. API-ul păstrează momentele în UTC. Modificările trimit revizia citită. Campaniile în ciornă sau suspendate se pot edita. Activarea și programarea cer referință de aprobare comercială și confirmarea operatorului. Starea configurată și starea efectivă vin din API.

Politicile aprobate pentru marcă, produs și variantă controlează eligibilitatea, cumulul cu reducerea publică și plafonul. API-ul verifică marja din costul și TVA autoritativ. Când lipsesc, exclude liniile pentru care politica cere protecție.

Simulatorul trimite către endpointul staff codul, moneda, variantele, cantitățile și, cu grant CRM, clientul de test. Afișează verdictul și alocările furnizate de API pe linii. Nu creează rezervări, comenzi sau prețuri. Contractul disponibil nu returnează diagnosticul marjei pe linie.

Rapoartele per campanie și partener afișează rezervări temporare, utilizări confirmate și eliberări, plus reducerile confirmate per monedă. Istoricul arată evenimentele autorizate, sursa și referințele de corelare. Asocierea partenerului la cod permite atribuirea la confirmare. Atribuirea nu stabilește un comision.

## Integrarea WEB

Prețurile publice și de referință pe SKU provin din Pricing Engine. Mărcile, catalogul și fișa produsului oferă legături către centru. Contractul nu expune campaniile aplicabile unui produs sau impactul unei politici.

Coșul WEB trebuie să trimită UUID-urile variantelor, cantitățile, moneda și codul opțional la `POST /v1/public/cart/calculate`. Aplicarea, eliminarea codului și schimbarea coșului cer recalculare în API. WEB afișează rezultatul și alocările din răspuns. Rezervarea și confirmarea cer fluxul de checkout de încredere și integrările reale de comandă, identitate, transport, plată și TVA. Retururile și SmartBill vor folosi alocările confirmate originale. Adventure Club cere context de membru verificat. [Arhitectura motorului](../architecture/promotion-engine.md)

[Capabilități și permisiuni](api-capability-matrix.md#promoții-și-campanii) · [Contracte rămase](backend-gap-register.md#promoții-și-campanii)
