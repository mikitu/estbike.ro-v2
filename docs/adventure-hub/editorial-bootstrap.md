# Pornirea unei sesiuni EST BIKE pentru articole, sfaturi și Adventure Hub

Deschide checkoutul EST BIKE care conține revizia de lucru. [AGENTS.md](../../AGENTS.md) rutează articolele prin [Max](../../.agents/skills/max-editorial-director/SKILL.md), inclusiv când solicitarea îl numește pe Lucas sau pe alt specialist. Un sfat scurt, independent, intră direct la [Nea Gică](../../.agents/skills/nea-gica-daily-tips/SKILL.md). Destinațiile, traseele, experiențele și colecțiile canonice intră direct la [GPS-u’](../../.agents/skills/gpsu-adventure-builder/SKILL.md), inclusiv pentru verificare, îmbogățire și GPX. Pentru destinații încarcă împreună cu el [GPS-u’ Destination Builder](../../.agents/skills/gpsu-destination-builder/SKILL.md) și [macheta aprobată](../design/adventure-destination/README.md). Dacă interfața nu listează skillul, deschide SKILL.md direct din checkoutul ales.

## Dosar de materiale în afara repo-ului

Codex descoperă instrucțiunile în ierarhia directorului de lucru. Un dosar extern de materiale are nevoie de propriul AGENTS.md care indică repo-ul și revizia folosită. În configurația locală EST BIKE, acest fișier trimite la checkoutul sursă. Păstrează configurația specifică instalării în acel dosar, folosind o cale relativă unde structura permite. Verifică ambele căi dacă editezi într-un worktree separat.

În AGENTS.md din dosarul de materiale, indică următoarele folosind calea către repo-ul ales.

- Citește AGENTS.md din repo înainte de a lucra. Folosește acel checkout ca director de lucru pentru instrumentele de repo.
- Pentru articole, deschide `.agents/skills/max-editorial-director/SKILL.md`, protocolul comun și referința. Pentru VELO, citește și `.agents/skills/lucas-cycling/SKILL.md`.
- Pentru sfaturi independente, deschide `.agents/skills/nea-gica-daily-tips/SKILL.md` și ghidul Daily Tips.
- Pentru conținutul canonic Adventure Hub, deschide `.agents/skills/gpsu-adventure-builder/SKILL.md` și [ghidul de autorare](adventure-authoring.md) din același checkout. Pentru destinații, deschide și `.agents/skills/gpsu-destination-builder/SKILL.md`. Citește instrucțiunile specialiștilor pe care le indică GPS-u’, inclusiv Lucas pentru VELO.
- Păstrează controlul de predare din repo. Dacă repo-ul indicat lipsește, confirmă checkoutul sursă înainte de redactare.

Verifică [descoperirea și rutarea](editorial-regression.md#descoperire) separat. Din dosarul extern, lista nativă poate fi goală, iar citirile explicite din checkout dovedesc că intrarea a funcționat. Dosarul extern păstrează doar instrucțiunea de pornire. Din rădăcina repo-ului, lista nativă trebuie să arate cele 12 roluri din [redacție](editorial-crew.md#cine-lucrează-la-articol) și cele patru [skilluri Adventure Hub și sfaturi](editorial-inventory.md#skilluri-native-independente).


## Experiențe Adventure Hub

Pentru crearea, verificarea sau completarea unei experiențe, deschide împreună cu GPS-u’ `.agents/skills/gpsu-experience-builder/SKILL.md` și `docs/design/adventure-experience/README.md` din rădăcina checkoutului. Compară integral randarea cu `reference.png` și verifică separarea propunerilor de sesiunile organizate.
