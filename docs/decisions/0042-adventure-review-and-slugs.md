# 0042 · Analize de echipament și adrese editoriale

Stare locală implementată. Publicarea externă rămâne în așteptare.

Șabloanele de cască și încălțăminte au aceleași nevoi de editare și grade diferite de documentare. Extindem registrul editorial v1, proiecția de catalog și rendererul comun WEB și KM0. Datele tehnice sunt selectate după atribut, iar imaginile după apartenența la prezentarea curentă a produsului. Varianta filtrează culoarea și câmpurile dependente de mărime. Lipsa datelor comerciale păstrează doar legătura spre catalog. Nu se atribuie note sau disponibilitate din valori de prototip.

Migrarea 051 rezervă adresele într-un singur registru, inclusiv cele deja publicate. Schimbarea adresei se face în tranzacția de publicare, cu versiune, permisiune și audit. Adresele vechi indică direct articolul public curent. WEB păstrează interogarea la 301. Redirecționarea este disponibilă doar pentru articole vizibile. Rolul API necesită citire și inserare în registru.

Migrarea 052 izolează seturile de simulare de traseele publice și de dovezile de acces. Aplicația necesită doar citire. Exemplul se livrează numai în baza locală, unui articol clasificat corespunzător, fără legătură de navigație. Un nou set necesită o cheie de versiune nouă.
