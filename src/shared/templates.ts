import type { Lang } from './types'

export interface Template {
  id: string
  title: [string, string]
  note: [string, string]
  lang: 'c' | 'cpp'
  code: (l: Lang) => string
}
const p = (l: Lang, pl: string, en: string) => (l === 'pl' ? pl : en)

export const TEMPLATES: Template[] = [
  {
    id: 'hello', lang: 'cpp', title: ['Pierwszy program', 'First program'], note: ['Wypisuje powitanie', 'Prints a greeting'],
    code: (l) => `#include <iostream>

using namespace std;

int main()
{
    cout << "${p(l, 'Witaj, świecie!', 'Hello, world!')}" << endl;
    return 0;
}
`
  },
  {
    id: 'hello-c', lang: 'c', title: ['Pierwszy program w C', 'First program in C'], note: ['To samo w czystym C', 'The same in plain C'],
    code: (l) => `#include <stdio.h>
#include <stdlib.h>

int main()
{
    printf("${p(l, 'Witaj, świecie!', 'Hello, world!')}\\n");
    return 0;
}
`
  },
  {
    id: 'input', lang: 'cpp', title: ['Wczytywanie danych', 'Reading input'], note: ['cin, zmienne i warunek if', 'cin, variables and if'],
    code: (l) => `#include <iostream>
#include <string>

using namespace std;

int main()
{
    string ${p(l, 'imie', 'name')};
    int ${p(l, 'wiek', 'age')};

    cout << "${p(l, 'Podaj imię: ', 'Your name: ')}";
    cin >> ${p(l, 'imie', 'name')};
    cout << "${p(l, 'Podaj wiek: ', 'Your age: ')}";
    cin >> ${p(l, 'wiek', 'age')};

    if (${p(l, 'wiek', 'age')} >= 18)
        cout << ${p(l, 'imie', 'name')} << "${p(l, ', masz prawo głosu.', ', you can vote.')}" << endl;
    else
        cout << ${p(l, 'imie', 'name')} << "${p(l, ', do głosowania zostało lat: ', ', years until you can vote: ')}" << 18 - ${p(l, 'wiek', 'age')} << endl;

    return 0;
}
`
  },
  {
    id: 'loop', lang: 'cpp', title: ['Pętle i tablica', 'Loops and arrays'], note: ['Suma, średnia i największa liczba', 'Sum, average and maximum'],
    code: (l) => `#include <iostream>

using namespace std;

int main()
{
    const int n = 5;
    int t[n];

    cout << "${p(l, 'Podaj 5 liczb: ', 'Enter 5 numbers: ')}";
    for (int i = 0; i < n; i++)
        cin >> t[i];

    int ${p(l, 'suma', 'sum')} = 0;
    int ${p(l, 'najwieksza', 'largest')} = t[0];
    for (int i = 0; i < n; i++)
    {
        ${p(l, 'suma', 'sum')} += t[i];
        if (t[i] > ${p(l, 'najwieksza', 'largest')})
            ${p(l, 'najwieksza', 'largest')} = t[i];
    }

    cout << "${p(l, 'Suma: ', 'Sum: ')}" << ${p(l, 'suma', 'sum')} << endl;
    cout << "${p(l, 'Średnia: ', 'Average: ')}" << ${p(l, 'suma', 'sum')} / (double)n << endl;
    cout << "${p(l, 'Największa: ', 'Largest: ')}" << ${p(l, 'najwieksza', 'largest')} << endl;
    return 0;
}
`
  },
  {
    id: 'file', lang: 'cpp', title: ['Dane z pliku (matura)', 'Reading a file'], note: ['Czyta dane.txt, zapisuje wyniki.txt', 'Reads data.txt, writes results.txt'],
    code: (l) => {
      const inp = p(l, 'dane.txt', 'data.txt')
      const out = p(l, 'wyniki.txt', 'results.txt')
      return `#include <iostream>
#include <fstream>

using namespace std;

// ${p(l, `Połóż plik ${inp} w tym samym folderze co program.`, `Put ${inp} in the same folder as the program.`)}
int main()
{
    ifstream ${p(l, 'wejscie', 'in')}("${inp}");
    ofstream ${p(l, 'wyjscie', 'out')}("${out}");

    if (!${p(l, 'wejscie', 'in')})
    {
        cout << "${p(l, `Nie znaleziono pliku ${inp}`, `Cannot find ${inp}`)}" << endl;
        return 1;
    }

    int x;
    int ${p(l, 'ile', 'count')} = 0;
    int ${p(l, 'parzyste', 'even')} = 0;
    while (${p(l, 'wejscie', 'in')} >> x)
    {
        ${p(l, 'ile', 'count')}++;
        if (x % 2 == 0)
            ${p(l, 'parzyste', 'even')}++;
    }

    ${p(l, 'wyjscie', 'out')} << "${p(l, 'Liczb: ', 'Numbers: ')}" << ${p(l, 'ile', 'count')} << endl;
    ${p(l, 'wyjscie', 'out')} << "${p(l, 'Parzystych: ', 'Even: ')}" << ${p(l, 'parzyste', 'even')} << endl;
    cout << "${p(l, `Zapisano ${out}`, `Saved ${out}`)}" << endl;
    return 0;
}
`
    }
  },
  {
    id: 'function', lang: 'cpp', title: ['Funkcje: liczby pierwsze', 'Functions: prime numbers'], note: ['Własna funkcja zwracająca bool', 'A function returning bool'],
    code: (l) => `#include <iostream>

using namespace std;

bool ${p(l, 'czyPierwsza', 'isPrime')}(int n)
{
    if (n < 2)
        return false;
    for (int i = 2; i * i <= n; i++)
        if (n % i == 0)
            return false;
    return true;
}

int main()
{
    for (int i = 1; i <= 50; i++)
        if (${p(l, 'czyPierwsza', 'isPrime')}(i))
            cout << i << " ";
    cout << endl;
    return 0;
}
`
  },
  {
    id: 'vector', lang: 'cpp', title: ['Wektor i sortowanie', 'Vector and sorting'], note: ['vector, sort i pętla po elementach', 'vector, sort and range loop'],
    code: (l) => `#include <algorithm>
#include <iostream>
#include <vector>

using namespace std;

int main()
{
    vector<int> ${p(l, 'liczby', 'numbers')} = {7, 2, 9, 4, 1};
    ${p(l, 'liczby', 'numbers')}.push_back(5);

    sort(${p(l, 'liczby', 'numbers')}.begin(), ${p(l, 'liczby', 'numbers')}.end());

    for (int x : ${p(l, 'liczby', 'numbers')})
        cout << x << " ";
    cout << endl;
    return 0;
}
`
  },
  {
    id: 'struct', lang: 'cpp', title: ['Struktura', 'Struct'], note: ['Lista uczniów ze średnią', 'A list of students with grades'],
    code: (l) => `#include <iostream>
#include <string>
#include <vector>

using namespace std;

struct ${p(l, 'Uczen', 'Student')}
{
    string ${p(l, 'imie', 'name')};
    double ${p(l, 'srednia', 'average')};
};

int main()
{
    vector<${p(l, 'Uczen', 'Student')}> ${p(l, 'klasa', 'group')} = {{"Ala", 4.8}, {"Jan", 3.9}, {"Ola", 5.1}};

    ${p(l, 'Uczen najlepszy = klasa', 'Student best = group')}[0];
    for (const ${p(l, 'Uczen& u : klasa', 'Student& s : group')})
        if (${p(l, 'u.srednia > najlepszy.srednia', 's.average > best.average')})
            ${p(l, 'najlepszy = u', 'best = s')};

    cout << "${p(l, 'Najlepsza średnia: ', 'Best average: ')}" << ${p(l, 'najlepszy.imie', 'best.name')} << " " << ${p(l, 'najlepszy.srednia', 'best.average')} << endl;
    return 0;
}
`
  },
  {
    id: 'recursion', lang: 'cpp', title: ['Rekurencja', 'Recursion'], note: ['Silnia i NWD, dobre do debuggera', 'Factorial and GCD, good for the debugger'],
    code: (l) => `#include <iostream>

using namespace std;

long long ${p(l, 'silnia', 'factorial')}(int n)
{
    if (n <= 1)
        return 1;
    return n * ${p(l, 'silnia', 'factorial')}(n - 1);
}

int ${p(l, 'nwd', 'gcd')}(int a, int b)
{
    if (b == 0)
        return a;
    return ${p(l, 'nwd', 'gcd')}(b, a % b);
}

int main()
{
    cout << "10! = " << ${p(l, 'silnia', 'factorial')}(10) << endl;
    cout << "${p(l, 'NWD', 'GCD')}(48, 36) = " << ${p(l, 'nwd', 'gcd')}(48, 36) << endl;
    return 0;
}
`
  },
  {
    id: 'empty', lang: 'cpp', title: ['Pusty plik', 'Empty file'], note: ['Zaczynasz od zera', 'Start from nothing'], code: () => ''
  }
]

