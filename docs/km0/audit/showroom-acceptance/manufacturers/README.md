# Producători · verificare EST-32 și EST-34

Verificare la 10 decembrie 2026 în KM0 local. Încărcarea logo-ului a fost verificată pe un producător din schema izolată, cu stocare LocalStack. Fișa dedicată prezintă informațiile generale, logo-ul, statusul și validarea, indicatorii și asocierile rapide.

- Butonul „Încarcă logo” deschide selectorul și încarcă fișierul ales într-un singur pas. PNG, JPG și WebP merg prin validarea API, iar SVG este rasterizat în browser și stocat ca PNG.
- Am verificat un SVG și un PNG valid, un PNG defect, înlocuirea și eliminarea confirmată. Logo-ul validat a rămas vizibil în registru și în fișă după reîncărcarea paginii.
- Am verificat revenirea la filtrul din registru, confirmarea la părăsirea unei editări nesalvate și persistența descrierii după salvare. Contoarele grupează relațiile active, inactive și relațiile încă neclasificate.
- Am verificat 1920, 1673, 1440, 1280 și 390 px. Pe mobil, tabelul derulează în interiorul registrului, iar fișa apare înaintea listei. Au trecut 64 de teste API și 19 KM0, verificările TypeScript și lint și buildurile.

[Fișa Suzuki](est34-suzuki-manufacturer-page.jpg) · [Captura testului de încărcare](est34-manufacturer-desktop.jpg) · [Mock-up](../../../design/showroom/EST-32-34-manufacturers.png)

KM0 rulează pe portul 3013 cu setul demo local existent. Registrul a afișat 23 de producători demonstrativi, iar API-ul avea 155 de modele demo. Am verificat fișa Suzuki, fila Documente și galeria V-Strom 800DE. Ruta demo a API-ului de producție AWS a răspuns cu 404. Registrul său public a răspuns cu zero producători și nu a fost folosit pentru încărcarea datelor demo.
