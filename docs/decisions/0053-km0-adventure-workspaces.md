# ADR-0053 · Spațiile de lucru Adventure Hub în KM0

Propunere implementată local pentru EST-168 și EST-169. Acceptarea vizuală este deschisă.

Registrele paginate nu pot furniza contoare exacte prin numărarea primei pagini. Dashboardul calculează agregatele și listele scurte în aceeași interogare și reutilizează criteriile pentru deschiderea registrelor. Accesul la solicitări rămâne separat.

Fișa de experiență păstrează modelul Adventure. Fiecare secțiune modifică doar propriile câmpuri pe baza fișei existente și a reviziei din formular. Schimbarea stării rămâne o operație explicită. Previzualizarea autentificată folosește componenta WEB în cadru separat cu acțiuni dezactivate. Această dependență impune testarea buildului KM0 când se schimbă rendererul public.

[Standarde și referințe](../design/km0-ui-standards.md) · [Limite](../km0/backend-gap-register.md)