export function classFiles(name: string, l: Lang): { header: string; source: string } {
  const guard = `${name.toUpperCase()}_H`
  return {
    header: `#ifndef ${guard}
#define ${guard}

class ${name}
{
public:
    ${name}();

private:
    // ${p(l, 'tu wpisz pola klasy', 'put the members here')}
};

#endif // ${guard}
`,
    source: `#include "${name}.h"

${name}::${name}()
{
}
`
  }
}

/** Same idea as the Code::Blocks abbreviations: type the word, press Tab. */
export const SNIPPETS: { key: string; body: string; note: [string, string] }[] = [
  { key: 'main', body: 'int main()\n{\n\t$0\n\treturn 0;\n}', note: ['funkcja główna', 'main function'] },
  { key: 'for', body: 'for (int ${1:i} = 0; ${1:i} < ${2:n}; ${1:i}++)\n{\n\t$0\n}', note: ['pętla for', 'for loop'] },
  { key: 'foreach', body: 'for (auto ${1:x} : ${2:v})\n{\n\t$0\n}', note: ['pętla po elementach', 'range loop'] },
  { key: 'while', body: 'while (${1:true})\n{\n\t$0\n}', note: ['pętla while', 'while loop'] },
  { key: 'do', body: 'do\n{\n\t$0\n} while (${1:true});', note: ['pętla do-while', 'do-while loop'] },
  { key: 'if', body: 'if (${1:true})\n{\n\t$0\n}', note: ['warunek', 'condition'] },
  { key: 'ifelse', body: 'if (${1:true})\n{\n\t$2\n}\nelse\n{\n\t$0\n}', note: ['warunek z else', 'condition with else'] },
  { key: 'switch', body: 'switch (${1:x})\n{\ncase ${2:1}:\n\t$0\n\tbreak;\ndefault:\n\tbreak;\n}', note: ['wybór', 'switch'] },
  { key: 'struct', body: 'struct ${1:Name}\n{\n\t$0\n};', note: ['struktura', 'struct'] },
  { key: 'class', body: 'class ${1:Name}\n{\npublic:\n\t${1:Name}();\n\nprivate:\n\t$0\n};', note: ['klasa', 'class'] },
  { key: 'guard', body: '#ifndef ${1:FILE}_H\n#define ${1:FILE}_H\n\n$0\n\n#endif // ${1:FILE}_H', note: ['ochrona nagłówka', 'header guard'] },
  { key: 'cout', body: 'cout << ${1:x} << endl;', note: ['wypisz', 'print'] },
  { key: 'cin', body: 'cin >> ${1:x};', note: ['wczytaj', 'read'] }
]
