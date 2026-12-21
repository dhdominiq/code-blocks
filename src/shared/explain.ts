import type { Lang } from './types'

type Rule = [RegExp, string, string]
const Q = "[`'‘\"]([^'’\"]+)['’\"]"
const r = (s: string) => new RegExp(s, 'i')

/** Plain-language help for the messages beginners meet most. $1, $2 refer to regex groups. */
const RULES: Rule[] = [
  [r(`no member named ${Q}.*did you mean ${Q}`), 'Ten typ nie ma nic o nazwie „$1”. Czy chodziło o „$2”?', 'This type has nothing called "$1". Did you mean "$2"?'],
  [r(`no member named ${Q}`), 'Ten typ nie ma nic o nazwie „$1”. Sprawdź pisownię, np. length() albo push_back().', 'This type has nothing called "$1". Check the spelling, for example length() or push_back().'],
  [r("request for member .* which is of non-class type|member reference base type .* is not a structure"), 'Po kropce można używać funkcji tylko z obiektami, np. string lub vector. Zwykła zmienna i tablica ich nie mają.', 'Functions after a dot work only with objects such as string or vector. A plain variable or array has none.'],
  [r("main['’] must return ['‘]int"), 'Funkcja main musi być typu int: int main().', 'The main function must be of type int: int main().'],
  [r("with no type|a type specifier is required|no template named ['‘]main"), 'Przed nazwą brakuje typu, np. int main() albo int x.', 'The type is missing before the name, for example int main() or int x.'],
  [r("multi-character character constant"), 'W apostrofach może być tylko jeden znak. Dłuższy tekst pisze się w cudzysłowie: "abc".', 'Single quotes hold only one character. Longer text goes in double quotes: "abc".'],
  [r("break['’]? statement not"), 'break działa tylko wewnątrz pętli albo switch.', 'break works only inside a loop or a switch.'],
  [r("continue['’]? statement not"), 'continue działa tylko wewnątrz pętli.', 'continue works only inside a loop.'],
  [r("case['’]? (?:statement not in switch|label .* not within)|default['’]? (?:statement not in switch|label not within)|(?:case|default) label.* not within"), 'case i default mogą być tylko wewnątrz switch.', 'case and default may only appear inside a switch.'],
  [r("jump to case label|cannot jump from switch"), 'Zmienna utworzona w jednym case jest widoczna w następnych. Otocz treść tego case klamrami { }.', 'A variable created in one case is visible in the next ones. Put the body of that case in braces { }.'],
  [r("cannot be used as a function|is not a function or function pointer"), 'To jest zmienna, a nie funkcja, więc nie można po niej wstawić nawiasów ( ).', 'This is a variable, not a function, so it cannot be followed by brackets ( ).'],
  [r("statement has no effect|expression result unused"), 'Ta linia niczego nie zmienia. Może chodziło o „=”, „+=” albo wypisanie wyniku?', 'This line changes nothing. Did you mean "=", "+=" or to print the result?'],
  [r("set but not used"), 'Ta zmienna dostaje wartość, ale nigdzie nie jest potem używana.', 'This variable gets a value but is never used afterwards.'],
  [r("invalid operands.*operator%"), 'Resztę z dzielenia % liczy się tylko dla liczb całkowitych (int).', 'The remainder % works only with whole numbers (int).'],
  [r("invalid operands of types"), 'Tego działania nie można wykonać na wartościach tych typów.', 'This operation does not work on values of these types.'],
  [r("function-style cast or type construction"), 'Kompilator nie zna nazwy przed nawiasem. Sprawdź, czy to nie literówka w for, while lub if.', 'The compiler does not know the name before the bracket. Check for a typo in for, while or if.'],
  [r("windows\\.h['’]?:? (?:file not found|No such file)"), 'Biblioteka windows.h istnieje tylko w systemie Windows. Usuń ten #include, jeśli program ma działać także na innych systemach.', 'windows.h exists only on Windows. Remove this #include if the program should also work on other systems.'],
  [r("conio\\.h['’]?:? (?:file not found|No such file)"), 'Biblioteka conio.h (np. getch) istnieje tylko w systemie Windows. Zwykle można ją po prostu usunąć.', 'conio.h (getch and friends) exists only on Windows. You can usually just remove it.'],
  [r("[`'‘]?([^\\s'’`‘]+)['’]?:? (?:file not found|No such file or directory)"), 'Nie znaleziono pliku „$1”. Sprawdź, czy nazwa w #include jest poprawna. Własne pliki dołącza się w cudzysłowie: #include "plik.h".', 'The file "$1" was not found. Check the name in #include. Your own files use quotes: #include "file.h".'],
  [r("expected (?:['‘],['’] or )?['‘]?;['’]?"), 'Brakuje średnika „;” w tym miejscu.', 'A semicolon ";" is missing here.'],
  [r("expected ['‘]?\\)['’]?"), 'Brakuje nawiasu zamykającego „)” albo jest go za dużo w innym miejscu.', 'A closing parenthesis ")" is missing, or there is an extra one elsewhere.'],
  [r("expected ['‘]?\\}['’]?.*is on line (\\d+)"), 'Brakuje klamry zamykającej „}”. Bez pary jest „{” z linii $1.', 'A closing brace "}" is missing. The "{" on line $1 has no pair.'],
  [r("expected ['‘]?\\}['’]?"), 'Brakuje klamry zamykającej „}”. Sprawdź, czy każda „{” ma swoją parę.', 'A closing brace "}" is missing. Check that every "{" has its pair.'],
  [r("extraneous closing brace|expected declaration before ['‘]\\}"), 'Jest o jedną klamrę „}” za dużo.', 'There is one closing brace "}" too many.'],
  [r("['‘](cout|cin|endl|cerr|string|vector|map|set|sort|swap|max|min|pair|queue|stack|getline|fixed|setprecision|ifstream|ofstream)['’] (?:was not declared|does not name a type)"), 'Nazwa „$1” należy do biblioteki standardowej. Dodaj odpowiedni #include oraz „using namespace std;” albo pisz std::$1.', '"$1" belongs to the standard library. Add the right #include and "using namespace std;", or write std::$1.'],
  [r("use of undeclared identifier ['‘](cout|cin|endl|cerr|string|vector|map|set|sort|swap|max|min|pair|queue|stack|getline|fixed|setprecision|ifstream|ofstream)['’]"), 'Nazwa „$1” należy do biblioteki standardowej. Dodaj odpowiedni #include oraz „using namespace std;” albo pisz std::$1.', '"$1" belongs to the standard library. Add the right #include and "using namespace std;", or write std::$1.'],
  [r(`${Q} was not declared in this scope`), 'Kompilator nie zna nazwy „$1”. Sprawdź literówki i wielkość liter oraz czy zmienna jest zadeklarowana przed użyciem.', 'The compiler does not know the name "$1". Check spelling and letter case, and declare it before using it.'],
  [r(`use of undeclared identifier ${Q}`), 'Kompilator nie zna nazwy „$1”. Sprawdź literówki i wielkość liter oraz czy zmienna jest zadeklarowana przed użyciem.', 'The compiler does not know the name "$1". Check spelling and letter case, and declare it before using it.'],
  [r(`unknown type name ${Q}|${Q} does not name a type`), 'To nie jest znany typ. Sprawdź literówkę albo brakujący #include.', 'This is not a known type. Check the spelling or a missing #include.'],
  [r("redefinition of|redeclaration of|conflicting declaration"), 'Ta nazwa została już użyta w tym samym miejscu. Zmień nazwę albo usuń drugą deklarację.', 'This name is already used in the same scope. Rename it or remove the second declaration.'],
  [r("undefined reference to [`'‘\"]?_?(?:main|WinMain)\\b"), 'Program nie ma funkcji main. Każdy program potrzebuje dokładnie jednej funkcji int main().', 'The program has no main function. Every program needs exactly one int main().'],
  [r("undefined reference to"), 'Funkcja jest zadeklarowana, ale nigdzie nie ma jej treści. Dopisz ją albo dodaj do projektu plik .cpp, w którym się znajduje.', 'The function is declared but its body is missing. Write it, or add the .cpp file that contains it to the project.'],
  [r("multiple definition of [`'‘\"]?_?main\\b"), 'W projekcie są dwie funkcje main. Zostaw jedną albo wyłącz drugi plik z projektu.', 'The project has two main functions. Keep one, or remove the other file from the project.'],
  [r("multiple definition of"), 'Ta sama funkcja lub zmienna jest zdefiniowana w kilku plikach. W pliku .h zostaw samą deklarację, a treść przenieś do .cpp.', 'The same function or variable is defined in several files. Keep only the declaration in the .h file and move the body to a .cpp file.'],
  [r("cannot open output file"), 'Nie można zapisać programu. Najczęściej poprzednie uruchomienie nadal działa: zamknij je i spróbuj ponownie.', 'The program file cannot be written. Usually the previous run is still open: close it and try again.'],
  [r("cannot find -l|library .* not found"), 'Brakuje biblioteki podanej w opcjach projektu.', 'A library listed in the project options is missing.'],
  [r("using the result of an assignment as a condition|suggest parentheses around assignment"), 'W warunku jest „=” (przypisanie). Do porównywania służy „==”.', 'The condition uses "=" (assignment). To compare values, use "==".'],
  [r("is (?:used )?uninitialized|may be used uninitialized"), 'Zmienna nie ma wartości początkowej, więc zawiera przypadkową liczbę. Nadaj jej wartość, np. = 0.', 'The variable has no initial value, so it holds a random number. Give it one, for example = 0.'],
  [r("unused variable"), 'Ta zmienna nigdzie nie jest używana. To nie błąd, ale można ją usunąć.', 'This variable is never used. It is not an error, but you can remove it.'],
  [r("no return statement in function returning|non-void function does not return a value|control reaches end of non-void"), 'Funkcja powinna zwracać wartość, a nie zawsze to robi. Dopisz return.', 'The function should return a value but does not always do so. Add a return.'],
  [r("division by zero"), 'Dzielenie przez zero. Program najpewniej się tu zatrzyma.', 'Division by zero. The program will most likely crash here.'],
  [r("comparison of integer expressions of different signedness|comparison of integers of different signs"), 'Porównujesz liczbę ze znakiem i bez znaku (np. int z size()). Użyj size_t albo rzutowania (int).', 'You compare signed and unsigned numbers (for example int with size()). Use size_t or cast to (int).'],
  [r("no match for ['‘]operator>>|invalid operands to binary expression.*istream"), 'Tak nie da się wczytać tej wartości. Przy cin używa się „>>”, a przy cout „<<”.', 'This cannot be read with ">>". Use ">>" with cin and "<<" with cout.'],
  [r("no match for ['‘]operator<<|invalid operands to binary expression.*ostream"), 'Tak nie da się wypisać tej wartości. Przy cout używa się „<<”, a przy cin „>>”. Tablice i wektory wypisuje się w pętli.', 'This cannot be printed with "<<". Use "<<" with cout and ">>" with cin. Print arrays and vectors in a loop.'],
  [r("no match for ['‘]operator|invalid operands to binary"), 'Tego działania nie można wykonać na wartościach tych typów.', 'This operation does not work on values of these types.'],
  [r("no matching function for call|no matching (?:member )?function"), 'Funkcja została wywołana ze złą liczbą lub typem argumentów.', 'The function was called with the wrong number or type of arguments.'],
  [r("too (?:few|many) arguments"), 'Zła liczba argumentów w wywołaniu funkcji.', 'Wrong number of arguments in the function call.'],
  [r("invalid conversion from|conversion from .* to non-scalar type|cannot initialize a variable of type|cannot convert|assigning to .* from incompatible type|no viable conversion"), 'Wartość ma inny typ niż zmienna, do której trafia. Pamiętaj: "tekst" w cudzysłowie, a pojedynczy \'z\'nak w apostrofach.', 'The value has a different type than the variable. Remember: "text" uses double quotes, a single \'c\'haracter uses single quotes.'],
  [r("missing terminating"), 'Brakuje zamykającego cudzysłowu lub apostrofu.', 'A closing quote is missing.'],
  [r("assignment of read-only|cannot assign to variable .* with const"), 'Tej wartości nie można zmienić, bo jest oznaczona jako const.', 'This value cannot be changed because it is marked const.'],
  [r("subscripted value is not|invalid types .* for array subscript"), 'Nawiasów [ ] można używać tylko z tablicą, wektorem lub napisem.', 'Square brackets [ ] work only with an array, vector or string.'],
  [r("array index .* past the end|array subscript .* (?:above|outside) array bounds"), 'Indeks wychodzi poza tablicę. Elementy tablicy o rozmiarze n mają numery od 0 do n-1.', 'The index is outside the array. An array of size n has elements 0 to n-1.'],
  [r("is private within this context|is a private member"), 'To pole lub metoda jest prywatne i nie ma do niego dostępu spoza klasy.', 'This member is private and cannot be used outside the class.'],
  [r("['‘]else['’] without a previous ['‘]if|expected expression.*else"), 'To else nie ma swojego if. Częsta przyczyna to średnik zaraz po if (...).', 'This else has no matching if. A common cause is a semicolon right after if (...).'],
  [r("(?:has|with) empty body|suggest braces around empty body"), 'Średnik zaraz po if/for/while oznacza pustą treść. Prawdopodobnie trzeba go usunąć.', 'A semicolon right after if/for/while means an empty body. You probably need to remove it.'],
  [r("stray ['‘]\\\\|unexpected character|non-ASCII"), 'W kodzie jest niedozwolony znak, często „ładny” cudzysłów skopiowany ze strony lub Worda. Wpisz go ręcznie.', 'There is an invalid character, often a "smart" quote copied from a web page or Word. Retype it.'],
  [r("integer constant is too large|overflow in|implicit conversion .* changes value"), 'Liczba nie mieści się w tym typie. Dla dużych liczb użyj long long.', 'The number does not fit in this type. Use long long for large numbers.'],
  [r("expected (?:primary-)?expression"), 'W tym miejscu brakuje wartości lub wyrażenia. Sprawdź też poprzednią linię.', 'A value or expression is missing here. Check the previous line too.'],
  [r("expected initializer"), 'Ta deklaracja jest niedokończona. Zwykle brakuje średnika „;” albo nazwa ma spację w środku.', 'This declaration is unfinished. Usually a semicolon ";" is missing, or the name has a space in it.'],
  [r("expected unqualified-id"), 'Tu powinna być nazwa, a nie może się ona zaczynać od cyfry. Inne przyczyny: kod poza funkcją, zbędny średnik albo klamra wcześniej.', 'A name should be here, and it cannot start with a digit. Other causes: code outside any function, or an extra semicolon or brace before it.']
]

