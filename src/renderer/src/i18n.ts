import { useApp } from './store'

const T = {
  // menus
  file: ['Plik', 'File'], edit: ['Edycja', 'Edit'], view: ['Widok', 'View'], search: ['Szukaj', 'Search'], project: ['Projekt', 'Project'],
  buildMenu: ['Uruchom', 'Run'], debugMenu: ['Debuguj', 'Debug'], help: ['Pomoc', 'Help'],
  // commands
  'file.new': ['Nowy projekt, klasa…', 'New project, class…'], 'file.quick': ['Nowy plik', 'New file'], 'file.open': ['Otwórz…', 'Open…'], 'file.openFolder': ['Otwórz folder…', 'Open folder…'],
  'file.save': ['Zapisz', 'Save'], 'file.saveAs': ['Zapisz jako…', 'Save as…'], 'file.saveAll': ['Zapisz wszystko', 'Save all'],
  'file.close': ['Zamknij plik', 'Close file'], 'file.closeAll': ['Zamknij wszystkie pliki', 'Close all files'], 'file.reopen': ['Otwórz ostatnio zamknięty', 'Reopen closed file'],
  'file.settings': ['Ustawienia…', 'Settings…'],
  'edit.undo': ['Cofnij', 'Undo'], 'edit.redo': ['Ponów', 'Redo'], cut: ['Wytnij', 'Cut'], copy: ['Kopiuj', 'Copy'], paste: ['Wklej', 'Paste'], selectAll: ['Zaznacz wszystko', 'Select all'],
  'edit.comment': ['Zakomentuj / odkomentuj', 'Toggle comment'], 'edit.format': ['Sformatuj kod', 'Format code'], 'edit.duplicate': ['Powiel linię', 'Duplicate line'],
  'edit.deleteLine': ['Usuń linię', 'Delete line'], 'edit.moveUp': ['Przenieś linię w górę', 'Move line up'], 'edit.moveDown': ['Przenieś linię w dół', 'Move line down'],
  'edit.nextOccurrence': ['Zaznacz następne wystąpienie', 'Select next occurrence'], 'edit.rename': ['Zmień nazwę symbolu…', 'Rename symbol…'],
  'edit.swap': ['Przełącz .h / .cpp', 'Switch .h / .cpp'], 'edit.bookmark': ['Zakładka w tej linii', 'Toggle bookmark'],
  'edit.nextBookmark': ['Następna zakładka', 'Next bookmark'], 'edit.prevBookmark': ['Poprzednia zakładka', 'Previous bookmark'],
  'edit.foldAll': ['Zwiń wszystko', 'Fold all'], 'edit.unfoldAll': ['Rozwiń wszystko', 'Unfold all'],
  'search.find': ['Znajdź…', 'Find…'], 'search.replace': ['Zamień…', 'Replace…'], 'search.files': ['Znajdź w plikach…', 'Find in files…'],
  'search.line': ['Idź do linii…', 'Go to line…'], 'search.definition': ['Idź do definicji', 'Go to definition'], 'search.references': ['Znajdź użycia', 'Find usages'],
  'view.palette': ['Wszystkie polecenia…', 'All commands…'], 'view.sidebar': ['Panel boczny', 'Side panel'], 'view.bottom': ['Panel dolny', 'Bottom panel'],
  'view.theme': ['Przełącz jasny / ciemny', 'Switch light / dark'], 'view.zoomIn': ['Większy tekst', 'Larger text'], 'view.zoomOut': ['Mniejszy tekst', 'Smaller text'], 'view.zoomReset': ['Domyślny rozmiar tekstu', 'Default text size'],
  'view.exam': ['Bez podpowiedzi', 'No hints'],
  'project.addNew': ['Dodaj nowy plik…', 'Add new file…'], 'project.addExisting': ['Dodaj istniejące pliki…', 'Add existing files…'], 'project.options': ['Opcje projektu…', 'Project options…'], 'project.close': ['Zamknij projekt', 'Close project'],
  'run.buildRun': ['Zbuduj i uruchom', 'Build and run'], 'run.build': ['Zbuduj', 'Build'], 'run.run': ['Uruchom bez budowania', 'Run without building'], 'run.compile': ['Skompiluj bieżący plik', 'Compile current file'],
  'run.rebuild': ['Zbuduj od nowa', 'Rebuild'], 'run.clean': ['Wyczyść', 'Clean'], 'run.stop': ['Zatrzymaj', 'Stop'], 'run.tests': ['Uruchom testy', 'Run tests'],
  'run.nextError': ['Następny błąd', 'Next error'], 'run.prevError': ['Poprzedni błąd', 'Previous error'],
  'debug.start': ['Debuguj / kontynuuj', 'Debug / continue'], 'debug.next': ['Następna linia', 'Next line'], 'debug.stepIn': ['Wejdź do funkcji', 'Step into'], 'debug.stepOut': ['Wyjdź z funkcji', 'Step out'],
  'debug.runTo': ['Uruchom do kursora', 'Run to cursor'], 'debug.pause': ['Wstrzymaj', 'Pause'], 'debug.stop': ['Zakończ debugowanie', 'Stop debugging'],
  'debug.breakpoint': ['Punkt przerwania', 'Toggle breakpoint'], 'debug.clear': ['Usuń wszystkie punkty przerwania', 'Remove all breakpoints'],
  'help.shortcuts': ['Skróty klawiszowe', 'Keyboard shortcuts'], 'help.reference': ['Dokumentacja C++ (cppreference)', 'C++ reference (cppreference)'], 'help.about': ['O programie', 'About'],
  // panels
  files: ['Pliki', 'Files'], symbols: ['Funkcje', 'Outline'], projects: ['Projekty', 'Projects'], folder: ['Folder', 'Folder'],
  console: ['Konsola', 'Console'], problems: ['Błędy', 'Problems'], log: ['Kompilacja', 'Build log'], tests: ['Testy', 'Tests'],
  variables: ['Zmienne', 'Variables'], watches: ['Obserwowane', 'Watches'], callStack: ['Stos wywołań', 'Call stack'], breakpoints: ['Punkty przerwania', 'Breakpoints'],
  sources: ['Źródła', 'Sources'], headers: ['Nagłówki', 'Headers'], others: ['Inne', 'Others'],
  // messages
  noProblems: ['Brak błędów i ostrzeżeń.', 'No errors or warnings.'], noSymbols: ['Tu pojawią się funkcje i klasy z otwartego pliku.', 'Functions and classes of the open file appear here.'],
  noProject: ['Nie otwarto projektu. Do pojedynczego programu nie jest potrzebny.', 'No project is open. You do not need one for a single program.'],
  logEmpty: ['Tu zobaczysz polecenia kompilatora.', 'Compiler commands appear here.'],
  consoleIdle: ['Tu pojawi się wynik programu. Uruchom go klawiszem {0}.', 'Program output appears here. Press {0} to run.'],
  processReturned: ['Program zakończył się z kodem {0}   czas działania: {1} s', 'Process returned {0}   execution time: {1} s'],
  processStopped: ['Zatrzymano program.', 'The program was stopped.'], processKilled: ['Program przerwany sygnałem {0}   czas działania: {1} s', 'The program was ended by signal {0}   execution time: {1} s'],
  debugEnded: ['Debugowanie zakończone.', 'Debugging finished.'], debugWindow: ['Program działa w osobnym oknie konsoli. Tam wpisuj dane.', 'The program runs in its own console window. Type its input there.'],
  running: ['Działa', 'Running'], paused: ['Zatrzymany w linii {0}', 'Paused at line {0}'], building: ['Buduję…', 'Building…'], ready: ['Gotowe', 'Ready'], debugging: ['Program działa', 'Program is running'],
  crashed: ['Program przerwał działanie w tej linii ({0}). Sprawdź wartości zmiennych.', 'The program crashed on this line ({0}). Check the variables.'],
  noVars: ['Brak zmiennych lokalnych.', 'No local variables.'], varsRunning: ['Wartości pojawią się, gdy program się zatrzyma.', 'Values appear when the program pauses.'],
  addWatch: ['Dodaj wyrażenie, np. a + b', 'Add an expression, e.g. a + b'], noBreakpoints: ['Kliknij na lewo od numeru linii, aby dodać.', 'Click left of a line number to add one.'],
  condition: ['Zatrzymaj tylko, gdy warunek jest prawdziwy', 'Pause only when this condition is true'], conditionHint: ['np. i == 5', 'e.g. i == 5'], editCondition: ['Warunek…', 'Condition…'],
  nothingToRun: ['Otwórz plik .cpp lub .c, żeby go uruchomić.', 'Open a .cpp or .c file to run it.'], headerOnly: ['Pliku nagłówkowego nie da się uruchomić. Otwórz plik .cpp.', 'A header file cannot be run. Open a .cpp file.'],
  notRunnable: ['Ten projekt tworzy bibliotekę, więc nie ma czego uruchomić.', 'This project builds a library, so there is nothing to run.'],
  noDebugInfo: ['Wersja „{0}” nie ma danych dla debuggera, używam „{1}”.', '"{0}" has no debug information, using "{1}".'],
  noDebugger: ['Nie znaleziono debuggera (gdb lub lldb).', 'No debugger was found (gdb or lldb).'], debugFailed: ['Nie udało się uruchomić debuggera: {0}', 'The debugger could not start: {0}'],
  notBuilt: ['Program nie został jeszcze zbudowany.', 'The program has not been built yet.'],
  noCompiler: ['Brakuje kompilatora C++', 'No C++ compiler found'], installMac: ['Zainstaluj narzędzia Apple', 'Install Apple tools'], installMacNote: ['Apple udostępnia kompilator za darmo. Otworzy się okno instalacji, potem kliknij „Sprawdź ponownie”.', 'Apple provides the compiler for free. An installer window opens; afterwards click "Check again".'],
  installLinux: ['Wklej to polecenie w terminalu, potem kliknij „Sprawdź ponownie”:', 'Paste this command in a terminal, then click "Check again":'], installWin: ['Zainstaluj CePlus ponownie z kompilatorem albo wskaż własny w ustawieniach.', 'Reinstall CePlus with the compiler, or choose your own in Settings.'],
  checkAgain: ['Sprawdź ponownie', 'Check again'], copied: ['Skopiowano', 'Copied'],
  saveQ: ['Zapisać zmiany w pliku {0}?', 'Save changes to {0}?'], saveManyQ: ['Zapisać zmiany w plikach ({0})?', 'Save changes to {0} files?'], saveNote: ['Bez zapisania zmiany przepadną.', 'Unsaved changes will be lost.'], save: ['Zapisz', 'Save'], dontSave: ['Nie zapisuj', "Don't save"], cancel: ['Anuluj', 'Cancel'], ok: ['OK', 'OK'], create: ['Utwórz', 'Create'], apply: ['Zapisz', 'Save'], close: ['Zamknij', 'Close'], add: ['Dodaj', 'Add'], remove: ['Usuń', 'Remove'],
  changedQ: ['Plik {0} zmienił się poza CePlus', '{0} changed outside CePlus'], changedNote: ['Wczytać wersję z dysku? Twoje niezapisane zmiany przepadną.', 'Load the version from disk? Your unsaved changes will be lost.'], reload: ['Wczytaj z dysku', 'Load from disk'], keepMine: ['Zostaw moją wersję', 'Keep mine'],
  missing: ['Plik nie istnieje: {0}', 'File does not exist: {0}'], openFailed: ['Nie można otworzyć pliku {0}', 'Cannot open {0}'], binary: ['{0} nie jest plikiem tekstowym.', '{0} is not a text file.'], tooLarge: ['{0} jest za duży, żeby go otworzyć.', '{0} is too large to open.'],
  saveFailed: ['Nie udało się zapisać {0}: {1}', 'Could not save {0}: {1}'], exists: ['Taka nazwa już istnieje.', 'This name already exists.'], badName: ['Nazwa nie może być pusta ani zawierać znaków \\ / : * ? " < > |', 'The name cannot be empty or contain \\ / : * ? " < > |'],
  badProject: ['To nie jest poprawny plik projektu Code::Blocks: {0}', 'This is not a valid Code::Blocks project file: {0}'],
  newMenu: ['Nowy', 'New'], newFromTemplate: ['Program z szablonu…', 'Program from a template…'], newNamed: ['Plik nagłówkowy lub inny…', 'Header or other file…'], newClass: ['Klasa…', 'Class…'], converted: ['Plik jest w starym kodowaniu Windows-1250.', 'This file uses the old Windows-1250 encoding.'], convert: ['Zamień na UTF-8', 'Convert to UTF-8'],
  // context
  open: ['Otwórz', 'Open'], rename: ['Zmień nazwę…', 'Rename…'], removeFromProject: ['Usuń z projektu', 'Remove from project'], deleteFile: ['Przenieś do kosza', 'Move to trash'], deleteQ: ['Przenieść {0} do kosza?', 'Move {0} to the trash?'],
  reveal: ['Pokaż w folderze', 'Show in folder'], setActive: ['Ustaw jako aktywny', 'Make active'], newName: ['Nowa nazwa', 'New name'], closeOthers: ['Zamknij pozostałe', 'Close others'], copyPath: ['Kopiuj ścieżkę', 'Copy path'],
  // new dialog
  newTitle: ['Nowy', 'New'], program: ['Program', 'Program'], programNote: ['Jeden plik .cpp', 'A single .cpp file'], projectNote: ['Kilka plików, format .cbp z Code::Blocks', 'Several files, in the .cbp format of Code::Blocks'],
  fileNote: ['Plik .cpp, .c lub .h', 'A .cpp, .c or .h file'], className: ['Nazwa klasy', 'Class name'], klass: ['Klasa', 'Class'], classNote: ['Para plików .h i .cpp', 'A pair of .h and .cpp files'], startFrom: ['Szablon', 'Template'], name: ['Nazwa', 'Name'], where: ['Folder', 'Folder'], change: ['Zmień…', 'Change…'], addTo: ['Zostanie dodany do projektu {0}', 'It will be added to the project {0}'], plainFile: ['Plik', 'File'],
  // start page
  recent: ['Ostatnio otwierane', 'Recent'], examples: ['Przykłady', 'Examples'], noRecent: ['Brak', 'None yet'], newProgram: ['Nowy program', 'New program'], newProject: ['Nowy projekt', 'New project'], openFile: ['Otwórz plik lub projekt', 'Open file or project'],
  // settings
  settings: ['Ustawienia', 'Settings'], look: ['Wygląd', 'Appearance'], editor: ['Edytor', 'Editor'], compiler: ['Kompilator', 'Compiler'], language: ['Język', 'Language'], theme: ['Motyw', 'Theme'], dark: ['Ciemny', 'Dark'], light: ['Jasny', 'Light'], system: ['Systemowy', 'System'],
  fontSize: ['Rozmiar tekstu', 'Text size'], tabSize: ['Szerokość wcięcia', 'Indent width'], wordWrap: ['Zawijaj długie linie', 'Wrap long lines'], minimap: ['Podgląd całego pliku z boku', 'Show file overview'], autoSave: ['Zapisuj automatycznie', 'Save automatically'], formatOnSave: ['Formatuj kod przy zapisie', 'Format code on save'],
  braces: ['Klamra otwierająca', 'Opening brace'], newline: ['W nowej linii', 'On a new line'], sameline: ['W tej samej linii', 'On the same line'], suggestions: ['Podpowiadaj podczas pisania', 'Suggest while typing'], liveErrors: ['Pokazuj błędy podczas pisania', 'Show errors while typing'],
  examNote: ['Wyłącza podpowiedzi, błędy na żywo i objaśnienia. Zostaje sam kompilator.', 'Turns off suggestions, live errors and explanations. Only the compiler is left.'],
  cppStandard: ['Wersja C++', 'C++ version'], cStandard: ['Wersja C', 'C version'], warnings: ['Ostrzeżenia', 'Warnings'], warnOff: ['Wyłączone', 'Off'], warnNormal: ['Zwykłe', 'Normal'], warnStrict: ['Dokładne', 'Strict'], sanitize: ['Wykrywaj błędy pamięci (wolniejszy program)', 'Detect memory errors (slower program)'],
  foundCompiler: ['Znaleziony kompilator', 'Compiler in use'], chooseCompiler: ['Wskaż inny…', 'Choose another…'], automatic: ['Wykryj automatycznie', 'Detect automatically'], workFolder: ['Folder na programy', 'Folder for programs'], defaultsNote: ['Opcje działają dla pojedynczych plików i dla projektów. Projekt może mieć własne w Projekt → Opcje projektu.', 'These options apply to single files and projects. A project can have its own in Project → Project options.'],
  // project options
  projectOptions: ['Opcje projektu', 'Project options'], target: ['Wersja', 'Target'], optimize: ['Optymalizacja', 'Optimisation'], optNone: ['Brak (do debugowania)', 'None (for debugging)'], optOn: ['Szybki program', 'Fast program'], optDefault: ['Domyślnie', 'Default'], args: ['Argumenty programu', 'Program arguments'], workingDir: ['Folder roboczy', 'Working folder'], workingDirNote: ['Tu program szuka plików z danymi.', 'The program looks for data files here.'], libs: ['Biblioteki', 'Libraries'], includeDirs: ['Foldery nagłówków', 'Include folders'], extraFlags: ['Dodatkowe opcje kompilatora', 'Extra compiler options'], commaNote: ['Oddziel przecinkami', 'Separate with commas'],
  // lessons
  learn: ['Kurs', 'Course'], 'help.learn': ['Kurs C++', 'C++ course'], learnNote: ['Od pierwszego programu do zadań maturalnych', 'From a first program to exam tasks'],
  learnProgress: ['Ukończone: {0} z {1}', 'Finished: {0} of {1}'], learnStart: ['Zacznij kurs', 'Start the course'], learnGoOn: ['Kontynuuj', 'Continue'], learnAll: ['Wszystkie lekcje', 'All lessons'], lessonN: ['Lekcja {0} z {1}', 'Lesson {0} of {1}'],
  lessonTask: ['Zadanie', 'Task'], lessonCheck: ['Sprawdź', 'Check'], lessonHint: ['Podpowiedź', 'Hint'], lessonSolution: ['Pokaż rozwiązanie', 'Show solution'], lessonNext: ['Następna lekcja', 'Next lesson'], lessonDone: ['Dobrze.', 'Correct.'],
  lessonAllDone: ['To była ostatnia lekcja kursu.', 'That was the last lesson of the course.'], lessonNot: ['Wynik się nie zgadza. Porównanie jest na karcie Testy.', 'The output does not match. See the Tests tab.'],
  lessonReset: ['Zacznij od nowa', 'Start over'], lessonResetQ: ['Zacząć tę lekcję od nowa?', 'Start this lesson over?'], lessonResetNote: ['Twój kod w tej lekcji zostanie zastąpiony początkowym.', 'Your code in this lesson will be replaced with the starting code.'],
  // introduction
  'help.tour': ['Przewodnik po programie', 'Quick tour'], tourNext: ['Dalej', 'Next'], tourBack: ['Wstecz', 'Back'], tourSkip: ['Pomiń', 'Skip'], tourEnd: ['Zaczynamy', 'Start coding'],
  tourEditor: ['Tu piszesz kod', 'Write your code here'], tourEditorText: ['Pierwszy program już jest, wypisuje „Witaj, świecie!”. Możesz go od razu zmieniać.', 'Your first program is already here and prints "Hello, world!". Change it as you like.'],
  tourRun: ['Uruchamianie', 'Running'], tourRunText: ['Ten przycisk kompiluje program i go włącza. To samo robi klawisz {1}.', 'This button compiles the program and starts it. {1} does the same.'],
  tourConsole: ['Konsola', 'Console'], tourConsoleText: ['Tu widać, co wypisał program. Gdy czeka na dane z cin, kliknij tu i je wpisz.', 'This is what your program prints. When it waits for cin, click here and type.'],
  tourProblems: ['Błędy', 'Problems'], tourProblemsText: ['Jeśli program się nie skompiluje, tu będzie napisane, co jest nie tak. Kliknięcie błędu przenosi do właściwej linii.', 'If the program does not compile, this tab says what is wrong. Click an error to jump to its line.'],
  tourDebug: ['Debugowanie', 'Debugging'], tourDebugText: ['Kliknij z lewej strony numeru linii, żeby postawić czerwoną kropkę. Program się na niej zatrzyma i pokaże wartości zmiennych.', 'Click left of a line number to set a red dot. The program stops there and shows the values of its variables.'],
  tourFiles: ['Pliki', 'Files'], tourFilesText: ['Twoje programy i projekty. Obok jest lista funkcji z otwartego pliku i wyszukiwarka.', 'Your programs and projects. Next to it are the outline of the open file and search.'],
  tourLearn: ['Kurs', 'Course'], tourLearnText: ['Krótkie lekcje po kolei: od cout i cin po NWD, sortowanie i pliki. Każda ma zadanie, które program sprawdza. Obok są zadania maturalne.', 'Short lessons in order: from cout and cin to GCD, sorting and files. Each has a task that is checked for you. Exam tasks are next to it.'],
  tourSettings: ['Ustawienia', 'Settings'], tourSettingsText: ['Wygląd, edytor i opcje kompilatora. Ten przewodnik znajdziesz później w menu Pomoc.', 'Appearance, editor and compiler options. You can find this tour later in the Help menu.'],
  // short labels and explanations on the toolbar
  exam: ['Matura', 'Exam'], tidy: ['Formatuj', 'Format'], goOn: ['Kontynuuj', 'Continue'], startNote: ['Edytor C i C++', 'C and C++ editor'],
  tipNew: ['Program, projekt, plik albo klasa', 'A program, project, file or class'], tipOpen: ['Plik albo projekt, także z Code::Blocks', 'A file or project, also from Code::Blocks'],
  tipBuild: ['Tylko kompiluje, bez uruchamiania', 'Only compiles, does not run'], tipRun: ['Kompiluje i od razu włącza program', 'Compiles and starts the program'], tipDebug: ['Uruchamia program i zatrzymuje go na czerwonych kropkach', 'Runs the program and stops it at the red dots'],
  tipGoOn: ['Działa dalej, do następnej czerwonej kropki', 'Runs on to the next red dot'], tipNext: ['Wykonuje jedną linię', 'Runs one line'], tipStepIn: ['Przechodzi do środka wywoływanej funkcji', 'Goes inside the called function'], tipStepOut: ['Kończy funkcję i wraca tam, skąd ją wywołano', 'Finishes the function and returns to its caller'], tipRunTo: ['Działa do linii, w której jest kursor', 'Runs to the line with the cursor'],
  tipTidy: ['Poprawia wcięcia i odstępy', 'Fixes indents and spacing'],
  'edit.blockComment': ['Komentarz blokowy /* */', 'Block comment /* */'], 'edit.upper': ['Zamień na wielkie litery', 'To upper case'], 'edit.lower': ['Zamień na małe litery', 'To lower case'],
  'run.args': ['Argumenty programu…', 'Program arguments…'], 'run.settings': ['Ustawienia kompilatora…', 'Compiler settings…'],
  runTab: ['Uruchamianie', 'Running'], codeColors: ['Kolory kodu', 'Code colours'], likeCodeBlocks: ['Jak w Code::Blocks', 'Like Code::Blocks'], codeFont: ['Czcionka kodu', 'Code font'], systemFont: ['Systemowa', 'System'],
  lineNumbers: ['Numery linii', 'Line numbers'], showSpaces: ['Pokazuj spacje i tabulatory', 'Show spaces and tabs'], optimizeAll: ['Optymalizacja', 'Optimisation'], optimizeNote: ['Szybszy program, ale debugger może przeskakiwać linie.', 'A faster program, but the debugger may skip lines.'],
  defines: ['Definicje (#define)', 'Definitions (#define)'], linkLibs: ['Biblioteki do dołączenia', 'Libraries to link'], linkLibsNote: ['Dla pojedynczych plików', 'For single files'], argsNote: ['Trafiają do argv. Dla pojedynczych plików; projekt ma własne.', 'Passed in argv. For single files; a project has its own.'],
  // tests
  testsNote: ['Test to dane wejściowe i wynik, jaki program powinien dla nich wypisać.', 'A test is an input and the output the program should print for it.'], addTest: ['Dodaj test', 'Add test'], input: ['Dane wejściowe', 'Input'], expected: ['Oczekiwany wynik', 'Expected output'], actual: ['Wynik programu', 'Program output'], runAll: ['Sprawdź wszystkie', 'Check all'], test: ['Test', 'Test'],
  pass: ['Dobrze', 'Passed'], fail: ['Zły wynik', 'Wrong output'], timeout: ['Za długo', 'Too slow'], crash: ['Błąd działania', 'Crashed'], useActual: ['Przyjmij jako oczekiwany', 'Use as expected'],
  // search
  searchPlaceholder: ['Szukaj w plikach', 'Find in files'], replaceWith: ['Zamień na', 'Replace with'], replaceAll: ['Zamień wszystkie', 'Replace all'], replaceQ: ['Zamienić {0} wystąpień w {1} plikach?', 'Replace {0} matches in {1} files?'], replaceNote: ['Zmiany zostaną od razu zapisane w plikach.', 'The changes are written to the files right away.'], results: ['Wyniki: {0}', 'Results: {0}'], noResults: ['Nic nie znaleziono.', 'Nothing found.'], badRegex: ['Niepoprawne wyrażenie regularne.', 'Invalid regular expression.'], matchCase: ['Wielkość liter', 'Match case'], wholeWord: ['Całe słowa', 'Whole words'], regex: ['Wyrażenie regularne', 'Regular expression'],
  // status / other
  line: ['Lin {0}, kol {1}', 'Ln {0}, Col {1}'], examOn: ['Bez podpowiedzi', 'No hints'], palettePlaceholder: ['Wpisz nazwę polecenia', 'Type a command name'], openAs: ['Zapisz z kodowaniem', 'Encoding'], hintsOff: ['Podpowiedzi niedostępne', 'Hints unavailable'],
  aboutText: ['Edytor C i C++ do nauki, zgodny z projektami Code::Blocks. Licencja GPL-3.0. Projekt niezależny od zespołu Code::Blocks.', 'A C and C++ editor for learning, compatible with Code::Blocks projects. GPL-3.0 licence. Not affiliated with the Code::Blocks team.'],
  errors: ['Błędy: {0}', 'Errors: {0}'], warningsN: ['Ostrzeżenia: {0}', 'Warnings: {0}'], swapNone: ['Nie znaleziono pary dla tego pliku.', 'No matching file was found.'], usages: ['Użycia', 'Usages'], more: ['Więcej', 'More'], stopFirst: ['Najpierw zakończ debugowanie.', 'Stop debugging first.'],
  // start window, saving, exam and other additions of version 1.2
  'file.start': ['Okno startowe…', 'Start window…'], 'file.print': ['Drukuj…', 'Print…'], 'file.reveal': ['Pokaż plik w folderze', 'Show file in folder'], 'file.quit': ['Zakończ', 'Quit'],
  'edit.clearBookmarks': ['Usuń wszystkie zakładki', 'Clear all bookmarks'], 'edit.complete': ['Pokaż podpowiedzi', 'Show suggestions'], 'edit.trim': ['Usuń spacje na końcach linii', 'Trim trailing spaces'],
  'search.next': ['Znajdź następne', 'Find next'], 'search.prev': ['Znajdź poprzednie', 'Find previous'], 'search.goFile': ['Idź do pliku…', 'Go to file…'], 'search.goFunction': ['Idź do funkcji…', 'Go to function…'],
  'search.bracket': ['Idź do pary nawiasu', 'Go to matching bracket'], 'search.back': ['Poprzednie miejsce', 'Go back'], 'search.forward': ['Następne miejsce', 'Go forward'],
  'view.nextTab': ['Następna karta', 'Next tab'], 'view.prevTab': ['Poprzednia karta', 'Previous tab'], 'view.full': ['Pełny ekran', 'Full screen'],
  'project.workspace': ['Zapisz projekty jako workspace…', 'Save projects as workspace…'], 'debug.watch': ['Obserwuj zaznaczone wyrażenie', 'Watch selected expression'], watchAdded: ['Obserwowane: {0}', 'Watching: {0}'],
  'exam.open': ['Zadania maturalne', 'Exam tasks'], 'exam.start': ['Próbna matura…', 'Mock exam…'], 'exam.finish': ['Zakończ i sprawdź…', 'Finish and check…'],
  space: ['Spacja', 'Space'], updateReady: ['Jest nowa wersja: CePlus {0}', 'A new version is ready: CePlus {0}'], updateGet: ['Zainstaluj', 'Install'], updateShort: ['Zainstaluj wersję {0}', 'Install version {0}'], updateLoading: ['Pobieranie {0}%', 'Downloading {0}%'],
  updateStarted: ['Pobieram CePlus {0}. Potem program sam uruchomi się ponownie.', 'Downloading CePlus {0}. The program will then restart by itself.'],
  updateStartedWin: ['Pobieram CePlus {0}. Potem program zamknie się i po minucie lub dwóch uruchomi ponownie.', 'Downloading CePlus {0}. The program will then close and start again after a minute or two.'],
  updateWaits: ['CePlus {0} jest gotowy do instalacji', 'CePlus {0} is ready to install'], updateRestart: ['Uruchom ponownie', 'Restart'],
  updateByHand: ['Tę wersję programu trzeba zaktualizować ze strony', 'This copy of the program has to be updated from the web page'],
  updateFailed: ['Nie udało się zainstalować nowej wersji. Obecna działa dalej.', 'The new version could not be installed. This one still works.'], updateWeb: ['Otwórz stronę', 'Open web page'],
  untitled: ['Bez nazwy', 'Untitled'], recovered: ['Odzyskano plik, który nie był zapisany.', 'An unsaved file was recovered.'], savedAs: ['Zapisano {0}', 'Saved {0}'],
  fileFilter: ['Wpisz nazwę pliku', 'Type a file name'], symbolFilter: ['Wpisz nazwę funkcji lub klasy', 'Type a function or class name'],
  welcome: ['Nad czym chcesz pracować?', 'What do you want to work on?'], goOnLast: ['Kontynuuj', 'Continue'], goOnFiles: ['Ostatnio otwarte pliki: {0}', 'Files open last time: {0}'], projectN: ['Projekt {0}', 'Project {0}'],
  newProjectNote: ['Folder z kilkoma plikami, format .cbp', 'A folder with several files, .cbp format'], newFile: ['Nowy plik', 'New file'], newFileNote: ['Pojedynczy program .cpp', 'A single .cpp program'],
  openShort: ['Otwórz', 'Open'], openNote: ['Plik lub projekt z dysku', 'A file or project from the disk'], openFolderShort: ['Otwórz folder', 'Open folder'], openFolderNote: ['Pracuj w nim i zapisuj w nim pliki', 'Work in it and save your files there'], examNoteShort: ['Sprawdzane zadania i próbna matura na czas', 'Marked tasks and a timed mock exam'],
  noRecentYet: ['Tu pojawią się Twoje projekty i pliki.', 'Your projects and files will appear here.'], showAtStart: ['Pokazuj to okno przy starcie', 'Show this window at start'], startScreen: ['Po uruchomieniu', 'At start'], startAsk: ['Okno startowe', 'Start window'], startLast: ['Ostatnio otwarte pliki', 'Files from last time'],
  saveTitle: ['Zapisz plik', 'Save file'], saveCopyTitle: ['Zapisz jako', 'Save as'], saveRun: ['Program trzeba zapisać, zanim się uruchomi. Wystarczy raz.', 'The program has to be saved before it can run. Only once.'], fileName: ['Nazwa pliku', 'File name'], fileType: ['Rodzaj', 'Type'],
  typeCpp: ['Program C++ (.cpp)', 'C++ program (.cpp)'], typeC: ['Program C (.c)', 'C program (.c)'], typeH: ['Nagłówek (.h)', 'Header (.h)'], typeTxt: ['Tekst (.txt)', 'Text (.txt)'], joinProject: ['Dodaj do projektu {0}', 'Add to project {0}'], replaceFile: ['Zastąp plik', 'Replace file'], willReplace: ['Plik {0} już tu jest. Zapis go zastąpi.', 'There is already a file {0} here. Saving will replace it.'], saveRunBtn: ['Zapisz i uruchom', 'Save and run'],
  willCreate: ['Powstanie: {0}', 'Creates: {0}'], encoding: ['Kodowanie pliku', 'File encoding'], eolTitle: ['Koniec linii', 'Line ending'], eolWin: ['Windows (CRLF)', 'Windows (CRLF)'], eolUnix: ['Linux i macOS (LF)', 'Linux and macOS (LF)'],
  examTasks: ['Zadania', 'Tasks'], examIntro: ['Zadania w stylu maturalnym: plik z danymi, trzy pytania, odpowiedzi w pliku. Napisane dla CePlus, nie pochodzą z arkuszy CKE.', 'Exam-style tasks: a data file, three questions, answers in a file. Written for CePlus, not taken from official papers.'],
  examMock: ['Próbna matura', 'Mock exam'], examMockNote: ['Losowe zadania na czas, bez podpowiedzi. Wynik na koniec.', 'Random tasks against the clock, without hints. Marked at the end.'], examSetup: ['Ustaw czas i liczbę zadań. Podpowiedzi, błędy na żywo i kurs będą wyłączone do końca.', 'Choose the time and the number of tasks. Suggestions, live errors and the course are off until the end.'],
  examCount: ['Liczba zadań', 'Number of tasks'], examTime: ['Czas', 'Time'], examTimeNote: ['Cała matura z informatyki trwa 210 minut i obejmuje też inne zadania.', 'The whole Polish exam takes 210 minutes and includes other tasks too.'], minutesN: ['{0} min', '{0} min'], begin: ['Zacznij', 'Begin'], examKeeps: ['Czas płynie także po zamknięciu programu. Wcześniejsze rozwiązania tych zadań zostaną zachowane w osobnych plikach.', 'The clock keeps running when the program is closed. Earlier solutions of these tasks are kept in separate files.'],
  examLeft: ['Pozostało {0}', '{0} left'], examEnd: ['Zakończ i sprawdź', 'Finish and check'], examEndQ: ['Zakończyć próbną maturę?', 'Finish the mock exam?'], examEndNote: ['Programy zostaną uruchomione i ocenione.', 'Your programs will be run and marked.'], examGoOn: ['Piszę dalej', 'Keep working'], examResult: ['Wynik próbnej matury', 'Mock exam result'], examTimeUp: ['Czas minął.', 'Time is up.'], examTook: ['Czas pracy: {0} min', 'Time used: {0} min'],
  points: ['{0} / {1} pkt', '{0} / {1} pts'], pointsN: ['{0} pkt', '{0} pts'], examAll: ['Wszystkie zadania', 'All tasks'], examFiles: ['Pliki', 'Files'], examData: ['dane do zadania', 'the data'], examSample: ['mały przykład', 'a small sample'], examSampleGives: ['Dla przykładu:', 'For the sample:'], examQuestions: ['Pytania', 'Questions'], examAnswers: ['Odpowiedzi zapisz w {0}, każdą w osobnej linii po numerze: 1. 2. 3.', 'Write the answers to {0}, each on its own line after its number: 1. 2. 3.'],
  examYours: ['Twoja odpowiedź: {0}', 'Your answer: {0}'], examNoAnswer: ['Brak odpowiedzi', 'No answer'], examShowAnswers: ['Pokaż odpowiedzi', 'Show answers'], examResetNote: ['Twój program w tym zadaniu zostanie zastąpiony początkowym.', 'Your program for this task will be replaced with the starting one.'],
  examBuild: ['Program się nie kompiluje.', 'The program does not compile.'], examCrash: ['Program przerwał działanie, zanim zapisał odpowiedzi.', 'The program crashed before writing any answers.'], examTimeout: ['Program działał dłużej niż 5 sekund.', 'The program ran for more than 5 seconds.'], examNofile: ['W pliku z odpowiedziami nic nie ma.', 'The answers file is empty.'], examChecking: ['Sprawdzam…', 'Checking…'], examReview: ['Zobacz zadanie', 'View task'],
   tourSave: ['Zapisywanie', 'Saving'], tourSaveText: ['Za pierwszym razem wpisujesz nazwę i wybierasz folder, a program zapisuje się jako .cpp. Skrót: {0}.', 'The first time you type a name and choose a folder, and the program is saved as .cpp. Shortcut: {0}.'],
} satisfies Record<string, [string, string]>

export type Key = keyof typeof T
const index = () => (useApp.getState().settings.lang === 'pl' ? 0 : 1)

export function t(key: Key, ...args: (string | number)[]): string {
  return T[key][index()].replace(/\{(\d)\}/g, (_, i) => String(args[+i] ?? ''))
}
/** Re-renders the component when the language changes. */
export function useT() {
  useApp((s) => s.settings.lang)
  return t
}
