import { useApp } from './store'

const T = {
  // menus
  file: ['Plik', 'File'], edit: ['Edycja', 'Edit'], view: ['Widok', 'View'], search: ['Szukaj', 'Search'], project: ['Projekt', 'Project'],
  buildMenu: ['Uruchom', 'Run'], debugMenu: ['Debuguj', 'Debug'], help: ['Pomoc', 'Help'],
  // commands
  'file.new': ['Nowy…', 'New…'], 'file.quick': ['Nowy program C++', 'New C++ program'], 'file.open': ['Otwórz…', 'Open…'], 'file.openFolder': ['Otwórz folder…', 'Open folder…'],
  'file.save': ['Zapisz', 'Save'], 'file.saveAs': ['Zapisz jako…', 'Save as…'], 'file.saveAll': ['Zapisz wszystko', 'Save all'],
  'file.close': ['Zamknij plik', 'Close file'], 'file.closeAll': ['Zamknij wszystkie pliki', 'Close all files'], 'file.reopen': ['Otwórz ostatnio zamknięty', 'Reopen closed file'],
  'file.settings': ['Ustawienia…', 'Settings…'],
  'edit.undo': ['Cofnij', 'Undo'], 'edit.redo': ['Ponów', 'Redo'], cut: ['Wytnij', 'Cut'], copy: ['Kopiuj', 'Copy'], paste: ['Wklej', 'Paste'], selectAll: ['Zaznacz wszystko', 'Select all'],
  'edit.comment': ['Zakomentuj / odkomentuj', 'Toggle comment'], 'edit.format': ['Uporządkuj kod', 'Tidy up code'], 'edit.duplicate': ['Powiel linię', 'Duplicate line'],
  'edit.deleteLine': ['Usuń linię', 'Delete line'], 'edit.moveUp': ['Przenieś linię w górę', 'Move line up'], 'edit.moveDown': ['Przenieś linię w dół', 'Move line down'],
  'edit.nextOccurrence': ['Zaznacz następne wystąpienie', 'Select next occurrence'], 'edit.rename': ['Zmień nazwę symbolu…', 'Rename symbol…'],
  'edit.swap': ['Przełącz .h / .cpp', 'Switch .h / .cpp'], 'edit.bookmark': ['Zakładka w tej linii', 'Toggle bookmark'],
  'edit.nextBookmark': ['Następna zakładka', 'Next bookmark'], 'edit.prevBookmark': ['Poprzednia zakładka', 'Previous bookmark'],
  'edit.foldAll': ['Zwiń wszystko', 'Fold all'], 'edit.unfoldAll': ['Rozwiń wszystko', 'Unfold all'],
  'search.find': ['Znajdź…', 'Find…'], 'search.replace': ['Zamień…', 'Replace…'], 'search.files': ['Znajdź w plikach…', 'Find in files…'],
  'search.line': ['Idź do linii…', 'Go to line…'], 'search.definition': ['Idź do definicji', 'Go to definition'], 'search.references': ['Znajdź użycia', 'Find usages'],
  'view.palette': ['Wszystkie polecenia…', 'All commands…'], 'view.sidebar': ['Panel boczny', 'Side panel'], 'view.bottom': ['Panel dolny', 'Bottom panel'],
  'view.theme': ['Przełącz jasny / ciemny', 'Switch light / dark'], 'view.zoomIn': ['Większy tekst', 'Larger text'], 'view.zoomOut': ['Mniejszy tekst', 'Smaller text'], 'view.zoomReset': ['Domyślny rozmiar tekstu', 'Default text size'],
  'view.exam': ['Tryb egzaminu', 'Exam mode'],
  'project.addNew': ['Dodaj nowy plik…', 'Add new file…'], 'project.addExisting': ['Dodaj istniejące pliki…', 'Add existing files…'], 'project.options': ['Opcje projektu…', 'Project options…'], 'project.close': ['Zamknij projekt', 'Close project'],
  'run.buildRun': ['Zbuduj i uruchom', 'Build and run'], 'run.build': ['Zbuduj', 'Build'], 'run.run': ['Uruchom bez budowania', 'Run without building'], 'run.compile': ['Skompiluj bieżący plik', 'Compile current file'],
  'run.rebuild': ['Zbuduj od nowa', 'Rebuild'], 'run.clean': ['Wyczyść', 'Clean'], 'run.stop': ['Zatrzymaj', 'Stop'], 'run.tests': ['Uruchom testy', 'Run tests'],
  'run.nextError': ['Następny błąd', 'Next error'], 'run.prevError': ['Poprzedni błąd', 'Previous error'],
  'debug.start': ['Debuguj / kontynuuj', 'Debug / continue'], 'debug.next': ['Następna linia', 'Next line'], 'debug.stepIn': ['Wejdź do funkcji', 'Step into'], 'debug.stepOut': ['Wyjdź z funkcji', 'Step out'],
  'debug.runTo': ['Uruchom do kursora', 'Run to cursor'], 'debug.pause': ['Wstrzymaj', 'Pause'], 'debug.stop': ['Zakończ debugowanie', 'Stop debugging'],
  'debug.breakpoint': ['Punkt przerwania', 'Toggle breakpoint'], 'debug.clear': ['Usuń wszystkie punkty przerwania', 'Remove all breakpoints'],
  'help.shortcuts': ['Skróty klawiszowe', 'Keyboard shortcuts'], 'help.reference': ['Dokumentacja C++ (cppreference)', 'C++ reference (cppreference)'], 'help.about': ['O programie', 'About'],
  // panels
  files: ['Pliki', 'Files'], symbols: ['Symbole', 'Symbols'], projects: ['Projekty', 'Projects'], folder: ['Folder', 'Folder'],
  console: ['Konsola', 'Console'], problems: ['Problemy', 'Problems'], log: ['Przebieg budowania', 'Build log'], tests: ['Testy', 'Tests'],
  variables: ['Zmienne', 'Variables'], watches: ['Obserwowane', 'Watches'], callStack: ['Stos wywołań', 'Call stack'], breakpoints: ['Punkty przerwania', 'Breakpoints'],
  sources: ['Źródła', 'Sources'], headers: ['Nagłówki', 'Headers'], others: ['Inne', 'Others'],
  // messages
  noProblems: ['Brak błędów i ostrzeżeń.', 'No errors or warnings.'], noSymbols: ['Tu pojawią się funkcje i klasy z otwartego pliku.', 'Functions and classes of the open file appear here.'],
  noProject: ['Nie otwarto projektu. Do pojedynczego programu nie jest potrzebny.', 'No project is open. You do not need one for a single program.'],
  logEmpty: ['Tu zobaczysz polecenia kompilatora.', 'Compiler commands appear here.'],
  consoleIdle: ['Naciśnij F9, aby uruchomić program. Tu zobaczysz jego wynik i tu wpiszesz dane.', 'Press F9 to run your program. Its output appears here, and you type its input here.'],
  processReturned: ['Program zakończył się z kodem {0}   czas działania: {1} s', 'Process returned {0}   execution time: {1} s'],
  processStopped: ['Zatrzymano program.', 'The program was stopped.'], processKilled: ['Program przerwany sygnałem {0}   czas działania: {1} s', 'The program was ended by signal {0}   execution time: {1} s'],
  debugEnded: ['Debugowanie zakończone.', 'Debugging finished.'], debugWindow: ['Program działa w osobnym oknie konsoli. Tam wpisuj dane.', 'The program runs in its own console window. Type its input there.'],
  running: ['Działa', 'Running'], paused: ['Zatrzymany w linii {0}', 'Paused at line {0}'], building: ['Buduję…', 'Building…'], ready: ['Gotowe', 'Ready'], debugging: ['Program działa', 'Program is running'],
  crashed: ['Program się zepsuł w tej linii ({0}). Sprawdź wartości zmiennych obok.', 'The program crashed on this line ({0}). Check the variable values on the right.'],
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
  converted: ['Plik jest w starym kodowaniu Windows-1250.', 'This file uses the old Windows-1250 encoding.'], convert: ['Zamień na UTF-8', 'Convert to UTF-8'],
  // context
  open: ['Otwórz', 'Open'], rename: ['Zmień nazwę…', 'Rename…'], removeFromProject: ['Usuń z projektu', 'Remove from project'], deleteFile: ['Przenieś do kosza', 'Move to trash'], deleteQ: ['Przenieść {0} do kosza?', 'Move {0} to the trash?'],
  reveal: ['Pokaż w folderze', 'Show in folder'], setActive: ['Ustaw jako aktywny', 'Make active'], newName: ['Nowa nazwa', 'New name'], closeOthers: ['Zamknij pozostałe', 'Close others'], copyPath: ['Kopiuj ścieżkę', 'Copy path'],
  // new dialog
  newTitle: ['Co chcesz utworzyć?', 'What do you want to create?'], program: ['Program', 'Program'], programNote: ['Jeden plik. Najlepszy wybór na lekcję.', 'One file. The best choice for a lesson.'], projectNote: ['Kilka plików w osobnym folderze, zgodny z Code::Blocks.', 'Several files in their own folder, compatible with Code::Blocks.'],
  fileNote: ['Plik .cpp, .c lub .h', 'A .cpp, .c or .h file'], className: ['Nazwa klasy', 'Class name'], klass: ['Klasa', 'Class'], classNote: ['Para plików .h i .cpp', 'A pair of .h and .cpp files'], startFrom: ['Zacznij od', 'Start from'], name: ['Nazwa', 'Name'], where: ['Folder', 'Folder'], change: ['Zmień…', 'Change…'], addTo: ['Zostanie dodany do projektu {0}', 'It will be added to the project {0}'], plainFile: ['Plik', 'File'],
  // start page
  welcome: ['Co dziś programujemy?', 'What are we coding today?'], recent: ['Ostatnio otwierane', 'Recent'], examples: ['Zacznij od przykładu', 'Start from an example'], noRecent: ['Tu pojawią się Twoje programy i projekty.', 'Your programs and projects appear here.'], newProgram: ['Nowy program', 'New program'], newProject: ['Nowy projekt', 'New project'], openFile: ['Otwórz plik lub projekt', 'Open file or project'],
  // settings
  settings: ['Ustawienia', 'Settings'], look: ['Wygląd', 'Appearance'], editor: ['Edytor', 'Editor'], compiler: ['Kompilator', 'Compiler'], language: ['Język', 'Language'], theme: ['Motyw', 'Theme'], dark: ['Ciemny', 'Dark'], light: ['Jasny', 'Light'], system: ['Systemowy', 'System'],
  fontSize: ['Rozmiar tekstu', 'Text size'], tabSize: ['Szerokość wcięcia', 'Indent width'], wordWrap: ['Zawijaj długie linie', 'Wrap long lines'], minimap: ['Podgląd całego pliku z boku', 'Show file overview'], autoSave: ['Zapisuj automatycznie', 'Save automatically'], formatOnSave: ['Porządkuj kod przy zapisie', 'Tidy up code on save'],
  braces: ['Klamra otwierająca', 'Opening brace'], newline: ['W nowej linii', 'On a new line'], sameline: ['W tej samej linii', 'On the same line'], suggestions: ['Podpowiadaj podczas pisania', 'Suggest while typing'], liveErrors: ['Pokazuj błędy podczas pisania', 'Show errors while typing'],
  examNote: ['Wyłącza podpowiedzi, błędy na żywo i objaśnienia, żeby ćwiczyć jak na maturze.', 'Turns off suggestions, live errors and explanations, to practise as in an exam.'],
  cppStandard: ['Wersja C++', 'C++ version'], cStandard: ['Wersja C', 'C version'], warnings: ['Ostrzeżenia', 'Warnings'], warnOff: ['Wyłączone', 'Off'], warnNormal: ['Zwykłe', 'Normal'], warnStrict: ['Dokładne', 'Strict'], sanitize: ['Wykrywaj błędy pamięci (wolniejszy program)', 'Detect memory errors (slower program)'],
  foundCompiler: ['Znaleziony kompilator', 'Compiler in use'], chooseCompiler: ['Wskaż inny…', 'Choose another…'], automatic: ['Wykryj automatycznie', 'Detect automatically'], workFolder: ['Folder na programy', 'Folder for programs'], defaultsNote: ['Dotyczy pojedynczych plików oraz projektów bez własnych ustawień.', 'Applies to single files and to projects without their own settings.'],
  // project options
  projectOptions: ['Opcje projektu', 'Project options'], target: ['Wersja', 'Target'], optimize: ['Optymalizacja', 'Optimisation'], optNone: ['Brak (do debugowania)', 'None (for debugging)'], optOn: ['Szybki program', 'Fast program'], optDefault: ['Domyślnie', 'Default'], args: ['Argumenty programu', 'Program arguments'], workingDir: ['Folder roboczy', 'Working folder'], workingDirNote: ['Tu program szuka plików z danymi.', 'The program looks for data files here.'], libs: ['Biblioteki', 'Libraries'], includeDirs: ['Foldery nagłówków', 'Include folders'], extraFlags: ['Dodatkowe opcje kompilatora', 'Extra compiler options'], commaNote: ['Oddziel przecinkami', 'Separate with commas'],
  // lessons
  learn: ['Nauka', 'Learn'], 'help.learn': ['Kurs C++ krok po kroku', 'C++ course, step by step'], learnNote: ['Krótkie lekcje z przykładami i zadaniami, które CePlus sprawdza', 'Short lessons with samples and tasks that CePlus checks for you'],
  learnProgress: ['Ukończone: {0} z {1}', 'Finished: {0} of {1}'], learnStart: ['Zacznij kurs', 'Start the course'], learnGoOn: ['Kontynuuj', 'Continue'], learnAll: ['Wszystkie lekcje', 'All lessons'], lessonN: ['Lekcja {0} z {1}', 'Lesson {0} of {1}'],
  lessonTask: ['Zadanie', 'Task'], lessonCheck: ['Sprawdź', 'Check'], lessonHint: ['Podpowiedź', 'Hint'], lessonSolution: ['Pokaż rozwiązanie', 'Show solution'], lessonNext: ['Następna lekcja', 'Next lesson'], lessonDone: ['Zrobione!', 'Done!'],
  lessonAllDone: ['Masz za sobą cały kurs. Gratulacje!', 'You have finished the whole course. Congratulations!'], lessonNot: ['Jeszcze nie. Porównaj wyniki na karcie Testy na dole.', 'Not yet. Compare the results on the Tests tab below.'],
  lessonReset: ['Zacznij od nowa', 'Start over'], lessonResetQ: ['Zacząć tę lekcję od nowa?', 'Start this lesson over?'], lessonResetNote: ['Twój kod w tej lekcji zostanie zastąpiony początkowym.', 'Your code in this lesson will be replaced with the starting code.'],
  // tests
  testsNote: ['Podaj dane wejściowe i oczekiwany wynik. CePlus sprawdzi program jednym kliknięciem.', 'Give an input and the expected output. CePlus checks your program with one click.'], addTest: ['Dodaj test', 'Add test'], input: ['Dane wejściowe', 'Input'], expected: ['Oczekiwany wynik', 'Expected output'], actual: ['Wynik programu', 'Program output'], runAll: ['Sprawdź wszystkie', 'Check all'], test: ['Test', 'Test'],
  pass: ['Dobrze', 'Passed'], fail: ['Zły wynik', 'Wrong output'], timeout: ['Za długo', 'Too slow'], crash: ['Błąd działania', 'Crashed'], useActual: ['Przyjmij jako oczekiwany', 'Use as expected'],
  // search
  searchPlaceholder: ['Szukaj we wszystkich plikach', 'Search in all files'], replaceWith: ['Zamień na', 'Replace with'], replaceAll: ['Zamień wszystkie', 'Replace all'], replaceQ: ['Zamienić {0} wystąpień w {1} plikach?', 'Replace {0} matches in {1} files?'], replaceNote: ['Zmiany zostaną od razu zapisane w plikach.', 'The changes are written to the files right away.'], results: ['Wyniki: {0}', 'Results: {0}'], noResults: ['Nic nie znaleziono.', 'Nothing found.'], badRegex: ['Niepoprawne wyrażenie regularne.', 'Invalid regular expression.'], matchCase: ['Wielkość liter', 'Match case'], wholeWord: ['Całe słowa', 'Whole words'], regex: ['Wyrażenie regularne', 'Regular expression'],
  // status / other
  line: ['Lin {0}, kol {1}', 'Ln {0}, Col {1}'], examOn: ['Tryb egzaminu', 'Exam mode'], palettePlaceholder: ['Wpisz nazwę polecenia', 'Type a command name'], openAs: ['Zapisz z kodowaniem', 'Encoding'], hintsOff: ['Podpowiedzi niedostępne', 'Hints unavailable'],
  aboutText: ['Nowoczesne środowisko do nauki C i C++, otwiera i zapisuje projekty Code::Blocks. Wolne oprogramowanie na licencji GPL-3.0. Projekt niezależny, niezwiązany z zespołem Code::Blocks.', 'A modern environment for learning C and C++ that opens and saves Code::Blocks projects. Free software under GPL-3.0. An independent project, not affiliated with the Code::Blocks team.'],
  errors: ['Błędy: {0}', 'Errors: {0}'], warningsN: ['Ostrzeżenia: {0}', 'Warnings: {0}'], swapNone: ['Nie znaleziono pary dla tego pliku.', 'No matching file was found.'], usages: ['Użycia', 'Usages'], more: ['Więcej', 'More'], stopFirst: ['Najpierw zakończ debugowanie.', 'Stop debugging first.']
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
