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
  /** Source files. The first one holds the task in place of TASK. */
  files: (p: P) => { name: string; text: string }[]
  start: (p: P) => string
  solution: (p: P) => string
  /** Data files the program reads. */
  data?: { name: string; text: string }[]
  tests: (p: P) => TestCase[]
}

export const CHAPTERS: [string, string][] = [
  ['Pierwsze kroki', 'First steps'], ['Pętle i funkcje', 'Loops and functions'], ['Dane', 'Data'], ['Na poważnie', 'Getting serious']
]
export const COURSE: [string, string] = ['Kurs', 'Course']
const TASK = '/*TASK*/'
const one = (expected: string, input = '', name = ''): TestCase => ({ name, input, expected })

export const LESSONS: Lesson[] = [
  {
    id: 'hello', chapter: 0, name: '01-start', title: ['Pierwszy program', 'Your first program'],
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
    id: 'variables', chapter: 0, name: '02-variables', title: ['Zmienne i obliczenia', 'Variables and arithmetic'],
    intro: ['Zmienna to pudełko z nazwą, w którym program trzyma wartość. Typ mówi, co się w nim zmieści: int to liczba całkowita, double to ułamek, string to tekst.', 'A variable is a named box where a program keeps a value. The type says what fits in it: int is a whole number, double a fraction, string a text.'],
    task: ['Oblicz obwód prostokąta i wypisz go w linii pod polem, np. Obwód: 26', 'Work out the perimeter of the rectangle and print it below the area, like this: Perimeter: 26'],
    hint: ['Obwód to 2 * (a + b). Wypisz go tak samo jak pole.', 'The perimeter is 2 * (a + b). Print it the same way as the area.'],
    files: (p) => [{ name: '02-variables.cpp', text: `#include <iostream>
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
    id: 'input', chapter: 0, name: '03-input', title: ['Wczytywanie danych', 'Reading input'],
    intro: ['cin czeka, aż wpiszesz coś w konsoli i naciśniesz Enter, a potem wkłada to do zmiennej. Uruchom program, kliknij konsolę i wpisz dwie liczby.', 'cin waits until you type something in the console and press Enter, then puts it in a variable. Run the program, click the console and type two numbers.'],
    task: ['Pod sumą wypisz jeszcze iloczyn tych liczb, np. Iloczyn: 12', 'Below the sum, also print the product of the numbers, like this: Product: 12'],
    hint: ['Mnożenie to gwiazdka: a * b. Obliczenie można wpisać prosto do cout, w nawiasie.', 'Multiplication is an asterisk: a * b. You can put the calculation straight into cout, in brackets.'],
    files: (p) => [{ name: '03-input.cpp', text: `#include <iostream>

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
    id: 'if', chapter: 0, name: '04-if', title: ['Decyzje: if i else', 'Decisions: if and else'],
    intro: ['if wykonuje polecenia tylko wtedy, gdy warunek jest prawdziwy. Porównujemy znakami == (równe), != (różne), <, >, <=, >=. Jedno = to przypisanie, a nie porównanie.', 'if runs instructions only when a condition is true. We compare with == (equal), != (different), <, >, <=, >=. A single = assigns a value, it does not compare.'],
    task: ['Program rozpoznaje liczby dodatnie i ujemne. Dodaj sprawdzenie parzystości: w drugiej linii wypisz parzysta albo nieparzysta.', 'The program tells positive and negative numbers apart. Add a check for even numbers: print even or odd on the second line.'],
    hint: ['x % 2 to reszta z dzielenia przez 2. Dla liczby parzystej wynosi 0.', 'x % 2 is the remainder of dividing by 2. For an even number it is 0.'],
    files: (p) => [{ name: '04-if.cpp', text: `#include <iostream>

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
    id: 'for', chapter: 1, name: '05-for', title: ['Pętla for', 'The for loop'],
    intro: ['Pętla for powtarza polecenia określoną liczbę razy. W nawiasie są trzy części: początek, warunek trwania i krok.', 'A for loop repeats instructions a set number of times. The brackets hold three parts: the start, the condition to keep going, and the step.'],
    task: ['W drugiej linii wypisz sumę liczb od 1 do n. Dla n = 5 to 15.', 'On the second line print the sum of the numbers from 1 to n. For n = 5 it is 15.'],
    hint: ['Przed pętlą utwórz zmienną suma równą 0. W pętli dodawaj do niej i: suma += i;', 'Before the loop create a variable sum equal to 0. Inside the loop add i to it: sum += i;'],
    files: (p) => [{ name: '05-for.cpp', text: `#include <iostream>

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
    id: 'while', chapter: 1, name: '06-while', title: ['Pętla while', 'The while loop'],
    intro: ['while powtarza polecenia, dopóki warunek jest prawdziwy. Przydaje się, gdy nie wiadomo z góry, ile będzie obrotów. Gdy pętla nigdy się nie kończy, użyj przycisku Zatrzymaj.', 'while repeats instructions as long as a condition is true. It helps when you do not know the number of turns in advance. If a loop never ends, use the Stop button.'],
    task: ['Program wypisuje cyfry liczby od końca. Policz je i w ostatniej linii wypisz, ile ich jest.', 'The program prints the digits of a number starting from the last. Count them and print how many there are on the last line.'],
    hint: ['Licznik już jest. Wystarczy zwiększyć go o 1 w każdym obrocie pętli.', 'The counter is already there. Just increase it by 1 on every turn of the loop.'],
    files: (p) => [{ name: '06-while.cpp', text: `#include <iostream>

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
    id: 'functions', chapter: 1, name: '07-functions', title: ['Funkcje', 'Functions'],
    intro: ['Funkcja to kawałek programu z własną nazwą. Dostaje dane w nawiasie, a wynik oddaje poleceniem return. Raz napisaną można wywoływać wiele razy.', 'A function is a piece of a program with its own name. It gets data in brackets and gives the result back with return. Once written, it can be called many times.'],
    task: ['Popraw funkcję maksimum tak, aby zwracała większą z dwóch liczb.', 'Fix the function maximum so that it returns the larger of two numbers.'],
    hint: ['Użyj if: gdy a > b, zwróć a. W przeciwnym razie zwróć b.', 'Use if: when a > b, return a. Otherwise return b.'],
    files: (p) => [{ name: '07-functions.cpp', text: `#include <iostream>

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
    id: 'vector', chapter: 2, name: '08-vector', title: ['Wiele liczb: vector', 'Many numbers: vector'],
    intro: ['vector przechowuje wiele wartości tego samego typu pod jedną nazwą. Elementy numerujemy od zera: pierwszy to v[0], ostatni v[v.size() - 1].', 'A vector keeps many values of the same type under one name. Elements are numbered from zero: the first is v[0], the last v[v.size() - 1].'],
    task: ['Znajdź największą liczbę i wypisz ją w drugiej linii. Uwaga: wszystkie liczby mogą być ujemne.', 'Find the largest number and print it on the second line. Careful: all the numbers may be negative.'],
    hint: ['Zacznij od: najwieksza = v[0]. Potem przejdź po elementach i podmieniaj, gdy trafisz na większy.', 'Start with: largest = v[0]. Then go through the elements and replace it whenever you find a larger one.'],
    files: (p) => [{ name: '08-vector.cpp', text: `#include <iostream>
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
    id: 'string', chapter: 2, name: '09-string', title: ['Teksty: string', 'Text: string'],
    intro: ['string to tekst, czyli ciąg znaków. Pojedynczy znak ma typ char i pisze się go w apostrofach: \'a\'. Długość tekstu podaje size().', 'A string is a text, a sequence of characters. A single character has the type char and is written in single quotes: \'a\'. size() gives the length.'],
    task: ['Policz, ile razy w słowie występuje litera a, i wypisz wynik w ostatniej linii.', 'Count how many times the letter a appears in the word and print the result on the last line.'],
    hint: ['Przejdź po znakach: for (char c : slowo) i sprawdź, czy c == \'a\'.', 'Go through the characters: for (char c : word) and check whether c == \'a\'.'],
    files: (p) => { const w = p('slowo', 'word'); return [{ name: '09-string.cpp', text: `#include <iostream>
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
    id: 'struct', chapter: 2, name: '10-struct', title: ['Struktury i sortowanie', 'Structures and sorting'],
    intro: ['struct łączy kilka danych w jedną całość, na przykład imię i punkty ucznia. sort układa elementy, a my mówimy mu, który ma być wcześniej.', 'A struct joins several pieces of data into one, for example the name and score of a student. sort puts elements in order, and we tell it which goes first.'],
    task: ['Uczniowie są ułożeni od najmniejszej liczby punktów. Zmień funkcję tak, aby najlepszy był pierwszy.', 'The students are ordered from the lowest score. Change the function so that the best one comes first.'],
    hint: ['Wystarczy zmienić jeden znak: < na >.', 'Changing one character is enough: < to >.'],
    files: (p) => { const s = p('Uczen', 'Student'), n = p('imie', 'name'), k = p('punkty', 'score'), g = p('klasa', 'group'); return [{ name: '10-struct.cpp', text: `#include <algorithm>    // sort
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
    id: 'files', chapter: 3, name: '11-files', title: ['Dane z pliku', 'Data from a file'],
    intro: ['Na maturze dane są w plikach. ifstream czyta z pliku tak samo, jak cin z klawiatury. Plik 11-numbers.txt leży obok programu. Możesz go otworzyć i obejrzeć.', 'In exams the data comes in files. ifstream reads from a file the way cin reads from the keyboard. The file 11-numbers.txt lies next to the program. You can open it and have a look.'],
    task: ['Program liczy wszystkie liczby w pliku. Policz też, ile z nich jest większych od 50, i wypisz wynik w drugiej linii.', 'The program counts all the numbers in the file. Also count how many of them are greater than 50 and print the result on the second line.'],
    hint: ['Dodaj if w pętli i zwiększaj licznik duze. Zmienna i wypisywanie już są gotowe.', 'Add an if in the loop and increase the counter big. The variable and the printing are already there.'],
    data: [{ name: '11-numbers.txt', text: '12\n87\n50\n51\n3\n99\n64\n8\n' }],
    files: (p) => { const f = p('plik', 'file'), b = p('duze', 'big'), n = p('ile', 'count'); return [{ name: '11-files.cpp', text: `#include <fstream>      // ${p('pliki', 'files')}
#include <iostream>

using namespace std;

int main()
{
    ifstream ${f}("11-numbers.txt");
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
    id: 'debugger', chapter: 3, name: '12-debugger', title: ['Znajdź błąd debuggerem', 'Find a bug with the debugger'],
    intro: ['Ten program się kompiluje, ale liczy źle. Debugger pokazuje, co dzieje się w środku: kliknij przed numerem linii z komentarzem STOP (pojawi się czerwony punkt), naciśnij F8, a potem F7, aby iść linia po linii. Zmienne widać po prawej.', 'This program compiles but gives a wrong answer. The debugger shows what happens inside: click just before the number of the line marked STOP (a red dot appears), press F8, then F7 to go line by line. The variables are on the right.'],
    task: ['Średnia ocen 4, 5, 3 i 6 to 4.5, a program podaje inny wynik. Obserwuj zmienną suma, znajdź błąd i popraw go.', 'The average of the marks 4, 5, 3 and 6 is 4.5, but the program gives another result. Watch the variable sum, find the bug and fix it.'],
    hint: ['Której oceny brakuje w sumie? Pierwszy element ma numer 0, a nie 1.', 'Which mark is missing from the sum? The first element has the number 0, not 1.'],
    files: (p) => { const o = p('oceny', 'marks'), s = p('suma', 'sum'); return [{ name: '12-debugger.cpp', text: `#include <iostream>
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
    id: 'recursion', chapter: 3, name: '13-recursion', title: ['Rekurencja', 'Recursion'],
    intro: ['Funkcja może wywołać samą siebie dla mniejszego problemu. Musi mieć przypadek końcowy, bo inaczej nigdy się nie zatrzyma. W debuggerze Shift+F7 wchodzi do środka funkcji, a Stos wywołań pokazuje, jak głęboko jesteś.', 'A function can call itself for a smaller problem. It needs a final case, or it would never stop. In the debugger Shift+F7 steps into a function and the Call stack shows how deep you are.'],
    task: ['Napisz funkcję nwd, która algorytmem Euklidesa znajduje największy wspólny dzielnik: gdy b == 0, wynikiem jest a, a w innym razie nwd(b, a % b).', 'Write the function gcd that finds the greatest common divisor with Euclid\'s algorithm: when b == 0 the result is a, otherwise gcd(b, a % b).'],
    hint: ['Zapisz opis z zadania słowo w słowo: if (b == 0) return a; a potem return z wywołaniem funkcji.', 'Write down the description from the task word for word: if (b == 0) return a; and then return with the function call.'],
    files: (p) => { const g = p('nwd', 'gcd'); return [{ name: '13-recursion.cpp', text: `#include <iostream>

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
    id: 'project', chapter: 3, name: '14-project', title: ['Projekt z kilku plików', 'A project with several files'],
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
