# Dlaczego CePlus wygląda tak, a nie inaczej

## Skąd Code::Blocks w szkołach

Potwierdzone w źródłach:
- [Komunikat dyrektora CKE z 20 sierpnia 2026 r.](https://bip.cke.gov.pl/attachments/download/10421) dopuszcza na maturze z informatyki dla C/C++ w systemie Windows trzy środowiska: Microsoft Visual Studio C++, Orwell Dev-C++ 5.11+ i **Code::Blocks 20.03+**. W systemie Linux: GCC/G++ 4.5+ i Code::Blocks 20.03+. To jedyne środowisko z tej listy dostępne w obu systemach.
- Ten sam dokument każe odinstalować lub wyłączyć wtyczki AI.
- Materiały na [Zintegrowanej Platformie Edukacyjnej](https://zpe.gov.pl) podają Code::Blocks jako oprogramowanie do lekcji C++.

CKE nie publikuje uzasadnienia swojego wyboru. Poniższe powody to **wniosek** z cech programu, a nie oficjalne stanowisko: jest darmowy także dla szkół, działa bez internetu i konta, ma wersję z kompilatorem w jednym instalatorze, działa na słabszych komputerach, ma debugger i konsolę pod jednym klawiszem.

## Co z tego wynika

| Cecha ważna w szkole | W CePlus |
|---|---|
| Kompilator w instalatorze | Windows: GCC i GDB w zestawie |
| Praca bez internetu i konta | tak, program niczego nie wysyła |
| Pliki z danymi obok programu | programy startują w folderze pliku lub projektu |
| `F9` i konsola z kodem wyjścia | tak samo |
| Debugger | te same klawisze, prostszy panel |
| Projekty `.cbp` | ten sam format, nieznane fragmenty pliku pozostają nietknięte |
| Zakaz AI na egzaminie | AI nie ma w ogóle, są za to zadania maturalne, próbna matura i praca bez podpowiedzi |

## Napisane od nowa, a nie przerobione

Code::Blocks to około 800 tysięcy wierszy C++ na bibliotece wxWidgets, która rysuje systemowe kontrolki. Nowoczesnego wyglądu nie da się tam uzyskać bez wymiany całego interfejsu. Dlatego CePlus jest nowym programem (Electron, Monaco, clangd, GDB/LLDB), który odtwarza **zachowanie** oryginału na podstawie źródeł wersji 25.03: format projektów, domyślny szablon, układ folderów `bin/` i `obj/` oraz skróty.

Ceną jest rozmiar: program zajmuje kilkaset megabajtów i potrzebuje więcej pamięci niż Code::Blocks.

## Start i zapisywanie

- Program zaczyna od pytania, nad czym chcesz pracować, tak jak strona startowa Code::Blocks. Można to wyłączyć i zawsze wracać do ostatnich plików.
- Nowy plik nie ma nazwy, dopóki jej nie podasz. Pytanie pojawia się przy `Ctrl+S` albo przy pierwszym uruchomieniu, bo kompilator potrzebuje pliku na dysku.
- Do otwartego projektu nowy plik jest dodawany domyślnie, chyba że ma własny `main()`: drugi `main()` zepsułby projekt.

## Naprawione pułapki

- W Code::Blocks przy otwartym projekcie `F9` uruchamia projekt, nawet gdy pracujesz w innym pliku. Tu pasek zawsze pokazuje, co zostanie uruchomione, a plik spoza projektu działa samodzielnie.
- Zanim uruchomisz pierwszy program, nie trzeba tworzyć projektu ani wybierać kompilatora.
- Polskie znaki w konsoli Windows są poprawne. Stare pliki w Windows-1250 są rozpoznawane i zapisywane bez zmiany kodowania.
- `#include <bits/stdc++.h>` działa także na macOS.

## Pominięte

wxSmith, Fortran, D, Arduino i inne kreatory sprzętowe, skrypty Squirrel, wtyczki, Valgrind, Cppcheck, profiler, edytor szesnastkowy, perspektywy, zmienne globalne, eksport do Makefile. Projekty, które ich używają, można otworzyć, ale nie wszystkie dadzą się zbudować.
