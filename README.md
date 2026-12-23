<p align="center"><img src="docs/img/icon.svg" width="112" height="112" alt="Ikona CePlus"></p>
<h1 align="center">CePlus</h1>
<p align="center"><strong>Darmowy edytor C i C++ do nauki, open source.</strong> Działa jak Code::Blocks i otwiera te same projekty, tylko łatwiej się w nim odnaleźć.</p>
<p align="center">
<a href="https://github.com/dhdominiq/code-blocks/releases/latest"><img src="https://img.shields.io/github/v/release/dhdominiq/code-blocks?label=wersja&color=1450b4" alt="Najnowsza wersja"></a>
<a href="https://github.com/dhdominiq/code-blocks/actions/workflows/build.yml"><img src="https://img.shields.io/github/actions/workflow/status/dhdominiq/code-blocks/build.yml?branch=main&label=testy" alt="Wynik testów"></a>
<img src="https://img.shields.io/badge/system-Mac%20%7C%20Windows%20%7C%20Linux-1450b4" alt="Mac, Windows i Linux">
<a href="LICENSE"><img src="https://img.shields.io/badge/licencja-GPL--3.0-1450b4" alt="Licencja GPL-3.0"></a>
</p>
<p align="center"><a href="https://ceplus.dominikpala.com/"><strong>Pobierz ze strony</strong></a></p>

![Okno CePlus: program sumujący liczby i jego wynik w konsoli](docs/img/run-pl.webp)

*A free, open source C and C++ IDE for learners. It works like Code::Blocks and opens the same projects. The interface is available in Polish and English.*

**Film (półtorej minuty):** [po polsku](docs/video/CePlus-demo-pl.mp4) i [in English](docs/video/CePlus-demo-en.mp4)

## Co umie

**To, co znasz z Code::Blocks**
- Okno startowe: nowy projekt, nowy plik, otwarcie pliku albo folderu, powrót do ostatniej pracy. W otwartym folderze zapisują się nowe pliki, a program pamięta go przy następnym starcie
- `Ctrl+S` zapisuje nowy plik pod wybraną nazwą, jako `.cpp`. Plik bez nazwy nie ginie nawet po awarii
- Projekty `.cbp` i `.workspace`: otwiera je i zapisuje tak, że nadal działają w Code::Blocks 25.03
- Te same skróty: `F9` zbuduj i uruchom, `Ctrl+F9` zbuduj, `F8` debuguj, `F7` następna linia, `F5` punkt przerwania, `F4` do kursora
- Idź do pliku (`Alt+G`) i funkcji (`Ctrl+Shift+G`), powrót do poprzedniego miejsca, drukowanie, zapis projektów jako workspace, zmiana kodowania i końców linii
- Wersje Debug i Release, konsola z kodem wyjścia i czasem działania, zakładki, zwijanie kodu, skróty słowne (`for` + Tab), przełączanie `.h` / `.cpp` pod `F11`
- Ustawienia kompilatora: wersja języka, ostrzeżenia, optymalizacja, własne opcje, definicje i biblioteki, argumenty programu; kolory kodu jak w Code::Blocks
- Na Windows kompilator GCC i debugger GDB są w instalatorze. Nic nie trzeba ustawiać

**To, czego tam brakuje**
- Przy pierwszym uruchomieniu gotowy program „Witaj, świecie!” i krótki przewodnik po oknie, który można pominąć
- Kurs C++: 32 lekcje w 6 rozdziałach, od `cout` do NWD, sortowania, szyfru Cezara i plików z danymi. Każda ma zadanie, które program sprawdza
- Objaśnienia błędów po polsku, obok linii, której dotyczą. Brak średnika jest pokazany tam, gdzie go brakuje, a nie linię niżej
- Błędy i podpowiedzi widoczne już podczas pisania, idź do definicji, zmiana nazwy w całym projekcie
- Program działa w konsoli wewnątrz okna, z przyciskiem Zatrzymaj na nieskończone pętle (podczas debugowania na Windows konsola otwiera się osobno)
- Debugger od razu pokazuje zmienne i zawartość `vector` oraz `string`, a przy awarii wskazuje linię
- Testy: wpisujesz dane i oczekiwany wynik, program sprawdza się sam
- Matura: 6 zadań z plikami danych, ocenianych osobno za każdą odpowiedź, i próbna matura na czas (1–4 zadania, 30–210 minut) z wynikiem na koniec. Zadania są napisane dla CePlus, nie pochodzą z arkuszy CKE
- Praca bez podpowiedzi: jeden przełącznik wyłącza podpowiedzi, błędy na żywo i objaśnienia
- Ciemny i jasny motyw, automatyczny zapis, przykłady na start, poprawna obsługa polskich znaków

