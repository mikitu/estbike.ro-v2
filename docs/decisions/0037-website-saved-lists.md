# Liste sincronizate cu contul EST BIKE

Vehiculele din My Garage, favoritele de produse și vehicule și kiturile salvate folosesc aceeași identitate website pe telefon și desktop. Înscrierea și accesul folosesc codul de unică folosință prin e-mail. Contul verificat este stabil între sesiuni.

Migrația 042 adaugă elementele salvate pe cont, tip și identificator. API-ul determină proprietarul din sesiunea website și validează datele la fiecare citire sau scriere. Identificatorul de cont din cererea de scriere confirmă sesiunea pentru care browserul a pregătit modificarea. API-ul serializează loturile pe cont, aplică modificări pe element și înregistrează ID-ul lotului în aceeași tranzacție. O retransmitere a aceluiași lot nu poate reaplica o editare sau readuce un element șters. Pentru editări concurente ale aceluiași element se păstrează ultima modificare aplicată. Recepisele expiră după opt zile.

În cont, datele din server sunt autoritative. Browserul afișează imediat modificarea, actualizează lista la navigare și revenire în fereastră și la fiecare 15 secunde cât pagina e vizibilă. O modificare în așteptare este păstrată în memoria filei și se reîncearcă în caz de întrerupere a conexiunii. Datele contului nu sunt salvate în stocarea locală pentru vizitatori.

Vizitatorii păstrează comportamentul de salvare locală. După conectare, butonul „Copiază în cont” importă datele din browser la cerere, păstrează înregistrările existente pe același ID și exclude vehiculele demonstrative. Kiturile păstrează identificatorii vehiculelor asociate, iar prețurile se recalculează din catalog.

Programările demonstrative, alertele, istoricul și documentele rămân locale și sunt separate pe cont în același browser. Ciornele de kit și coșul rămân locale, iar comenzile reale se gestionează în magazin.

[Configurarea autentificării website](0036-website-account.md)