export function explain(message: string, lang: Lang): string | null {
  for (const [re, pl, en] of RULES) {
    const m = re.exec(message)
    if (m) return (lang === 'pl' ? pl : en).replace(/\$(\d)/g, (_, i) => m[+i] ?? '')
  }
  return null
}

/** Explains why a program ended abnormally; null for a normal exit. */
export function explainExit(code: number, signal: number, platform: string, lang: Lang): string | null {
  const T: Record<string, [string, string]> = {
    memory: ['Program sięgnął do pamięci, która do niego nie należy. Sprawdź indeksy tablic, wskaźniki i zbyt głęboką rekurencję. Debugger (F8) pokaże dokładną linię.', 'The program touched memory that is not its own. Check array indexes, pointers and endless recursion. The debugger (F8) shows the exact line.'],
    stack: ['Skończył się stos. Najczęstsza przyczyna to rekurencja bez końca albo bardzo duża tablica lokalna.', 'The stack ran out. Usually this is endless recursion or a very large local array.'],
    zero: ['Program podzielił liczbę całkowitą przez zero.', 'The program divided an integer by zero.'],
    abort: ['Program przerwał sam siebie. Zwykle to nieobsłużony wyjątek (np. at() poza zakresem), assert albo uszkodzona pamięć.', 'The program aborted itself. Usually an uncaught exception (such as at() out of range), an assert, or corrupted memory.'],
    dll: ['Brakuje biblioteki DLL potrzebnej programowi.', 'A DLL required by the program is missing.']
  }
  const pick = (k: string) => T[k][lang === 'pl' ? 0 : 1]
  if (platform === 'win32') {
    const c = code >>> 0
    if (c === 0xc0000005 || c === 0xc0000374) return pick('memory')
    if (c === 0xc00000fd) return pick('stack')
    if (c === 0xc0000094) return pick('zero')
    if (c === 0xc0000409 || code === 3) return pick('abort')
    if (c === 0xc0000135) return pick('dll')
    return null
  }
  const sig = signal || (code > 128 && code < 160 ? code - 128 : 0)
  if (sig === 11 || sig === (platform === 'darwin' ? 10 : 7)) return pick('memory')
  if (sig === 8) return pick('zero')
  if (sig === 6 || sig === 5) return pick('abort')
  return null
}