**Czego celowo nie ma:** edytora okienek wxSmith, wtyczek i skryptów, kreatorów dla mikrokontrolerów, Fortrana i D, dziesiątek zakładek z ustawieniami. Nie ma też żadnego AI.

> **Matura:** CKE dopuszcza na egzaminie tylko programy z [oficjalnej listy](https://bip.cke.gov.pl/attachments/download/10421), między innymi Code::Blocks 20.03 lub nowszy. CePlus na niej **nie ma**, więc służy do nauki, a na samej maturze używa się programu z listy. Skróty i projekty są te same.

## Instalacja

| System | Plik | Kompilator |
|---|---|---|
| Windows 10/11 (64-bit) | `CePlus-windows-setup.exe` albo `CePlus-windows.zip` bez instalacji | w zestawie |
| Linux (64-bit) | `.deb` albo `.AppImage` | `sudo apt install g++ gdb` (pakiet `.deb` doda je sam) |
| macOS (Apple Silicon) | `.dmg` | narzędzia Apple, program pomoże je zainstalować |

Pliki nie mają płatnego podpisu cyfrowego. Windows pokaże „System Windows ochronił ten komputer": kliknij **Więcej informacji → Uruchom mimo to**. Na macOS: **Ustawienia systemowe → Prywatność i ochrona → Otwórz mimo to**.

Przy starcie program sprawdza na GitHubie, czy jest nowsza wersja, i wtedy pokazuje przycisk „Zainstaluj”. Po kliknięciu sam pobiera nową wersję, sprawdza jej sumę kontrolną, instaluje ją i uruchamia się ponownie. Na Windowsie oraz w wersji z pliku .deb aktualizuje się na razie ze strony. Nie wysyła przy tym żadnych danych o Tobie ani Twoich plików.

## Dla programistów

```bash
npm ci
npm run fetch-tools   # clangd, a na Windows także GCC i GDB (sumy kontrolne są sprawdzane)
npm run dev           # uruchomienie
npm test              # testy z prawdziwym kompilatorem i debuggerem
npm run build && npm run test:e2e
npm run dist          # instalatory w folderze dist/
```

**Xcode:** otwórz `CePlus.xcodeproj` i naciśnij ▶. Powstanie i uruchomi się `CePlus.app`. Potrzebne są Node.js i Xcode 26 lub nowszy (ikona ma warstwy dla jasnego, ciemnego, przezroczystego i barwionego wyglądu).

| Folder | Zawartość |
|---|---|
| `src/shared` | typy, objaśnienia błędów, szablony |
| `src/main` | pliki, format `.cbp`, budowanie, uruchamianie, debuggery (GDB i LLDB), clangd |
| `src/renderer` | interfejs |
| `tests/unit`, `tests/e2e` | testy, w tym naciśnięcie każdego przycisku i każdego polecenia z menu |
| `tools/film` | filmy (`voice.py`, `record.cjs`, `compose.py`) i zrzuty na stronę (`shots.cjs`) |
| `tools/icon` | `make.py` rysuje ikonę dla wszystkich systemów i dla strony |
| `docs` | strona internetowa z pobieraniem, filmami i historią C++ |

Uzasadnienie decyzji: [docs/DECYZJE.md](docs/DECYZJE.md). © 2026 Dominik Pala. Licencja: GPL-3.0, tak jak Code::Blocks. Projekt niezależny, niezwiązany z zespołem Code::Blocks. Użyte składniki: [THIRD-PARTY.md](THIRD-PARTY.md).
