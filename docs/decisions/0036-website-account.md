# Acces fără parolă pentru contul de pe site

## Decizie

Vechiul punct de intrare ducea către magazin și paginile personale foloseau navigări separate. Website-ul are acum un singur parcurs pentru înscriere și autentificare la `/cont/acces`. Codul trimis prin SMTP dovedește controlul adresei. Prima verificare creează identitatea în `website_accounts`, iar verificările ulterioare folosesc același ID. Legarea cu CRM-ul și magazinul necesită o mapare de proprietate verificată. Comenzile și facturile existente continuă să fie accesibile prin linkul către magazin din pagina Comenzile mele.

Migrația 041 adaugă identitățile, provocările de unică folosință, limitele și sesiunile de website. NestJS validează și consumă codul și emite sesiunea în aceeași tranzacție. Provocarea expiră după zece minute și acceptă cel mult cinci încercări. Emiterea este limitată pe destinatar și pentru întreg serviciul. Sesiunile expiră după șapte zile și ieșirea din cont le revocă prin API.

Next.js apelează API-ul din server actions și păstrează identificatorul provocării și credentialul de sesiune în cookie-uri HttpOnly cu SameSite=Lax și Secure în producție. API-ul stochează digesturile codurilor și ale sesiunilor. Credentialele staff și website au tipuri și tabele distincte. Expirările și revocarea sunt înregistrate în tabelele proprii.

## Limite și operare

Contul afișează adresa verificată și oferă ieșire din sesiune. Vehiculele, favoritele și kiturile pot fi sincronizate prin [listele salvate pe cont](0037-website-saved-lists.md). Activitatea demonstrativă din garaj și Adventure Club rămâne în browser. Accesul la comenzile reale necesită o mapare verificată.

Setează `ESTBIKE_API_BASE_URL` pe web și același `ESTBIKE_WEB_AUTH_SECRET` generat aleatoriu pe web și API. Setează `ESTBIKE_WEB_SMTP_HOST`, `ESTBIKE_WEB_SMTP_PORT`, `ESTBIKE_WEB_SMTP_FROM`, `ESTBIKE_WEB_SMTP_USER` și `ESTBIKE_WEB_SMTP_PASSWORD` pe API. Folosește relay loopback în dezvoltare, SMTP autentificat cu TLS pentru relay la distanță și HTTPS pentru site-ul public. Aplică migrațiile înaintea activării. Verificarea locală folosește un receptor SMTP local. Lansarea presupune configurarea și validarea expeditorului real.

[Recomandările OWASP pentru autentificare](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html)
