# Acces și permisiuni

KM0 acceptă rolurile și granturile efective din `GET /v1/staff/me`. API-ul stabilește ID-ul operatorului și acordă autentificare prin email exclusiv conturilor active provisionate cu rolul explicit `admin`.

- Accesul modulului este verificat în `lib/navigation.ts`. Aceleași granturi controlează meniul și rutele.
- Granturile pentru mutații sunt în `lib/operations.ts` și sunt reverificate în Server Actions prin sesiunea activă. NestJS rămâne autoritatea finală, cu răspuns 403 inclusiv pentru restricțiile pe locații.
- Dashboard-ul cere permisiunile de raportare, vânzări, atelier și acces global la locații. Atelierul cere și `locations.all`. Rândurile de import cer drept de citire a importului și `pricing.cost.read`.
- Cookie-ul de autentificare prin email este criptat și expiră la 24 de ore după confirmare. NestJS verifică sesiunea, contul și rolul la fiecare apel protejat. Ieșirea revocă sesiunea și șterge cookie-ul. Codul semnat pentru accesul local rămâne disponibil în modul explicit de dezvoltare. [Configurarea autentificării](authentication.md)
