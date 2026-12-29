# EST-141 · Programul unei experiențe Adventure Hub

Stare propusă pentru aprobare vizuală.

Fișele aveau un program liber și o durată în minute. WEB și KM0 au nevoie de zile ordonate, fotografii și opriri, fără a transforma o idee într-o sesiune rezervabilă.

Nest validează în contractul discriminat experience un itinerar de cel mult 90 de zile, cu până la 50 de etape pe zi. Ordinea din liste stabilește ordinea de afișare. Datele se păstrează în coloana existentă adventure_content.details. Nu este necesară o migrare DDL. Blocurile editoriale, relațiile, permisiunile, sesiunile, drepturile și istoricul rămân în registrele proprii. Fișele vechi păstrează câmpul schedule. Un concept editorial folosește modul informativ, planificare și tarif neanunțat. API respinge capacitatea sau prețurile pe concepte.

La scriere se verifică revizia și apartenența cadrelor la galeria aprobată, a etapelor la relațiile declarate și a sfaturilor la versiunile publice. Verificarea internă este eliminată din proiecția publică. Geometria se citește exclusiv din trasee eligibile asociate programului. În dezvoltare, previzualizarea poate suprapune pe răspunsul local o propunere de același UUID și slug. Importul versionat păstrează fișa și o retrimite în evaluare. Nu publică automat.

[Referință și verificări](../design/adventure-experience/README.md)

Excepția explicită `--approved` cere aprobarea separată a publicării fișei și sfatului incluse. Ambele tranziții sunt auditate și atomice în PostgreSQL.
