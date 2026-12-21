import type { Lang, TestCase } from './types'

type P = (pl: string, en: string) => string
export interface Lesson {
  id: string
  chapter: number
  title: [string, string]
  /** What this lesson is about, in two or three sentences. */
  intro: [string, string]
  task: [string, string]
  hint: [string, string]
  /** File name, or folder name when the lesson is a project. */
  name: string
  /** Its file name in version 1.0; work done there is carried over. */
  was?: string
  /** Source files. The first one holds the task in place of TASK. */
  files: (p: P) => { name: string; text: string }[]
  start: (p: P) => string
  solution: (p: P) => string
  /** Data files the program reads. */
  data?: { name: string; text: string }[]
  tests: (p: P) => TestCase[]
}

export const CHAPTERS: [string, string][] = [
  ['Podstawy', 'Basics'], ['Warunki', 'Conditions'], ['Pętle', 'Loops'], ['Funkcje i algorytmy', 'Functions and algorithms'], ['Tablice i teksty', 'Arrays and text'], ['Do matury', 'Towards the exam']
]
export const COURSE: [string, string] = ['Kurs', 'Course']
const TASK = '/*TASK*/'
const one = (expected: string, input = '', name = ''): TestCase => ({ name, input, expected })

export const LESSONS: Lesson[] = [
  {
    id: 'hello', chapter: 0, name: '01-start', was: '01-start', title: ['Pierwszy program', 'Your first program'],
    intro: ['Program to lista poleceń wykonywanych od góry do dołu. cout wypisuje tekst na ekran, a endl przechodzi do nowej linii.', 'A program is a list of instructions carried out from top to bottom. cout prints text on the screen and endl starts a new line.'],
    task: ['Dopisz polecenie, które w drugiej linii wypisze: Uczę się C++', 'Add an instruction that prints on the second line: I am learning C++'],
    hint: ['Skopiuj linię z cout i zmień tekst w cudzysłowie. Pamiętaj o średniku na końcu.', 'Copy the line with cout and change the text in quotes. Remember the semicolon at the end.'],
    files: (p) => [{ name: '01-start.cpp', text: `// ${p('To jest komentarz: kompilator go pomija, jest dla ludzi.', 'This is a comment: the compiler skips it, it is for people.')}
// ${p('Naciśnij F9, aby uruchomić program i zobaczyć wynik w konsoli.', 'Press F9 to run the program and see the result in the console.')}

#include <iostream>     // ${p('daje dostęp do cout i cin', 'gives access to cout and cin')}

using namespace std;    // ${p('pozwala pisać cout zamiast std::cout', 'lets you write cout instead of std::cout')}

int main()              // ${p('od main zaczyna się każdy program', 'every program starts at main')}
{
    cout << "${p('Cześć!', 'Hi!')}" << endl;

${TASK}

    return 0;           // ${p('0 oznacza: wszystko poszło dobrze', '0 means: everything went well')}
}
` }],
    start: (p) => `    // ${p('ZADANIE: wypisz tutaj drugą linię', 'TASK: print the second line here')}`,
    solution: (p) => `    cout << "${p('Uczę się C++', 'I am learning C++')}" << endl;`,
    tests: (p) => [one(p('Cześć!\nUczę się C++\n', 'Hi!\nI am learning C++\n'))]
  },
  {
    id: 'text', chapter: 0, name: '02-text', title: ['Tekst i nowe linie', 'Text and new lines'],
    intro: ['Tekst dla cout piszemy w cudzysłowie. \\n w środku tekstu przechodzi do nowej linii, tak samo jak endl. Znak \\" wypisuje cudzysłów, a \\t robi odstęp jak w tabelce.', 'Text for cout goes in quotes. \\n inside the text starts a new line, just like endl. The sign \\" prints a quote, and \\t makes a gap like in a table.'],
    task: ['Wypisz w ostatniej linii: Ala ma "kota" (razem z cudzysłowem).', 'On the last line print: Ala has a "cat" (with the quotes).'],
    hint: ['Przed każdym cudzysłowem, który ma się pojawić na ekranie, postaw \\.', 'Put a \\ before every quote that should appear on the screen.'],
    files: (p) => [{ name: '02-text.cpp', text: `#include <iostream>

using namespace std;

int main()
{
    cout << "${p('Pierwsza', 'First')}\\n${p('Druga', 'Second')}\\n";         // ${p('dwie linie z jednego tekstu', 'two lines from one text')}
    cout << "${p('Imię', 'Name')}\\t${p('Wiek', 'Age')}" << endl;
    cout << "Ola\\t16" << endl;

/*TASK*/

    return 0;
}
` }],
    start: (p) => `    // ${p('ZADANIE: Ala ma "kota"', 'TASK: Ala has a "cat"')}`,
    solution: (p) => `    cout << "${p('Ala ma \\"kota\\"', 'Ala has a \\"cat\\"')}" << endl;`,
    tests: (p) => [one(`${p('Pierwsza', 'First')}
${p('Druga', 'Second')}
${p('Imię', 'Name')}	${p('Wiek', 'Age')}
Ola	16
${p('Ala ma "kota"', 'Ala has a "cat"')}
`)]
  },
  {
    id: 'variables', chapter: 0, name: '03-variables', was: '02-variables', title: ['Zmienne i obliczenia', 'Variables and arithmetic'],
    intro: ['Zmienna przechowuje wartość pod wybraną nazwą. Typ mówi, co się w nim zmieści: int to liczba całkowita, double to ułamek, string to tekst.', 'A variable keeps a value under a chosen name. The type says what fits in it: int is a whole number, double a fraction, string a text.'],
    task: ['Oblicz obwód prostokąta i wypisz go w linii pod polem, np. Obwód: 26', 'Work out the perimeter of the rectangle and print it below the area, like this: Perimeter: 26'],
    hint: ['Obwód to 2 * (a + b). Wypisz go tak samo jak pole.', 'The perimeter is 2 * (a + b). Print it the same way as the area.'],
    files: (p) => [{ name: '03-variables.cpp', text: `#include <iostream>
#include <string>

using namespace std;

int main()
{
    // ${p('typ nazwa = wartość;', 'type name = value;')}
    string ${p('figura', 'shape')} = "${p('prostokąt', 'rectangle')}";
    int a = 8;
    int b = 5;

    // ${p('Działania: + - * /   Uwaga: 7 / 2 na liczbach int daje 3, a 7.0 / 2 daje 3.5', 'Operators: + - * /   Note: 7 / 2 on int numbers gives 3, while 7.0 / 2 gives 3.5')}
    int ${p('pole', 'area')} = a * b;

    // ${p('Jednym cout można wypisać kilka rzeczy po kolei', 'One cout can print several things in a row')}
    cout << "${p('Figura: ', 'Shape: ')}" << ${p('figura', 'shape')} << endl;
    cout << "${p('Pole: ', 'Area: ')}" << ${p('pole', 'area')} << endl;

${TASK}

    return 0;
}
` }],
    start: (p) => `    // ${p('ZADANIE: oblicz i wypisz obwód', 'TASK: work out and print the perimeter')}`,
    solution: (p) => `    int ${p('obwod', 'perimeter')} = 2 * (a + b);\n    cout << "${p('Obwód: ', 'Perimeter: ')}" << ${p('obwod', 'perimeter')} << endl;`,
    tests: (p) => [one(p('Figura: prostokąt\nPole: 40\nObwód: 26\n', 'Shape: rectangle\nArea: 40\nPerimeter: 26\n'))]
  },
  {
    id: 'names', chapter: 0, name: '04-names', title: ['Nazwy zmiennych', 'Naming variables'],
    intro: ['Nazwa mówi, co jest w zmiennej. Może mieć litery, cyfry i _, ale nie spacje, i nie zaczyna się od cyfry. Dłuższe nazwy piszemy liczbaUczniow albo liczba_uczniow. Wielkość liter ma znaczenie. Zacznij pisać nazwę, a edytor ją dokończy po naciśnięciu Tab.', 'A name says what the variable holds. It may have letters, digits and _, but no spaces, and does not start with a digit. Longer names look like numberOfStudents or number_of_students. Letter case matters. Start typing a name and press Tab to let the editor finish it.'],
    task: ['Utwórz zmienną cenaBiletu równą 18 i wypisz koszt biletów dla wszystkich uczniów.', 'Create a variable ticketPrice equal to 18 and print the cost of tickets for all the students.'],
    hint: ['int cenaBiletu = 18; a potem wypisz liczbaUczniow * cenaBiletu.', 'int ticketPrice = 18; and then print numberOfStudents * ticketPrice.'],
    files: (p) => [{ name: '04-names.cpp', text: `#include <iostream>

using namespace std;

int main()
{
    int ${p('liczbaUczniow', 'numberOfStudents')} = 27;
    const int ${p('minutWLekcji', 'minutesInLesson')} = 45;     // ${p('const: tej wartości nie można zmienić', 'const: this value cannot be changed')}

    cout << "${p('Uczniów: ', 'Students: ')}" << ${p('liczbaUczniow', 'numberOfStudents')} << endl;
    cout << "${p('Lekcja trwa: ', 'A lesson takes: ')}" << ${p('minutWLekcji', 'minutesInLesson')} << endl;

/*TASK*/

    return 0;
}
` }],
    start: (p) => `    // ${p('ZADANIE: koszt biletów', 'TASK: the cost of tickets')}`,
    solution: (p) => `    int ${p('cenaBiletu', 'ticketPrice')} = 18;
    cout << ${p('liczbaUczniow', 'numberOfStudents')} * ${p('cenaBiletu', 'ticketPrice')} << endl;`,
    tests: (p) => [one(`${p('Uczniów', 'Students')}: 27
${p('Lekcja trwa', 'A lesson takes')}: 45
486
`)]
  },
  {
    id: 'input', chapter: 0, name: '05-input', was: '03-input', title: ['Wczytywanie danych', 'Reading input'],
    intro: ['cin czeka, aż wpiszesz coś w konsoli i naciśniesz Enter, a potem wkłada to do zmiennej. Uruchom program, kliknij konsolę i wpisz dwie liczby.', 'cin waits until you type something in the console and press Enter, then puts it in a variable. Run the program, click the console and type two numbers.'],
    task: ['Pod sumą wypisz jeszcze iloczyn tych liczb, np. Iloczyn: 12', 'Below the sum, also print the product of the numbers, like this: Product: 12'],
    hint: ['Mnożenie to gwiazdka: a * b. Obliczenie można wpisać prosto do cout, w nawiasie.', 'Multiplication is an asterisk: a * b. You can put the calculation straight into cout, in brackets.'],
    files: (p) => [{ name: '05-input.cpp', text: `#include <iostream>

using namespace std;

int main()
{
    int a, b;           // ${p('dwie zmienne, na razie bez wartości', 'two variables, without a value for now')}

    // ${p('Strzałki pokazują kierunek: cin >> do zmiennej, cout << na ekran', 'The arrows show the direction: cin >> into a variable, cout << onto the screen')}
    cin >> a >> b;

    cout << "${p('Suma: ', 'Sum: ')}" << a + b << endl;

${TASK}

    return 0;
}
` }],
    start: (p) => `    // ${p('ZADANIE: wypisz iloczyn', 'TASK: print the product')}`,
    solution: (p) => `    cout << "${p('Iloczyn: ', 'Product: ')}" << a * b << endl;`,
    tests: (p) => [one(p('Suma: 7\nIloczyn: 12\n', 'Sum: 7\nProduct: 12\n'), '3 4\n'), one(p('Suma: 5\nIloczyn: -50\n', 'Sum: 5\nProduct: -50\n'), '10 -5\n')]
  },
  {
    id: 'division', chapter: 0, name: '06-division', title: ['Dzielenie i reszta', 'Division and remainder'],
    intro: ['Dzielenie dwóch int obcina część po przecinku: 7 / 2 to 3. Resztę daje %, czyli 7 % 2 to 1. Żeby dostać ułamek, zamień jedną liczbę na double: (double)a / b.', 'Dividing two int numbers drops the fraction: 7 / 2 is 3. The remainder comes from %, so 7 % 2 is 1. For a fraction turn one number into a double: (double)a / b.'],
    task: ['Program dostaje liczbę minut. Wypisz ją jako godziny i minuty, np. 135 to 2 h 15 min.', 'The program gets a number of minutes. Print it as hours and minutes, for example 135 is 2 h 15 min.'],
    hint: ['Godziny to minuty / 60, a pozostałe minuty to minuty % 60.', 'The hours are minutes / 60, and the remaining minutes are minutes % 60.'],
    files: (p) => [{ name: '06-division.cpp', text: `#include <iostream>

using namespace std;

int main()
{
    cout << 7 / 2 << endl;              // 3
    cout << 7 % 2 << endl;              // 1
    cout << (double)7 / 2 << endl;      // 3.5

    int ${p('minuty', 'minutes')};
    cin >> ${p('minuty', 'minutes')};
/*TASK*/

    return 0;
}
` }],
    start: (p) => `    cout << ${p('minuty', 'minutes')} << " min" << endl;    // ${p('ZADANIE: godziny i minuty', 'TASK: hours and minutes')}`,
    solution: (p) => `    cout << ${p('minuty', 'minutes')} / 60 << " h " << ${p('minuty', 'minutes')} % 60 << " min" << endl;`,
    tests: () => [one(`3
1
3.5
2 h 15 min
`, '135\n'), one(`3
1
3.5
0 h 59 min
`, '59\n')]
  },
  {
    id: 'libraries', chapter: 0, name: '07-libraries', title: ['Biblioteki', 'Libraries'],
    intro: ['Gotowe funkcje są w bibliotekach, dołączanych na górze przez #include. iostream daje cin i cout, cmath funkcje matematyczne: sqrt (pierwiastek), pow (potęga), abs (wartość bezwzględna).', 'Ready-made functions live in libraries, added at the top with #include. iostream gives cin and cout, cmath gives maths: sqrt (square root), pow (power), abs (absolute value).'],
    task: ['Oblicz przeciwprostokątną trójkąta o przyprostokątnych a i b i wypisz ją zamiast zera.', 'Work out the hypotenuse of a right triangle with legs a and b and print it instead of zero.'],
    hint: ['Z twierdzenia Pitagorasa: c = sqrt(a * a + b * b);', 'By the Pythagorean theorem: c = sqrt(a * a + b * b);'],
    files: (p) => [{ name: '07-libraries.cpp', text: `#include <cmath>        // sqrt, pow, abs
#include <iostream>

using namespace std;    // ${p('bez tego trzeba pisać std::cout, std::cin', 'without it you write std::cout, std::cin')}

int main()
{
    cout << sqrt(16) << endl;       // 4
    cout << pow(2, 10) << endl;     // 1024

    double a, b;
    cin >> a >> b;
/*TASK*/
    cout << c << endl;

    return 0;
}
` }],
    start: (p) => `    double c = 0 * (a + b);     // ${p('ZADANIE: popraw wzór', 'TASK: correct the formula')}`,
    solution: () => `    double c = sqrt(a * a + b * b);`,
    tests: () => [one(`4
1024
5
`, '3 4\n'), one(`4
1024
13
`, '5 12\n')]
  },
  {
    id: 'if', chapter: 1, name: '08-if', was: '04-if', title: ['Decyzje: if i else', 'Decisions: if and else'],
    intro: ['if wykonuje polecenia tylko wtedy, gdy warunek jest prawdziwy. Porównujemy znakami == (równe), != (różne), <, >, <=, >=. Jedno = to przypisanie, a nie porównanie.', 'if runs instructions only when a condition is true. We compare with == (equal), != (different), <, >, <=, >=. A single = assigns a value, it does not compare.'],
    task: ['Program rozpoznaje liczby dodatnie i ujemne. Dodaj sprawdzenie parzystości: w drugiej linii wypisz parzysta albo nieparzysta.', 'The program tells positive and negative numbers apart. Add a check for even numbers: print even or odd on the second line.'],
    hint: ['x % 2 to reszta z dzielenia przez 2. Dla liczby parzystej wynosi 0.', 'x % 2 is the remainder of dividing by 2. For an even number it is 0.'],
    files: (p) => [{ name: '08-if.cpp', text: `#include <iostream>

using namespace std;

int main()
{
    int x;
    cin >> x;

    if (x > 0)
        cout << "${p('dodatnia', 'positive')}" << endl;
    else if (x < 0)
        cout << "${p('ujemna', 'negative')}" << endl;
    else
        cout << "${p('zero', 'zero')}" << endl;

    // ${p('Gdy poleceń jest więcej niż jedno, trzeba je objąć klamrami { }', 'With more than one instruction, put them in braces { }')}

${TASK}

    return 0;
}
` }],
    start: (p) => `    // ${p('ZADANIE: parzysta czy nieparzysta?', 'TASK: even or odd?')}`,
    solution: (p) => `    if (x % 2 == 0)\n        cout << "${p('parzysta', 'even')}" << endl;\n    else\n        cout << "${p('nieparzysta', 'odd')}" << endl;`,
    tests: (p) => [one(p('dodatnia\nparzysta\n', 'positive\neven\n'), '6\n'), one(p('ujemna\nnieparzysta\n', 'negative\nodd\n'), '-3\n'), one(p('zero\nparzysta\n', 'zero\neven\n'), '0\n')]
  },
  {
    id: 'logic', chapter: 1, name: '09-logic', title: ['Kilka warunków naraz', 'Several conditions at once'],
    intro: ['Warunki łączymy: && znaczy „i”, || znaczy „lub”, a ! „nie”. W razie wątpliwości użyj nawiasów.', 'Conditions can be joined: && means "and", || means "or", ! means "not". When in doubt, use brackets.'],
    task: ['Rok jest przestępny, gdy dzieli się przez 4 i nie dzieli przez 100, albo gdy dzieli się przez 400. Popraw warunek.', 'A year is a leap year when it divides by 4 and not by 100, or when it divides by 400. Correct the condition.'],
    hint: ['„Dzieli się przez 4” to rok % 4 == 0, a „nie dzieli przez 100” to rok % 100 != 0.', '"Divides by 4" is year % 4 == 0, and "not by 100" is year % 100 != 0.'],
    files: (p) => [{ name: '09-logic.cpp', text: `#include <iostream>

using namespace std;

int main()
{
    int ${p('rok', 'year')};
    cin >> ${p('rok', 'year')};

    if (${p('rok', 'year')} >= 2001 && ${p('rok', 'year')} <= 2100)
        cout << "${p('XXI wiek', '21st century')}" << endl;

/*TASK*/
        cout << "${p('przestępny', 'leap')}" << endl;
    else
        cout << "${p('zwykły', 'common')}" << endl;

    return 0;
}
` }],
    start: (p) => `    if (${p('rok', 'year')} % 4 == 0)     // ${p('ZADANIE: dopisz resztę warunku', 'TASK: add the rest of the condition')}`,
    solution: (p) => `    if ((${p('rok', 'year')} % 4 == 0 && ${p('rok', 'year')} % 100 != 0) || ${p('rok', 'year')} % 400 == 0)`,
    tests: (p) => [one(`${p('XXI wiek', '21st century')}
${p('przestępny', 'leap')}
`, '2024\n'), one(`${p('zwykły', 'common')}
`, '1900\n'), one(`${p('przestępny', 'leap')}
`, '2000\n'), one(`${p('XXI wiek', '21st century')}
${p('zwykły', 'common')}
`, '2023\n')]
  },
  {
    id: 'switch', chapter: 1, name: '10-switch', title: ['Wybór: switch', 'Choosing: switch'],
    intro: ['switch porównuje jedną wartość z kilkoma możliwościami. Każdy case kończy się break, bo inaczej wykonają się też następne. default działa, gdy nic nie pasuje.', 'switch compares one value with several options. Every case ends with break, or the next ones run too. default runs when nothing fits.'],
    task: ['Kalkulator umie dodawać i odejmować. Dopisz mnożenie dla znaku *.', 'The calculator can add and subtract. Add multiplication for the sign *.'],
    hint: ['Skopiuj case dla minusa i zmień w nim znak i działanie.', 'Copy the case for the minus and change the sign and the operation.'],
    files: (p) => [{ name: '10-switch.cpp', text: `#include <iostream>

using namespace std;

int main()
{
    int a, b;
    char ${p('znak', 'sign')};              // ${p('jeden znak, pisany w apostrofach: \'+\'', 'one character, written in single quotes: \'+\'')}
    cin >> a >> ${p('znak', 'sign')} >> b;

    switch (${p('znak', 'sign')})
    {
    case '+':
        cout << a + b << endl;
        break;
    case '-':
        cout << a - b << endl;
        break;
/*TASK*/
    default:
        cout << "${p('nie znam', 'unknown')}" << endl;
    }

    return 0;
}
` }],
    start: (p) => `    // ${p('ZADANIE: mnożenie', 'TASK: multiplication')}`,
    solution: () => `    case '*':
        cout << a * b << endl;
        break;`,
    tests: (p) => [one(`42
`, '6 * 7\n'), one(`5
`, '2 + 3\n'), one(`${p('nie znam', 'unknown')}
`, '2 ? 3\n')]
  },
  {
    id: 'for', chapter: 2, name: '11-for', was: '05-for', title: ['Pętla for', 'The for loop'],
    intro: ['Pętla for powtarza polecenia określoną liczbę razy. W nawiasie są trzy części: początek, warunek trwania i krok.', 'A for loop repeats instructions a set number of times. The brackets hold three parts: the start, the condition to keep going, and the step.'],
    task: ['W drugiej linii wypisz sumę liczb od 1 do n. Dla n = 5 to 15.', 'On the second line print the sum of the numbers from 1 to n. For n = 5 it is 15.'],
    hint: ['Przed pętlą utwórz zmienną suma równą 0. W pętli dodawaj do niej i: suma += i;', 'Before the loop create a variable sum equal to 0. Inside the loop add i to it: sum += i;'],
    files: (p) => [{ name: '11-for.cpp', text: `#include <iostream>

using namespace std;

int main()
{
    int n;
    cin >> n;

    // ${p('i zaczyna od 1; dopóki i <= n; po każdym obrocie i rośnie o 1 (i++)', 'i starts at 1; while i <= n; after each turn i grows by 1 (i++)')}
    for (int i = 1; i <= n; i++)
        cout << i << " ";
    cout << endl;

${TASK}

    return 0;
}
` }],
    start: (p) => `    // ${p('ZADANIE: policz i wypisz sumę 1 + 2 + ... + n', 'TASK: work out and print 1 + 2 + ... + n')}`,
    solution: (p) => `    int ${p('suma', 'sum')} = 0;\n    for (int i = 1; i <= n; i++)\n        ${p('suma', 'sum')} += i;\n    cout << ${p('suma', 'sum')} << endl;`,
    tests: () => [one('1 2 3 4 5 \n15\n', '5\n'), one('1 \n1\n', '1\n'), one('1 2 3 4 5 6 7 8 9 10 \n55\n', '10\n')]
  },
  {
    id: 'nested', chapter: 2, name: '12-nested', title: ['Pętla w pętli', 'A loop inside a loop'],
    intro: ['Pętla może być w środku innej. Zewnętrzna przechodzi po wierszach, a wewnętrzna rysuje jeden wiersz.', 'A loop can sit inside another one. The outer loop goes through the rows, the inner one draws a single row.'],
    task: ['Zamiast kwadratu narysuj schodki: w pierwszym wierszu jedna gwiazdka, w drugim dwie i tak dalej.', 'Draw stairs instead of a square: one star in the first row, two in the second and so on.'],
    hint: ['W wierszu numer w ma być w gwiazdek, więc zmień warunek pętli wewnętrznej na k <= w.', 'Row number r needs r stars, so change the condition of the inner loop to c <= r.'],
    files: (p) => [{ name: '12-nested.cpp', text: `#include <iostream>

using namespace std;

int main()
{
    int n;
    cin >> n;

    for (int ${p('w', 'r')} = 1; ${p('w', 'r')} <= n; ${p('w', 'r')}++)        // ${p('wiersze', 'rows')}
    {
/*TASK*/
            cout << "*";
        cout << endl;                   // ${p('koniec wiersza', 'end of the row')}
    }

    return 0;
}
` }],
    start: (p) => `        for (int ${p('k', 'c')} = 1; ${p('k', 'c')} <= n; ${p('k', 'c')}++)    // ${p('ZADANIE: popraw warunek', 'TASK: change the condition')}`,
    solution: (p) => `        for (int ${p('k', 'c')} = 1; ${p('k', 'c')} <= ${p('w', 'r')}; ${p('k', 'c')}++)`,
    tests: () => [one(`*
**
***
`, '3\n'), one(`*
**
***
****
*****
`, '5\n')]
  },
  {
    id: 'while', chapter: 2, name: '13-while', was: '06-while', title: ['Pętla while', 'The while loop'],
    intro: ['while powtarza polecenia, dopóki warunek jest prawdziwy. Przydaje się, gdy nie wiadomo z góry, ile będzie obrotów. Gdy pętla nigdy się nie kończy, użyj przycisku Zatrzymaj.', 'while repeats instructions as long as a condition is true. It helps when you do not know the number of turns in advance. If a loop never ends, use the Stop button.'],
    task: ['Program wypisuje cyfry liczby od końca. Policz je i w ostatniej linii wypisz, ile ich jest.', 'The program prints the digits of a number starting from the last. Count them and print how many there are on the last line.'],
    hint: ['Licznik już jest. Wystarczy zwiększyć go o 1 w każdym obrocie pętli.', 'The counter is already there. Just increase it by 1 on every turn of the loop.'],
    files: (p) => [{ name: '13-while.cpp', text: `#include <iostream>

using namespace std;

int main()
{
    int x;
    int ${p('ile', 'count')} = 0;
    cin >> x;               // ${p('liczba większa od zera', 'a number greater than zero')}

    while (x > 0)
    {
        cout << x % 10 << endl;     // ${p('ostatnia cyfra', 'the last digit')}
        x = x / 10;                 // ${p('usuwa ostatnią cyfrę: 123 -> 12', 'removes the last digit: 123 -> 12')}
${TASK}
    }

    cout << "${p('Cyfr: ', 'Digits: ')}" << ${p('ile', 'count')} << endl;
    return 0;
}
` }],
    start: (p) => `        // ${p('ZADANIE: policz tę cyfrę', 'TASK: count this digit')}`,
    solution: (p) => `        ${p('ile', 'count')}++;`,
    tests: (p) => [one(`3\n2\n1\n${p('Cyfr', 'Digits')}: 3\n`, '123\n'), one(`7\n${p('Cyfr', 'Digits')}: 1\n`, '7\n'), one(`0\n0\n0\n5\n${p('Cyfr', 'Digits')}: 4\n`, '5000\n')]
  },
  {
    id: 'forever', chapter: 2, name: '14-forever', title: ['Pętla bez końca i break', 'Endless loop and break'],
    intro: ['while (true) powtarza się bez końca. Z pętli wychodzi break. Gdy zapomnisz o break, program się nie zatrzyma: wyłącz go wtedy przyciskiem Zatrzymaj.', 'while (true) repeats forever. break leaves the loop. If you forget break, the program never ends: use the Stop button then.'],
    task: ['Program sumuje liczby. Ma skończyć, gdy wczyta 0. Dopisz warunek z break.', 'The program adds up numbers. It should finish when it reads 0. Add a condition with break.'],
    hint: ['Zaraz po cin: if (x == 0) break;', 'Right after cin: if (x == 0) break;'],
    files: (p) => [{ name: '14-forever.cpp', text: `#include <iostream>

using namespace std;

int main()
{
    int ${p('suma', 'sum')} = 0;

    while (true)
    {
        int x;
        if (!(cin >> x))        // ${p('koniec danych: zabezpieczenie na wszelki wypadek', 'no more data: just in case')}
            return 1;
/*TASK*/
        ${p('suma', 'sum')} += x;
    }

    cout << ${p('suma', 'sum')} << endl;
    return 0;
}
` }],
    start: (p) => `        if (x < 0)              // ${p('ZADANIE: to ma być koniec dla zera', 'TASK: this should end on zero')}
            break;`,
    solution: () => `        if (x == 0)
            break;`,
    tests: () => [one(`12
`, '5 7 0\n'), one(`6
`, '10 -4 0\n')]
  },
  {
    id: 'functions', chapter: 3, name: '15-functions', was: '07-functions', title: ['Funkcje', 'Functions'],
    intro: ['Funkcja to kawałek programu z własną nazwą. Dostaje dane w nawiasie, a wynik oddaje poleceniem return. Raz napisaną można wywoływać wiele razy.', 'A function is a piece of a program with its own name. It gets data in brackets and gives the result back with return. Once written, it can be called many times.'],
    task: ['Popraw funkcję maksimum tak, aby zwracała większą z dwóch liczb.', 'Fix the function maximum so that it returns the larger of two numbers.'],
    hint: ['Użyj if: gdy a > b, zwróć a. W przeciwnym razie zwróć b.', 'Use if: when a > b, return a. Otherwise return b.'],
    files: (p) => [{ name: '15-functions.cpp', text: `#include <iostream>

using namespace std;

// ${p('typ wyniku, nazwa, a w nawiasie dane wejściowe', 'the type of the result, the name, and the input in brackets')}
int ${p('kwadrat', 'square')}(int x)
{
    return x * x;
}

int ${p('maksimum', 'maximum')}(int a, int b)
{
${TASK}
}

int main()
{
    int a, b;
    cin >> a >> b;

    cout << "${p('Kwadraty: ', 'Squares: ')}" << ${p('kwadrat', 'square')}(a) << " " << ${p('kwadrat', 'square')}(b) << endl;
    cout << "${p('Większa: ', 'Larger: ')}" << ${p('maksimum', 'maximum')}(a, b) << endl;
    return 0;
}
` }],
    start: (p) => `    // ${p('ZADANIE: zwróć większą z liczb a i b', 'TASK: return the larger of a and b')}\n    return a;`,
    solution: () => '    if (a > b)\n        return a;\n    return b;',
    tests: (p) => [one(p('Kwadraty: 9 25\nWiększa: 5\n', 'Squares: 9 25\nLarger: 5\n'), '3 5\n'), one(p('Kwadraty: 64 4\nWiększa: 8\n', 'Squares: 64 4\nLarger: 8\n'), '8 2\n'), one(p('Kwadraty: 49 1\nWiększa: -1\n', 'Squares: 49 1\nLarger: -1\n'), '-7 -1\n')]
  },
  {
    id: 'prime', chapter: 3, name: '16-prime', title: ['Liczby pierwsze', 'Prime numbers'],
    intro: ['Liczba pierwsza ma dokładnie dwa dzielniki: 1 i samą siebie. Wystarczy sprawdzać dzielniki do pierwiastka z n, czyli dopóki d * d <= n. To jeden z podstawowych algorytmów na maturze.', 'A prime number has exactly two divisors: 1 and itself. It is enough to try divisors up to the square root of n, that is while d * d <= n. This is one of the basic exam algorithms.'],
    task: ['Dokończ funkcję: gdy znajdziesz dzielnik, zwróć false.', 'Finish the function: when you find a divisor, return false.'],
    hint: ['W pętli: if (n % d == 0) return false;', 'Inside the loop: if (n % d == 0) return false;'],
    files: (p) => [{ name: '16-prime.cpp', text: `#include <iostream>

using namespace std;

bool ${p('pierwsza', 'isPrime')}(int n)
{
    if (n < 2)
        return false;
    for (int d = 2; d * d <= n; d++)
    {
/*TASK*/
    }
    return true;
}

int main()
{
    int n;
    cin >> n;
    if (${p('pierwsza', 'isPrime')}(n))
        cout << "${p('pierwsza', 'prime')}" << endl;
    else
        cout << "${p('złożona lub mniejsza od 2', 'not prime')}" << endl;
    return 0;
}
` }],
    start: (p) => `        // ${p('ZADANIE: czy d dzieli n?', 'TASK: does d divide n?')}`,
    solution: () => `        if (n % d == 0)
            return false;`,
    tests: (p) => [one(`${p('pierwsza', 'prime')}
`, '97\n'), one(`${p('złożona lub mniejsza od 2', 'not prime')}
`, '91\n'), one(`${p('złożona lub mniejsza od 2', 'not prime')}
`, '49\n'), one(`${p('złożona lub mniejsza od 2', 'not prime')}
`, '1\n')]
  },
  {
    id: 'gcd', chapter: 3, name: '17-gcd', title: ['NWD: algorytm Euklidesa', 'GCD: Euclid\'s algorithm'],
    intro: ['Największy wspólny dzielnik liczymy tak: dopóki b nie jest zerem, zastąp parę (a, b) parą (b, reszta z a / b). Na końcu wynik jest w a.', 'The greatest common divisor works like this: while b is not zero, replace the pair (a, b) with (b, remainder of a / b). In the end the result is in a.'],
    task: ['Uzupełnij wnętrze pętli.', 'Fill in the loop.'],
    hint: ['Potrzebna jest zmienna pomocnicza: int r = a % b; a = b; b = r;', 'You need a helper variable: int r = a % b; a = b; b = r;'],
    files: () => [{ name: '17-gcd.cpp', text: `#include <iostream>

using namespace std;

int main()
{
    int a, b;
    cin >> a >> b;

    while (b != 0)
    {
/*TASK*/
    }

    cout << a << endl;
    return 0;
}
` }],
    start: (p) => `        b = 0;                  // ${p('ZADANIE: zastąp to krokiem algorytmu', 'TASK: replace this with a step of the algorithm')}`,
    solution: () => `        int r = a % b;
        a = b;
        b = r;`,
    tests: () => [one(`6
`, '24 18\n'), one(`1
`, '17 5\n'), one(`21
`, '1071 462\n')]
  },
  {
    id: 'lcm', chapter: 3, name: '18-lcm', title: ['NWW z NWD', 'LCM from GCD'],
    intro: ['Najmniejszą wspólną wielokrotność liczymy z NWD: a * b / NWD(a, b). Lepiej najpierw podzielić, a potem mnożyć, bo iloczyn dużych liczb może się nie zmieścić w int.', 'The least common multiple comes from the GCD: a * b / GCD(a, b). It is better to divide first and then multiply, as the product of large numbers may not fit in an int.'],
    task: ['Napisz funkcję nww, korzystając z gotowej nwd.', 'Write the function lcm using the ready gcd.'],
    hint: ['return a / nwd(a, b) * b;', 'return a / gcd(a, b) * b;'],
    files: (p) => [{ name: '18-lcm.cpp', text: `#include <iostream>

using namespace std;

int ${p('nwd', 'gcd')}(int a, int b)
{
    while (b != 0)
    {
        int r = a % b;
        a = b;
        b = r;
    }
    return a;
}

int ${p('nww', 'lcm')}(int a, int b)
{
/*TASK*/
}

int main()
{
    int a, b;
    cin >> a >> b;
    cout << "${p('NWD', 'GCD')} " << ${p('nwd', 'gcd')}(a, b) << endl;
    cout << "${p('NWW', 'LCM')} " << ${p('nww', 'lcm')}(a, b) << endl;
    return 0;
}
` }],
    start: (p) => `    return a * b;               // ${p('ZADANIE: to za dużo', 'TASK: this is too much')}`,
    solution: (p) => `    return a / ${p('nwd', 'gcd')}(a, b) * b;`,
    tests: (p) => [one(`${p('NWD', 'GCD')} 6
${p('NWW', 'LCM')} 72
`, '24 18\n'), one(`${p('NWD', 'GCD')} 50000
${p('NWW', 'LCM')} 300000
`, '100000 150000\n')]
  },
  {
    id: 'factorial', chapter: 3, name: '19-factorial', title: ['Silnia', 'Factorial'],
    intro: ['Silnia n! to iloczyn 1 * 2 * ... * n. Rośnie bardzo szybko: 13! nie mieści się już w int, dlatego wynik trzymamy w long long.', 'The factorial n! is the product 1 * 2 * ... * n. It grows very fast: 13! no longer fits in an int, so the result is kept in a long long.'],
    task: ['Policz n! w pętli.', 'Work out n! in a loop.'],
    hint: ['Zacznij od wynik = 1 i w pętli od 1 do n mnóż: wynik *= i;', 'Start with result = 1 and multiply in a loop from 1 to n: result *= i;'],
    files: (p) => [{ name: '19-factorial.cpp', text: `#include <iostream>

using namespace std;

int main()
{
    int n;
    cin >> n;

    long long ${p('wynik', 'result')} = 1;      // ${p('long long mieści około 19 cyfr', 'a long long holds about 19 digits')}
/*TASK*/

    cout << n << "! = " << ${p('wynik', 'result')} << endl;
    return 0;
}
` }],
    start: (p) => `    // ${p('ZADANIE: pętla od 1 do n', 'TASK: a loop from 1 to n')}`,
    solution: (p) => `    for (int i = 1; i <= n; i++)
        ${p('wynik', 'result')} *= i;`,
    tests: () => [one(`5! = 120
`, '5\n'), one(`20! = 2432902008176640000
`, '20\n'), one(`3! = 6
`, '3\n')]
  },
  {
    id: 'fibonacci', chapter: 3, name: '20-fibonacci', title: ['Ciąg Fibonacciego', 'Fibonacci numbers'],
    intro: ['W ciągu Fibonacciego każda liczba jest sumą dwóch poprzednich: 1, 1, 2, 3, 5, 8... Wystarczy pamiętać dwie ostatnie.', 'Every Fibonacci number is the sum of the two before it: 1, 1, 2, 3, 5, 8... It is enough to remember the last two.'],
    task: ['Uzupełnij krok pętli tak, żeby program wypisał n pierwszych wyrazów.', 'Fill in the step of the loop so that the program prints the first n numbers.'],
    hint: ['Policz nowa = a + b, a potem przesuń: a = b; b = nowa;', 'Work out next = a + b, then shift: a = b; b = next;'],
    files: (p) => [{ name: '20-fibonacci.cpp', text: `#include <iostream>

using namespace std;

int main()
{
    int n;
    cin >> n;

    long long a = 1, b = 1;     // ${p('dwa pierwsze wyrazy', 'the first two numbers')}
    for (int i = 0; i < n; i++)
    {
        cout << a << " ";
/*TASK*/
    }
    cout << endl;
    return 0;
}
` }],
    start: (p) => `        a = b;                  // ${p('ZADANIE: policz następny wyraz', 'TASK: work out the next number')}`,
    solution: (p) => `        long long ${p('nowa', 'next')} = a + b;
        a = b;
        b = ${p('nowa', 'next')};`,
    tests: () => [one(`1 1 2 3 5 8 13 
`, '7\n'), one(`1 
`, '1\n'), one(`1 1 2 3 5 8 13 21 34 55 
`, '10\n')]
  },
  {
    id: 'recursion', chapter: 3, name: '21-recursion', was: '13-recursion', title: ['Rekurencja', 'Recursion'],
    intro: ['Funkcja może wywołać samą siebie dla mniejszego problemu. Musi mieć przypadek końcowy, bo inaczej nigdy się nie zatrzyma. W debuggerze Shift+F7 wchodzi do środka funkcji, a Stos wywołań pokazuje, jak głęboko jesteś.', 'A function can call itself for a smaller problem. It needs a final case, or it would never stop. In the debugger Shift+F7 steps into a function and the Call stack shows how deep you are.'],
    task: ['Napisz funkcję nwd, która algorytmem Euklidesa znajduje największy wspólny dzielnik: gdy b == 0, wynikiem jest a, a w innym razie nwd(b, a % b).', 'Write the function gcd that finds the greatest common divisor with Euclid\'s algorithm: when b == 0 the result is a, otherwise gcd(b, a % b).'],
    hint: ['Zapisz opis z zadania słowo w słowo: if (b == 0) return a; a potem return z wywołaniem funkcji.', 'Write down the description from the task word for word: if (b == 0) return a; and then return with the function call.'],
    files: (p) => { const g = p('nwd', 'gcd'); return [{ name: '21-recursion.cpp', text: `#include <iostream>

using namespace std;

// ${p('5! = 5 * 4!, a 4! = 4 * 3! i tak dalej, aż do 1', '5! = 5 * 4!, and 4! = 4 * 3! and so on, down to 1')}
long long ${p('silnia', 'factorial')}(int n)
{
    if (n <= 1)                     // ${p('przypadek końcowy', 'the final case')}
        return 1;
    return n * ${p('silnia', 'factorial')}(n - 1);    // ${p('to samo dla mniejszej liczby', 'the same for a smaller number')}
}

int ${g}(int a, int b)
{
${TASK}
}

int main()
{
    int a, b;
    cin >> a >> b;
    cout << "5! = " << ${p('silnia', 'factorial')}(5) << endl;
    cout << "${p('NWD: ', 'GCD: ')}" << ${g}(a, b) << endl;
    return 0;
}
` }] },
    start: (p) => `    // ${p('ZADANIE: algorytm Euklidesa', 'TASK: Euclid\'s algorithm')}\n    return a + b;`,
    solution: (p) => `    if (b == 0)\n        return a;\n    return ${p('nwd', 'gcd')}(b, a % b);`,
    tests: (p) => [one(`5! = 120\n${p('NWD', 'GCD')}: 6\n`, '24 18\n'), one(`5! = 120\n${p('NWD', 'GCD')}: 1\n`, '17 5\n'), one(`5! = 120\n${p('NWD', 'GCD')}: 21\n`, '1071 462\n')]
  },
  {
    id: 'vector', chapter: 4, name: '22-vector', was: '08-vector', title: ['Wiele liczb: vector', 'Many numbers: vector'],
    intro: ['vector przechowuje wiele wartości tego samego typu pod jedną nazwą. Elementy numerujemy od zera: pierwszy to v[0], ostatni v[v.size() - 1].', 'A vector keeps many values of the same type under one name. Elements are numbered from zero: the first is v[0], the last v[v.size() - 1].'],
    task: ['Znajdź największą liczbę i wypisz ją w drugiej linii. Uwaga: wszystkie liczby mogą być ujemne.', 'Find the largest number and print it on the second line. Careful: all the numbers may be negative.'],
    hint: ['Zacznij od: najwieksza = v[0]. Potem przejdź po elementach i podmieniaj, gdy trafisz na większy.', 'Start with: largest = v[0]. Then go through the elements and replace it whenever you find a larger one.'],
    files: (p) => [{ name: '22-vector.cpp', text: `#include <iostream>
#include <vector>

using namespace std;

int main()
{
    int n;
    cin >> n;               // ${p('najpierw ile liczb, potem same liczby', 'first how many numbers, then the numbers')}

    vector<int> v(n);       // ${p('n elementów, na początku same zera', 'n elements, all zeros at first')}
    for (int i = 0; i < n; i++)
        cin >> v[i];

    int ${p('suma', 'sum')} = 0;
    for (int x : v)         // ${p('dla każdego x z v', 'for every x in v')}
        ${p('suma', 'sum')} += x;
    cout << "${p('Suma: ', 'Sum: ')}" << ${p('suma', 'sum')} << endl;

${TASK}

    return 0;
}
` }],
    start: (p) => `    // ${p('ZADANIE: znajdź i wypisz największą liczbę', 'TASK: find and print the largest number')}`,
    solution: (p) => { const m = p('najwieksza', 'largest'); return `    int ${m} = v[0];\n    for (int x : v)\n        if (x > ${m})\n            ${m} = x;\n    cout << ${m} << endl;` },
    tests: (p) => [one(`${p('Suma', 'Sum')}: 15\n9\n`, '4\n3 9 1 2\n'), one(`${p('Suma', 'Sum')}: -12\n-2\n`, '3\n-7 -2 -3\n', p('same ujemne', 'all negative')), one(`${p('Suma', 'Sum')}: 5\n5\n`, '1\n5\n')]
  },
  {
    id: 'sorting', chapter: 4, name: '23-sorting', title: ['Sortowanie bąbelkowe', 'Bubble sort'],
    intro: ['Porównujemy sąsiednie liczby i zamieniamy je miejscami, gdy stoją w złej kolejności. Po każdym przejściu największa liczba ląduje na końcu. W zwykłych programach używa się gotowego sort z biblioteki algorithm.', 'We compare neighbours and swap them when they are in the wrong order. After each pass the largest number ends up last. In everyday programs you use the ready sort from the algorithm library.'],
    task: ['Dopisz zamianę: gdy v[j] jest większe od v[j + 1], zamień je miejscami.', 'Add the swap: when v[j] is greater than v[j + 1], swap them.'],
    hint: ['if (v[j] > v[j + 1]) swap(v[j], v[j + 1]);', 'if (v[j] > v[j + 1]) swap(v[j], v[j + 1]);'],
    files: (p) => [{ name: '23-sorting.cpp', text: `#include <iostream>
#include <vector>

using namespace std;

int main()
{
    int n;
    cin >> n;
    vector<int> v(n);
    for (int i = 0; i < n; i++)
        cin >> v[i];

    for (int i = 0; i < n - 1; i++)             // ${p('tyle przejść wystarczy', 'this many passes are enough')}
        for (int j = 0; j < n - 1 - i; j++)     // ${p('końcówka jest już ułożona', 'the end is already in order')}
        {
/*TASK*/
        }

    for (int x : v)
        cout << x << " ";
    cout << endl;
    return 0;
}
` }],
    start: (p) => `            // ${p('ZADANIE: zamień sąsiadów, jeśli trzeba', 'TASK: swap the neighbours if needed')}`,
    solution: () => `            if (v[j] > v[j + 1])
                swap(v[j], v[j + 1]);`,
    tests: () => [one(`1 2 3 5 9 
`, '5\n5 2 9 1 3\n'), one(`-3 0 4 
`, '3\n4 0 -3\n')]
  },
  {
    id: 'search', chapter: 4, name: '24-search', title: ['Wyszukiwanie binarne', 'Binary search'],
    intro: ['W uporządkowanych danych szukamy jak w słowniku: patrzymy na środek i odrzucamy połowę. Milion liczb wymaga najwyżej 20 sprawdzeń.', 'In ordered data we search as in a dictionary: look at the middle and throw away half. A million numbers need at most 20 checks.'],
    task: ['Gdy środkowa liczba jest za mała, szukaj dalej w prawej połowie, a gdy za duża, w lewej.', 'When the middle number is too small, go on in the right half, and when it is too large, in the left half.'],
    hint: ['Za mała: lewy = srodek + 1. Za duża: prawy = srodek - 1.', 'Too small: left = middle + 1. Too large: right = middle - 1.'],
    files: (p) => [{ name: '24-search.cpp', text: `#include <iostream>
#include <vector>

using namespace std;

int main()
{
    vector<int> v = {2, 5, 8, 12, 16, 23, 38, 56, 72, 91};      // ${p('musi być posortowane', 'must be sorted')}
    int x;
    cin >> x;

    int ${p('lewy', 'left')} = 0, ${p('prawy', 'right')} = (int)v.size() - 1;
    int ${p('gdzie', 'where')} = -1;             // ${p('-1: nie ma takiej liczby', '-1: there is no such number')}

    while (${p('lewy', 'left')} <= ${p('prawy', 'right')})
    {
        int ${p('srodek', 'middle')} = (${p('lewy', 'left')} + ${p('prawy', 'right')}) / 2;
        if (v[${p('srodek', 'middle')}] == x)
        {
            ${p('gdzie', 'where')} = ${p('srodek', 'middle')};
            break;
        }
/*TASK*/
    }

    cout << ${p('gdzie', 'where')} << endl;
    return 0;
}
` }],
    start: (p) => `        break;                  // ${p('ZADANIE: wybierz połowę zamiast kończyć', 'TASK: choose a half instead of ending')}`,
    solution: (p) => `        if (v[${p('srodek', 'middle')}] < x)
            ${p('lewy', 'left')} = ${p('srodek', 'middle')} + 1;
        else
            ${p('prawy', 'right')} = ${p('srodek', 'middle')} - 1;`,
    tests: () => [one(`5
`, '23\n'), one(`0
`, '2\n'), one(`9
`, '91\n'), one(`-1
`, '50\n')]
  },
  {
    id: 'string', chapter: 4, name: '25-string', was: '09-string', title: ['Teksty: string', 'Text: string'],
    intro: ['string to tekst, czyli ciąg znaków. Pojedynczy znak ma typ char i pisze się go w apostrofach: \'a\'. Długość tekstu podaje size().', 'A string is a text, a sequence of characters. A single character has the type char and is written in single quotes: \'a\'. size() gives the length.'],
    task: ['Policz, ile razy w słowie występuje litera a, i wypisz wynik w ostatniej linii.', 'Count how many times the letter a appears in the word and print the result on the last line.'],
    hint: ['Przejdź po znakach: for (char c : slowo) i sprawdź, czy c == \'a\'.', 'Go through the characters: for (char c : word) and check whether c == \'a\'.'],
    files: (p) => { const w = p('slowo', 'word'); return [{ name: '25-string.cpp', text: `#include <iostream>
#include <string>

using namespace std;

int main()
{
    string ${w};
    cin >> ${w};               // ${p('czyta do pierwszej spacji', 'reads up to the first space')}

    cout << "${p('Długość: ', 'Length: ')}" << ${w}.size() << endl;
    cout << "${p('Pierwszy znak: ', 'First character: ')}" << ${w}[0] << endl;

    // ${p('Od ostatniego znaku do pierwszego', 'From the last character to the first')}
    for (int i = (int)${w}.size() - 1; i >= 0; i--)
        cout << ${w}[i];
    cout << endl;

${TASK}

    return 0;
}
` }] },
    start: (p) => `    // ${p('ZADANIE: policz litery a', 'TASK: count the letters a')}`,
    solution: (p) => `    int ${p('ile', 'count')} = 0;\n    for (char c : ${p('slowo', 'word')})\n        if (c == 'a')\n            ${p('ile', 'count')}++;\n    cout << ${p('ile', 'count')} << endl;`,
    tests: (p) => { const x = (n: number, f: string, r: string, a: number) => `${p('Długość', 'Length')}: ${n}\n${p('Pierwszy znak', 'First character')}: ${f}\n${r}\n${a}\n`; return [one(x(6, 'b', 'ananab', 3), 'banana\n'), one(x(3, 'k', 'tok', 0), 'kot\n')] }
  },
  {
    id: 'palindrome', chapter: 4, name: '26-palindrome', title: ['Palindrom', 'Palindrome'],
    intro: ['Palindrom czyta się tak samo w obie strony: kajak, zaraz. Porównujemy pierwszy znak z ostatnim, drugi z przedostatnim i tak do środka.', 'A palindrome reads the same both ways: kayak, level. We compare the first character with the last, the second with the last but one, and so on to the middle.'],
    task: ['Dopisz porównanie: gdy znaki się różnią, ustaw tak na false.', 'Add the comparison: when the characters differ, set yes to false.'],
    hint: ['Znak od końca ma numer n - 1 - i.', 'The matching character from the end has the number n - 1 - i.'],
    files: (p) => [{ name: '26-palindrome.cpp', text: `#include <iostream>
#include <string>

using namespace std;

int main()
{
    string s;
    cin >> s;

    int n = s.size();
    bool ${p('tak', 'yes')} = true;
    for (int i = 0; i < n / 2; i++)
    {
/*TASK*/
    }

    if (${p('tak', 'yes')})
        cout << "${p('palindrom', 'palindrome')}" << endl;
    else
        cout << "${p('nie', 'no')}" << endl;
    return 0;
}
` }],
    start: (p) => `        // ${p('ZADANIE: porównaj znak i z jego parą od końca', 'TASK: compare character i with its pair from the end')}`,
    solution: (p) => `        if (s[i] != s[n - 1 - i])
            ${p('tak', 'yes')} = false;`,
    tests: (p) => [one(`${p('palindrom', 'palindrome')}
`, 'kajak\n'), one(`${p('nie', 'no')}
`, 'matura\n'), one(`${p('palindrom', 'palindrome')}
`, 'abba\n')]
  },
  {
    id: 'caesar', chapter: 4, name: '27-caesar', title: ['Szyfr Cezara', 'Caesar cipher'],
    intro: ['Każdą literę przesuwamy o k miejsc w alfabecie, a po Z wracamy do A. Znak to w środku liczba, więc c - \'A\' daje numer litery od 0 do 25. Szyfr Cezara jest w wymaganiach maturalnych.', 'Every letter moves k places in the alphabet, and after Z we return to A. A character is a number inside, so c - \'A\' gives the number of the letter from 0 to 25. The Caesar cipher is an exam topic in Poland.'],
    task: ['Przesuń literę c o k miejsc.', 'Move the letter c by k places.'],
    hint: ['c = (c - \'A\' + k) % 26 + \'A\'; Reszta z dzielenia przez 26 zawija alfabet.', 'c = (c - \'A\' + k) % 26 + \'A\'; The remainder of dividing by 26 wraps the alphabet.'],
    files: (p) => [{ name: '27-caesar.cpp', text: `#include <iostream>
#include <string>

using namespace std;

int main()
{
    string s;
    int k;
    cin >> s >> k;              // ${p('wielkie litery i przesunięcie, np. ABC 3', 'capital letters and the shift, e.g. ABC 3')}

    for (char &c : s)           // ${p('& pozwala zmieniać znaki w tekście', '& lets us change the characters of the text')}
    {
/*TASK*/
    }

    cout << s << endl;
    return 0;
}
` }],
    start: (p) => `        c = c + k - k;          // ${p('ZADANIE: przesuń i zawiń', 'TASK: move and wrap')}`,
    solution: () => `        c = (c - 'A' + k) % 26 + 'A';`,
    tests: () => [one(`DEF
`, 'ABC 3\n'), one(`ABC
`, 'XYZ 3\n'), one(`MATURA
`, 'MATURA 26\n')]
  },
  {
    id: 'binary', chapter: 5, name: '28-binary', title: ['Systemy liczbowe', 'Number systems'],
    intro: ['Żeby zapisać liczbę dwójkowo, dziel ją przez 2 i zbieraj reszty. Reszty wychodzą od końca, dlatego dopisujemy je z przodu tekstu. Tak samo działa każdy inny system, wystarczy zmienić 2.', 'To write a number in binary, keep dividing it by 2 and collect the remainders. They come out from the end, so we add each one at the front of the text. Any other system works the same way, just change the 2.'],
    task: ['Uzupełnij pętlę: dopisz cyfrę z przodu i podziel n.', 'Fill in the loop: add the digit at the front and divide n.'],
    hint: ['to_string(n % 2) zamienia cyfrę na tekst: wynik = to_string(n % 2) + wynik; n = n / 2;', 'to_string(n % 2) turns the digit into text: result = to_string(n % 2) + result; n = n / 2;'],
    files: (p) => [{ name: '28-binary.cpp', text: `#include <iostream>
#include <string>

using namespace std;

int main()
{
    int n;
    cin >> n;                   // ${p('liczba większa od zera', 'a number greater than zero')}

    string ${p('wynik', 'result')} = "";
    while (n > 0)
    {
/*TASK*/
    }

    cout << ${p('wynik', 'result')} << endl;
    return 0;
}
` }],
    start: (p) => `        n = 0;                  // ${p('ZADANIE: cyfra na początek, potem n / 2', 'TASK: the digit at the front, then n / 2')}`,
    solution: (p) => `        ${p('wynik', 'result')} = to_string(n % 2) + ${p('wynik', 'result')};
        n = n / 2;`,
    tests: () => [one(`1101
`, '13\n'), one(`1
`, '1\n'), one(`10000000000
`, '1024\n')]
  },
  {
    id: 'files', chapter: 5, name: '29-files', was: '11-files', title: ['Dane z pliku', 'Data from a file'],
    intro: ['Na maturze dane są w plikach. ifstream czyta z pliku tak samo, jak cin z klawiatury. Plik dane.txt leży obok programu. Możesz go otworzyć i obejrzeć.', 'In exams the data comes in files. ifstream reads from a file the way cin reads from the keyboard. The file dane.txt lies next to the program. You can open it and have a look.'],
    task: ['Program liczy wszystkie liczby w pliku. Policz też, ile z nich jest większych od 50, i wypisz wynik w drugiej linii.', 'The program counts all the numbers in the file. Also count how many of them are greater than 50 and print the result on the second line.'],
    hint: ['Dodaj if w pętli i zwiększaj licznik duze. Zmienna i wypisywanie już są gotowe.', 'Add an if in the loop and increase the counter big. The variable and the printing are already there.'],
    data: [{ name: 'dane.txt', text: '12\n87\n50\n51\n3\n99\n64\n8\n' }],
    files: (p) => { const f = p('plik', 'file'), b = p('duze', 'big'), n = p('ile', 'count'); return [{ name: '29-files.cpp', text: `#include <fstream>      // ${p('pliki', 'files')}
#include <iostream>

using namespace std;

int main()
{
    ifstream ${f}("dane.txt");
    if (!${f})
    {
        cout << "${p('Nie ma pliku z danymi', 'The data file is missing')}" << endl;
        return 1;
    }

    int x;
    int ${n} = 0;
    int ${b} = 0;

    // ${p('Czyta kolejne liczby, aż skończy się plik', 'Reads one number after another until the file ends')}
    while (${f} >> x)
    {
        ${n}++;
${TASK}
    }

    cout << "${p('Liczb: ', 'Numbers: ')}" << ${n} << endl;
    cout << "${p('Większych od 50: ', 'Greater than 50: ')}" << ${b} << endl;

    // ${p('Zapis działa podobnie: ofstream wynik("wynik.txt"); wynik << x;', 'Writing works in a similar way: ofstream out("result.txt"); out << x;')}
    return 0;
}
` }] },
    start: (p) => `        // ${p('ZADANIE: policz liczby większe od 50', 'TASK: count the numbers greater than 50')}`,
    solution: (p) => `        if (x > 50)\n            ${p('duze', 'big')}++;`,
    tests: (p) => [one(p('Liczb: 8\nWiększych od 50: 4\n', 'Numbers: 8\nGreater than 50: 4\n'))]
  },
  {
    id: 'struct', chapter: 5, name: '30-struct', was: '10-struct', title: ['Struktury i sortowanie', 'Structures and sorting'],
    intro: ['struct łączy kilka danych w jedną całość, na przykład imię i punkty ucznia. sort układa elementy, a my mówimy mu, który ma być wcześniej.', 'A struct joins several pieces of data into one, for example the name and score of a student. sort puts elements in order, and we tell it which goes first.'],
    task: ['Uczniowie są ułożeni od najmniejszej liczby punktów. Zmień funkcję tak, aby najlepszy był pierwszy.', 'The students are ordered from the lowest score. Change the function so that the best one comes first.'],
    hint: ['Wystarczy zmienić jeden znak: < na >.', 'Changing one character is enough: < to >.'],
    files: (p) => { const s = p('Uczen', 'Student'), n = p('imie', 'name'), k = p('punkty', 'score'), g = p('klasa', 'group'); return [{ name: '30-struct.cpp', text: `#include <algorithm>    // sort
#include <iostream>
#include <string>
#include <vector>

using namespace std;

struct ${s}
{
    string ${n};
    int ${k};
};                      // ${p('po strukturze musi być średnik', 'a structure must end with a semicolon')}

// ${p('Odpowiada na pytanie: czy a ma stać przed b?', 'Answers the question: should a stand before b?')}
bool ${p('wczesniej', 'before')}(${s} a, ${s} b)
{
${TASK}
}

int main()
{
    vector<${s}> ${g} = {{"Ala", 17}, {"Jan", 25}, {"Ola", 21}};
    ${g}.push_back({"Ewa", 30});     // ${p('dokłada element na koniec', 'adds an element at the end')}

    sort(${g}.begin(), ${g}.end(), ${p('wczesniej', 'before')});

    for (${s} u : ${g})
        cout << u.${n} << " " << u.${k} << endl;
    return 0;
}
` }] },
    start: (p) => `    // ${p('ZADANIE: najlepszy ma być pierwszy', 'TASK: the best one should come first')}\n    return a.${p('punkty', 'score')} < b.${p('punkty', 'score')};`,
    solution: (p) => `    return a.${p('punkty', 'score')} > b.${p('punkty', 'score')};`,
    tests: () => [one('Ewa 30\nJan 25\nOla 21\nAla 17\n')]
  },
  {
    id: 'debugger', chapter: 5, name: '31-debugger', was: '12-debugger', title: ['Znajdź błąd debuggerem', 'Find a bug with the debugger'],
    intro: ['Ten program się kompiluje, ale liczy źle. Debugger pokazuje, co dzieje się w środku: kliknij przed numerem linii z komentarzem STOP (pojawi się czerwony punkt), naciśnij F8, a potem F7, aby iść linia po linii. Zmienne widać po prawej.', 'This program compiles but gives a wrong answer. The debugger shows what happens inside: click just before the number of the line marked STOP (a red dot appears), press F8, then F7 to go line by line. The variables are on the right.'],
    task: ['Średnia ocen 4, 5, 3 i 6 to 4.5, a program podaje inny wynik. Obserwuj zmienną suma, znajdź błąd i popraw go.', 'The average of the marks 4, 5, 3 and 6 is 4.5, but the program gives another result. Watch the variable sum, find the bug and fix it.'],
    hint: ['Której oceny brakuje w sumie? Pierwszy element ma numer 0, a nie 1.', 'Which mark is missing from the sum? The first element has the number 0, not 1.'],
    files: (p) => { const o = p('oceny', 'marks'), s = p('suma', 'sum'); return [{ name: '31-debugger.cpp', text: `#include <iostream>
#include <vector>

using namespace std;

int main()
{
    vector<int> ${o} = {4, 5, 3, 6};
    double ${s} = 0;

${TASK}
        ${s} += ${o}[i];       // STOP

    cout << "${p('Średnia: ', 'Average: ')}" << ${s} / ${o}.size() << endl;
    return 0;
}
` }] },
    start: (p) => `    // ${p('ZADANIE: gdzieś tu jest błąd', 'TASK: there is a bug somewhere here')}\n    for (int i = 1; i < (int)${p('oceny', 'marks')}.size(); i++)`,
    solution: (p) => `    for (int i = 0; i < (int)${p('oceny', 'marks')}.size(); i++)`,
    tests: (p) => [one(p('Średnia: 4.5\n', 'Average: 4.5\n'))]
  },
  {
    id: 'project', chapter: 5, name: '32-project', title: ['Projekt z kilku plików', 'A project with several files'],
    intro: ['Większe programy dzieli się na pliki. Tutaj konto.h mówi, co klasa potrafi, konto.cpp jak to robi, a main.cpp jej używa. Pliki projektu widać po lewej na karcie Pliki, a F11 przełącza między .h i .cpp.', 'Larger programs are split into files. Here account.h says what the class can do, account.cpp how it does it, and main.cpp uses it. The project files are on the left on the Files tab, and F11 switches between .h and .cpp.'],
    task: ['W pliku konto.cpp dokończ funkcję wyplac: gdy na koncie jest za mało pieniędzy, ma zwrócić false i niczego nie zmieniać.', 'In account.cpp finish the function withdraw: when there is not enough money, it must return false and change nothing.'],
    hint: ['Na początku funkcji sprawdź: if (kwota > stan) return false;', 'At the start of the function check: if (amount > balance) return false;'],
    files: (p) => {
      const f = p('konto', 'account'), C = p('Konto', 'Account'), b = p('stan', 'balance'), m = p('kwota', 'amount'), d = p('wplac', 'deposit'), w = p('wyplac', 'withdraw'), g = p('ileMam', 'getBalance')
      return [
        { name: `${f}.cpp`, text: `#include "${f}.h"

void ${C}::${d}(int ${m})
{
    ${b} += ${m};
}

bool ${C}::${w}(int ${m})
{
${TASK}
    ${b} -= ${m};
    return true;
}

int ${C}::${g}() const
{
    return ${b};
}
` },
        { name: `${f}.h`, text: `#ifndef ${f.toUpperCase()}_H    // ${p('chroni przed dołączeniem tego pliku dwa razy', 'stops this file from being included twice')}
#define ${f.toUpperCase()}_H

class ${C}
{
public:                 // ${p('dostępne dla wszystkich', 'available to everyone')}
    void ${d}(int ${m});
    bool ${w}(int ${m});     // ${p('false, gdy brakuje pieniędzy', 'false when there is not enough money')}
    int ${g}() const;

private:                // ${p('tylko dla tej klasy', 'only for this class')}
    int ${b} = 0;
};

#endif
` },
        { name: 'main.cpp', text: `#include <iostream>
#include "${f}.h"       // ${p('własne pliki w cudzysłowie, biblioteki w < >', 'your own files in quotes, libraries in < >')}

using namespace std;

int main()
{
    ${C} k;
    int ${m};

    k.${d}(100);
    cin >> ${m};

    if (k.${w}(${m}))
        cout << "${p('Wypłacono', 'Withdrawn')}" << endl;
    else
        cout << "${p('Za mało pieniędzy', 'Not enough money')}" << endl;
    cout << "${p('Stan: ', 'Balance: ')}" << k.${g}() << endl;
    return 0;
}
` }
      ]
    },
    start: (p) => `    // ${p('ZADANIE: sprawdź, czy wystarczy pieniędzy', 'TASK: check that there is enough money')}`,
    solution: (p) => `    if (${p('kwota', 'amount')} > ${p('stan', 'balance')})\n        return false;`,
    tests: (p) => [one(p('Wypłacono\nStan: 70\n', 'Withdrawn\nBalance: 70\n'), '30\n'), one(p('Za mało pieniędzy\nStan: 100\n', 'Not enough money\nBalance: 100\n'), '101\n', p('za dużo', 'too much')), one(p('Wypłacono\nStan: 0\n', 'Withdrawn\nBalance: 0\n'), '100\n')]
  }
]

const pick = (lang: Lang): P => (pl, en) => (lang === 'pl' ? pl : en)
export interface LessonText { files: { name: string; text: string }[]; tests: TestCase[]; solution: string; project: boolean }
/** The lesson in one language, either as the student gets it or already solved. */
export function lessonText(l: Lesson, lang: Lang, solved = false): LessonText {
  const p = pick(lang)
  const files = l.files(p).map((f) => ({ ...f, text: f.text.replace(TASK, () => (solved ? l.solution : l.start)(p)) }))
  const solution = l.solution(p).split('\n')
  const indent = Math.min(...solution.map((x) => x.search(/\S/)))
  return { files, tests: l.tests(p), solution: solution.map((x) => x.slice(indent)).join('\n'), project: files.length > 1 }
}
