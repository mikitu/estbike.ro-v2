# 0031. Navigația grupată a fișei de produs KM0

Stare acceptată

## Context

Cele unsprezece secțiuni ale fișei ocupau un singur rând care necesita derulare orizontală. Prezentarea generală nu oferea o sinteză a informațiilor comerciale, a stocului și a publicării.

## Decizie

Fișa folosește cinci grupuri și afișează persistent secțiunile grupului activ. URL-ul existent rămâne referința pentru selecție, inclusiv la acces direct și la navigarea prin istoricul browserului. O configurație comună conține grupurile, secțiunile și permisiunile. Pe ecranele suficient de înalte navigația rămâne vizibilă la derularea verticală. Elementele se rearanjează pe lățimi mici.

Prezentarea generală reutilizează citirea produsului și a workspace-ului. Clasificarea de compatibilitate se citește în paralel numai pentru operatorii autorizați, iar o eroare a acelei citiri rămâne locală în rezumat. Editează informațiile deschide formularul existent, mutat în sertar. Publicarea folosește dialogul comun. Modelul de completitudine, conversia comercială și stocul net necesită surse API dedicate.

## Consecințe

Antetul, rutele de produs și secțiunile specializate se păstrează. Proiecția de preț grupează valorile la același nivel și în aceeași monedă. Rezumatul de stoc reflectă soldurile fizice din locațiile autorizate. Extrasul de audit și exemplele demonstrative au semantica sursei. [Fișa de produs și navigarea](../km0/product-command-centre.md)
