# Lenovo Dashboard 1.0

Jednoduchá PWA aplikácia pre starší Android mobil v orientácii na šírku.

## Funkcie
- Digitálne hodiny a dátum podľa zariadenia.
- Aktuálne počasie podľa GPS cez Open-Meteo (bez API kľúča).
- To-do list uložený lokálne v prehliadači.
- Mesačný kalendár a čítanie udalostí z Google Calendar.
- Športový panel s výsledkami futbalových súťaží a NHL; automatická aktualizácia každých 60 sekúnd cez verejné ESPN scoreboard endpointy.
- Základný offline cache shell cez service worker.

## Nasadenie cez GitHub Pages
1. Otvor **Settings → Pages** v tomto repozitári.
2. V časti **Build and deployment** vyber **Deploy from a branch**.
3. Vyber branch **main** a folder **/(root)**, potom klikni **Save**.
4. Po dokončení publikovania otvor zobrazenú HTTPS adresu na Lenovo.
5. V Chrome povoľ polohu a zvoľ **Add to Home screen / Install app**.

## Google Calendar – jednorazové nastavenie
1. V Google Cloud Console vytvor projekt a povoľ **Google Calendar API**.
2. Nakonfiguruj OAuth consent screen. Ak je aplikácia v režime Testing, pridaj svoj Google účet medzi test users.
3. Vytvor OAuth Client ID typu **Web application**.
4. Do Authorized JavaScript origins pridaj presnú HTTPS doménu GitHub Pages, napr. `https://USERNAME.github.io` (bez cesty repozitára).
5. Vytvor API key a obmedz ho na Google Calendar API a svoju GitHub Pages doménu cez HTTP referrers.
6. V dashboarde otvor ⚙, vlož Client ID a API key a stlač **Pripojiť Google účet**.

Aplikácia používa scope `calendar.events.readonly`. Nikdy nevkladaj client secret do frontendovej aplikácie.

## Poznámky
- Počasie, Google Calendar a športové výsledky potrebujú internet.
- Športový panel používa neoficiálne, nedokumentované ESPN endpointy. Dostupnosť a pokrytie súťaží sa môžu meniť; slovenská a česká domáca liga zatiaľ nie sú v predvolených možnostiach.
- Poloha sa vyžiada cez systémové povolenie prehliadača.
- Úlohy sa ukladajú iba v danom prehliadači/zariadení; vymazanie dát prehliadača ich môže odstrániť.
- Kalendár zobrazuje udalosti z primárneho Google kalendára v práve zobrazenom mesiaci.
- Pri trvalom zobrazení používaj kvalitnú nabíjačku a kontroluj prehrievanie batérie.
