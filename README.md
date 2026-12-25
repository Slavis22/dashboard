# Lenovo Dashboard

Minimalistická PWA aplikácia pre Lenovo K6 Power / Android 7 v orientácii na šírku.

## Funkcie
- Digitálne 24-hodinové hodiny a slovenský dátum.
- Počasie cez Open-Meteo, GPS poloha, 4-dňová predpoveď a 24-hodinový detail.
- To-do list uložený v localStorage; štyri úlohy na hlavnej obrazovke, rozšírený zoznam a potvrdenie pred vymazaním.
- S&P 500 s týždenným grafom, denným maximom/minimom a dotykovým odčítaním bodov.
- Svetlý Warm Sand a tmavý Warm Charcoal režim; automatické prepínanie podľa východu a západu slnka.
- Indikátor batérie a pokus o udržanie displeja zapnutého, ak ich prehliadač podporuje.
- Offline shell a zachovanie posledných úspešne načítaných údajov.

## Trhové dáta
Trhový widget používa Twelve Data. Vyžaduje osobný API kľúč, ktorý sa zadáva v Nastavenia → Trhy. Bezplatný plán má limity požiadaviek a dostupnosť indexových dát sa môže líšiť podľa účtu a licencie. Aplikácia preto zobrazuje stav zdroja a čas poslednej aktualizácie; ak API neposkytne údaje, zobrazí posledné uložené hodnoty ako neaktuálne. Údaje nie sú garantovane real-time. Pred použitím skontroluj aktuálne limity a podmienky poskytovateľa na https://twelvedata.com/pricing.

## Aktualizácia
- Počasie: každých 30 minút.
- S&P 500: každých 30 minút, počas obchodnej seansy USA.
- Po návrate do aplikácie sa kontroluje aktuálnosť údajov.
- Service worker ukladá iba aplikačný shell; posledné dátové odpovede sa uchovávajú lokálne.

## Inštalácia cez GitHub Pages
1. V repozitári otvor Settings → Pages.
2. Vyber Deploy from a branch, branch `main`, folder `/(root)`.
3. Po publikovaní otvor HTTPS adresu na zariadení.
4. V Chrome povoľ polohu a zvoľ Add to Home screen / Install app.
5. Pre stále zapnutú obrazovku nastav podľa možností Androidu aj systémové nastavenie displeja.

## Android 7 – známe obmedzenia
- Wake Lock API nemusí byť dostupné; webová aplikácia nevie garantovať zabránenie uspaniu.
- Battery Status API môže byť v prehliadači zablokované alebo nepodporované.
- Webová aplikácia nemá všeobecné oprávnenie meniť systémový jas.
- GPS vyžaduje HTTPS a súhlas používateľa.
- Automatický režim používa lokálne časy východu/západu slnka z Open-Meteo.
- Na cieľovom telefóne je potrebné otestovať CSS viewport, výkon a správanie PWA.

## Vývoj
Projekt používa čisté HTML, CSS a JavaScript bez frameworkov a bez externých JavaScript knižníc.