# CePlus: trwałe zasady

- Wysokości linii w stylach są całkowite i parzyste (tekst 14/20), inaczej ikona i napis rozjeżdżają się o piksel.
- Nazwy klawiszy w interfejsie zawsze przez `keyLabel(...)`: na Macu ⌘↩, gdzie indziej F9.
- Pasek narzędzi i menu mają się mieścić w oknie 820×540, po polsku i po angielsku.
- Ikonę zmienia się tylko w `tools/icon/make.py` (i w `Logo` w `ui/Icon.tsx`). Pliki w `build/`, `resources/icon.png` i `docs/img/icon.svg` są z niej generowane.
- Otwarty folder jest miejscem pracy: tam trafiają nowe pliki i ten folder wraca przy następnym starcie.
- Program ma się przedstawiać jako CePlus, nigdy jako Electron.
- Nazwy instalatorów bez numeru wersji, bo strona linkuje do `releases/latest/download/...`.
- Strona w `docs/`: polski i angielski obok siebie w HTML, bez zewnętrznych skryptów. Fakty o C++ tylko ze źródłem.
- Testów `npm test` i `npm run test:e2e` nie uruchamiać jednocześnie, bo przeciążają komputer i dają fałszywe błędy.
- Strona skaluje się z ekranem: rozmiary w `docs/style.css` w `rem`, sprawdzać też 2560 px (monitor Dominika). Zdjęcia programu bez uciętych napisów na krawędziach.
- Nazwa w filmach wymawiana po ludzku: po polsku zapis „Ceplus”, po angielsku „See Plus” (`tools/film/scenes.json`). Film zawsze w języku strony.
- Strona jest na Cloudflare pod https://ceplus.dominikpala.com (`wrangler.jsonc`). Po zmianie w `docs/`: `npx wrangler deploy`. Po zmianie skryptu w `<head>` podmienić jego skrót w `docs/_headers`.
- Odstępy między sekcjami strony trzymać małe (`--gap` w `docs/style.css`), bez podwójnych pustych pasów, także na telefonie.
- Tekst lektora to jedna opowieść (pierwszy program, błąd, poprawka, kurs, matura), a nie lista funkcji. Każde zdanie wynika z poprzedniego i pasuje do obrazu. Głos: Gemini „Achird”, ten się Dominikowi podoba.
- Strona ma trzy podstrony: `index.html` (program i pobieranie), `history.html`, `is-cpp-dying.html`. Nagłówek i stopka są w każdej takie same, zmieniać wszędzie. Skrypt w `<head>` ma być identyczny co do znaku, bo jego skrót jest w `docs/_headers`.
- Filmy muszą dać się przewijać: robi to `tools/video-worker.js` dla `/video/*`. Po zmianie sprawdzić, czy `curl -r 0-1` zwraca 206.
