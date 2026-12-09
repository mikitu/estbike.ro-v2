# ADR-0024 — Culori comerciale și filtrare

**Status:** Accepted.

O opțiune SKU poate avea o denumire comercială compusă sau proprie. Denumirea identifică opțiunea în selecția mărimii, în matricea de variante și în asocierea fotografiilor. Filtrul magazinului indexează culorile componente asociate opțiunii. Un produs se numără o singură dată la fiecare culoare, indiferent de câte SKU-uri sau combinații o includ.

Migrarea 013 adaugă în tabelul de produse un dicționar de asocieri pentru opțiunile de culoare. Valorile existente separate prin „/” se interpretează la citire. În KM0 operatorul poate modifica asocierile pentru toate mărimile aceleiași opțiuni, inclusiv când denumirea comercială este diferită de culorile componente. Opțiunile dispărute dintre variante sunt excluse din proiecție. Linkurile vechi de filtrare cu denumirea completă continuă să funcționeze.

`PATCH /v1/staff/products/{id}/colour-components` solicită permisiunea `products.manage`, verifică versiunea produsului și existența fiecărei opțiuni în SKU-urile sale. Actualizarea și auditul fac parte din aceeași tranzacție. Răspunsul de detaliu include `filterFacts.colourComponents`. Identificatorii variantelor, stocurile și imaginile se păstrează.
