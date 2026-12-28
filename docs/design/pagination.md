# Canonical Pagination Standard

Fiecare interfață paginată EST BIKE folosește componenta canonică. Controalele numerotate personalizate cer o justificare arhitecturală explicită. [Macheta aprobată pentru descoperirea destinațiilor](destination-discovery/reference.png)

## Componente comune

| Strat | Implementare |
| --- | --- |
| Randare și stări | [packages/ui/pagination.ts](../../packages/ui/pagination.ts) |
| Model pentru pagini, cursor și elipse | [packages/ui/pagination-model.ts](../../packages/ui/pagination-model.ts) |
| Dimensiuni, culoare și focus | [packages/ui/pagination.css](../../packages/ui/pagination.css) |
| Adaptor WEB cu URL | [WebPagination](../../apps/web/components/pagination.tsx) |
| Adaptor KM0 | [PaginationControls](../../apps/km0/components/pagination.tsx) |

## Compoziție

- Controale dreptunghiulare de 36 × 36 px, cu rază de 6 px și spațiu de 8 px. Varianta compactă folosește 32 px. La maximum 420 px, butoanele au 32 px și spațiu de 5 px, iar grupul poate ocupa două rânduri.
- În WEB, așază grupul centrat sub grila sau lista de descoperire, cu 24–32 px înainte. Folosește cărbune și contur neutru pe butoanele inactive, text alb și roșu pentru pagina selectată.
- În KM0, păstrează suprafața registrului și portocaliul pentru pagina selectată. Footerul de tabel păstrează intervalul și totalul când sunt cunoscute, selectorul dimensiunii paginii și paddingul de 12 px vertical și 16 px orizontal. Folosește valorile și implicitul contractului activ.
- Controlează focusul vizibil, starea la hover, contrastul și navigarea din tastatură. Chevronurile au etichete pentru pagina precedentă și următoare. Controalele incompatibile cu starea curentă sunt dezactivate. Pagina activă folosește `aria-current="page"` și greutate tipografică proprie. Elipsele sunt text inert.

## Comportament și contract

Folosește pagina, dimensiunea, totalul de înregistrări și disponibilitatea navigării din răspunsul serverului. Când serverul furnizează totalul, calculează numărul de pagini din total și dimensiune sau preia totalul de pagini validat din contract. Contractele pe cursor au controale anterior/următor, iar numerele și ultima pagină apar doar când metadatele le determină.

Folosește modelul comun pentru limite, vecini configurabili, prima și ultima pagină în seturile mari și elipse fără repetiții. Ascunde paginatorul WEB pentru o singură pagină. KM0 poate păstra footerul pentru totaluri și dimensiuni. La încărcare, controlele aflate în așteptare sunt dezactivate cu feedback accesibil.

În URL păstrează căutarea, filtrele, sortarea, vizualizarea și dimensiunea relevantă. Resetarea la 1 însoțește schimbarea setului prin căutare, filtru, sortare sau dimensiune. Verifică URL-urile invalide și paginile după ultima. Pentru seturi mari, folosește pagina returnată de backend și totalul din contract. Numărul de rezultate din pagina curentă descrie doar acea pagină.

Testează o listă goală, o singură pagină, prima și ultima pagină, un interval mare cu elipse, seturi filtrate, navigarea în istoric și modul de încărcare. La o migrare KM0 verifică și valorile selectorului de pagină, totalurile, convenția de footer și operarea pe mobil.
