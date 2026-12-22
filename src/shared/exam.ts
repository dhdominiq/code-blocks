import type { Lang } from './types'

/*
 * Practice tasks in the style of the Polish school-leaving exam in computer science: a data file,
 * three questions, answers written to a file. They were written for CePlus and are not CKE tasks.
 * The data is generated from a fixed seed, so it is the same everywhere, and the right answers are
 * computed from it. The unit tests solve every task in C++ and compare.
 */

type Two = [string, string]
export interface ExamTask {
  id: string
  /** Folder and program name. */
  name: Two
  title: Two
  /** What the task practises. */
  topic: Two
  /** Data file name without ".txt". */
  data: Two
  about: Two
  parts: { points: number; text: Two }[]
  hint: Two
  make: () => string[]
  sample: string[]
  solve: (lines: string[]) => string[]
  /** Body of the program in C++, for "Show solution" and for the tests. IN and OUT stand for the two streams. */
  code: string
}
export const EXAM_DIR: Two = ['Matura', 'Exam']

function random(seed: number) {
  let a = seed
  return (from: number, to: number) => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return from + (((t ^ (t >>> 14)) >>> 0) % (to - from + 1))
  }
}
const list = <T>(n: number, f: (i: number) => T) => Array.from({ length: n }, (_, i) => f(i))
const reversed = (s: string) => [...s].reverse().join('')
const prime = (n: number) => {
  if (n < 2) return false
  for (let d = 2; d * d <= n; d++) if (n % d === 0) return false
  return true
}
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a)
const word = (r: (a: number, b: number) => number, n: number, letters = 26) => list(n, () => String.fromCharCode(65 + r(0, letters - 1))).join('')
const decode = (w: string, k: number) => [...w].map((c) => String.fromCharCode(65 + ((c.charCodeAt(0) - 65 - (k % 26) + 26) % 26))).join('')

export const EXAM: ExamTask[] = [
  {
    id: 'numbers', name: ['liczby', 'numbers'], title: ['Liczby', 'Numbers'], topic: ['palindromy, liczby pierwsze, cyfry', 'palindromes, primes, digits'], data: ['liczby', 'numbers'],
    about: ['W pliku jest 1000 liczb naturalnych od 1 do 1 000 000, każda w osobnej linii.', 'The file holds 1000 natural numbers from 1 to 1 000 000, one per line.'],
    parts: [
      { points: 2, text: ['Ile liczb czyta się tak samo od przodu i od tyłu (np. 7, 1221)?', 'How many numbers read the same forwards and backwards (e.g. 7, 1221)?'] },
      { points: 4, text: ['Podaj największą liczbę pierwszą w pliku.', 'Give the largest prime number in the file.'] },
      { points: 4, text: ['Dla ilu liczb suma cyfr dzieli tę liczbę bez reszty (np. 12, bo 1 + 2 = 3)?', 'For how many numbers does the sum of the digits divide the number evenly (e.g. 12, as 1 + 2 = 3)?'] }
    ],
    hint: ['Cyfry odcinaj w pętli: n % 10 to ostatnia cyfra, n / 10 to reszta liczby. Liczbę odwróconą zbudujesz tak: odw = odw * 10 + n % 10.', 'Cut off digits in a loop: n % 10 is the last digit, n / 10 is the rest. Build the reversed number with rev = rev * 10 + n % 10.'],
    make: () => { const r = random(101); return list(1000, () => { const k = r(0, 9); if (k === 0) { const h = `${r(1, 999)}`; return h + reversed(h) } return `${r(1, k < 3 ? 999 : 1000000)}` }) },
    sample: ['7', '1221', '12', '100', '97', '25'],
    solve: (l) => {
      const n = l.map(Number)
      return [n.filter((x) => `${x}` === reversed(`${x}`)).length, Math.max(...n.filter(prime)), n.filter((x) => x % [...`${x}`].reduce((s, c) => s + +c, 0) === 0).length].map(String)
    },
    code: `    int x, palindromes = 0, biggest = 0, divisible = 0;
    while (IN >> x)
    {
        int reversed = 0, digits = 0;
        for (int n = x; n > 0; n /= 10)
        {
            reversed = reversed * 10 + n % 10;
            digits += n % 10;
        }
        if (reversed == x)
            palindromes++;
        if (x % digits == 0)
            divisible++;

        bool prime = x > 1;
        for (int d = 2; d * d <= x; d++)
            if (x % d == 0)
                prime = false;
        if (prime && x > biggest)
            biggest = x;
    }
    OUT << "1. " << palindromes << endl;
    OUT << "2. " << biggest << endl;
    OUT << "3. " << divisible << endl;`
  },
  {
    id: 'words', name: ['slowa', 'words'], title: ['Słowa', 'Words'], topic: ['napisy, serie liter, anagramy', 'strings, runs of letters, anagrams'], data: ['slowa', 'words'],
    about: ['W pliku jest 600 słów, każde w osobnej linii. Słowa mają od 3 do 12 wielkich liter alfabetu angielskiego.', 'The file holds 600 words, one per line. Each has 3 to 12 capital letters of the English alphabet.'],
    parts: [
      { points: 2, text: ['Ile słów zaczyna się i kończy tą samą literą?', 'How many words start and end with the same letter?'] },
      { points: 4, text: ['Podaj słowo, w którym jest najdłuższy ciąg takich samych liter stojących obok siebie. Jest tylko jedno takie słowo.', 'Give the word with the longest run of the same letter in a row. There is only one such word.'] },
      { points: 4, text: ['Ile jest par sąsiednich linii (1. i 2., 2. i 3. itd.), w których słowa są anagramami, czyli składają się z tych samych liter?', 'How many pairs of neighbouring lines (1st and 2nd, 2nd and 3rd, and so on) hold anagrams, that is words made of the same letters?'] }
    ],
    hint: ['Anagramy łatwo poznać po posortowaniu liter: sort(a.begin(), a.end()). Poprzednie słowo trzymaj w osobnej zmiennej.', 'Anagrams are easy to spot after sorting the letters: sort(a.begin(), a.end()). Keep the previous word in its own variable.'],
    make: () => {
      const r = random(202)
      const out: string[] = []
      for (let i = 0; i < 600; i++) {
        if (i === 417) out.push('KLAAAAAAMT')
        else if (i && i !== 418 && r(0, 6) === 0) { const c = [...out[i - 1]]; for (let k = c.length - 1; k > 0; k--) { const j = r(0, k); [c[k], c[j]] = [c[j], c[k]] } out.push(c.join('')) }
        else out.push(word(r, r(3, 12), 9))
      }
      return out
    },
    sample: ['ALA', 'LAA', 'KOTEK', 'BBBC', 'DOM', 'MOD'],
    solve: (l) => {
      const run = (w: string) => Math.max(...[...w.matchAll(/(.)\1*/g)].map((m) => m[0].length))
      const key = (w: string) => [...w].sort().join('')
      const most = Math.max(...l.map(run))
      return [`${l.filter((w) => w[0] === w.at(-1)).length}`, l.find((w) => run(w) === most)!, `${l.filter((w, i) => i > 0 && key(w) === key(l[i - 1])).length}`]
    },
    code: `    string word, previous, longest;
    int same = 0, best = 0, anagrams = 0;
    while (IN >> word)
    {
        if (word[0] == word[word.size() - 1])
            same++;

        int run = 1;
        for (size_t i = 0; i < word.size(); i++)
        {
            if (i > 0 && word[i] == word[i - 1])
                run++;
            else
                run = 1;
            if (run > best)
            {
                best = run;
                longest = word;
            }
        }

        string sorted = word;
        sort(sorted.begin(), sorted.end());
        if (sorted == previous)
            anagrams++;
        previous = sorted;
    }
    OUT << "1. " << same << endl;
    OUT << "2. " << longest << endl;
    OUT << "3. " << anagrams << endl;`
  },
  {
    id: 'binary', name: ['binarne', 'binary'], title: ['Liczby binarne', 'Binary numbers'], topic: ['system dwójkowy, zamiana na dziesiętny', 'base two, conversion to decimal'], data: ['binarne', 'binary'],
    about: ['W pliku jest 800 liczb w systemie dwójkowym, każda w osobnej linii. Mają od 1 do 20 cyfr i zaczynają się od 1.', 'The file holds 800 numbers in base two, one per line. They have 1 to 20 digits and start with 1.'],
    parts: [
      { points: 2, text: ['W ilu liczbach jest więcej zer niż jedynek?', 'How many numbers have more zeros than ones?'] },
      { points: 3, text: ['Ile liczb dzieli się przez 8?', 'How many numbers can be divided by 8?'] },
      { points: 5, text: ['Podaj sumę wszystkich liczb w systemie dziesiętnym.', 'Give the sum of all the numbers in decimal.'] }
    ],
    hint: ['Wczytuj liczby jako string. Wartość policzysz cyfra po cyfrze: x = x * 2 + (c - \'0\'). Suma nie zmieści się w wielu krótkich typach, użyj long long.', 'Read the numbers as string. Work out the value digit by digit: x = x * 2 + (c - \'0\'). Use long long for the sum.'],
    make: () => { const r = random(303); return list(800, () => { const x = '1' + list(r(0, 19), () => `${r(0, 1)}`).join(''); return r(0, 4) === 0 && x.length < 17 ? x + '000' : x }) },
    sample: ['1', '1000', '1011', '10', '110000', '111'],
    solve: (l) => [l.filter((x) => [...x].filter((c) => c === '0').length * 2 > x.length).length, l.filter((x) => parseInt(x, 2) % 8 === 0).length, l.reduce((s, x) => s + parseInt(x, 2), 0)].map(String),
    code: `    string text;
    int zeros = 0, byEight = 0;
    long long sum = 0;
    while (IN >> text)
    {
        int value = 0, ones = 0;
        for (char c : text)
        {
            value = value * 2 + (c - '0');
            if (c == '1')
                ones++;
        }
        if ((int)text.size() - ones > ones)
            zeros++;
        if (value % 8 == 0)
            byEight++;
        sum += value;
    }
    OUT << "1. " << zeros << endl;
    OUT << "2. " << byEight << endl;
    OUT << "3. " << sum << endl;`
  },
  {
    id: 'series', name: ['pomiary', 'readings'], title: ['Pomiary', 'Readings'], topic: ['ciągi, podciąg rosnący, największa suma', 'sequences, rising runs, largest sum'], data: ['pomiary', 'readings'],
    about: ['W pliku jest 1500 pomiarów: liczby całkowite od -500 do 500, każda w osobnej linii, w kolejności zapisywania.', 'The file holds 1500 readings: whole numbers from -500 to 500, one per line, in the order they were taken.'],
    parts: [
      { points: 2, text: ['O ile największy pomiar jest większy od najmniejszego?', 'By how much is the largest reading greater than the smallest?'] },
      { points: 4, text: ['Ile pomiarów ma najdłuższy fragment, w którym każdy następny jest większy od poprzedniego?', 'How many readings are in the longest stretch where each one is greater than the one before?'] },
      { points: 4, text: ['Podaj największą sumę, jaką można uzyskać z pomiarów stojących kolejno po sobie.', 'Give the largest sum that can be made from readings standing next to one another.'] }
    ],
    hint: ['Największa suma: idź po kolei i dodawaj. Gdy suma dotychczasowego fragmentu jest ujemna, zacznij nowy od bieżącego pomiaru.', 'Largest sum: go in order and keep adding. When the sum so far is negative, start again from the current reading.'],
    make: () => { const r = random(404); let x = 0; return list(1500, (i) => { x = i > 700 && i < 711 ? x + r(1, 30) : r(-500, 500); if (i === 700) x = -160; return `${x}` }) },
    sample: ['3', '-2', '5', '6', '-10', '4', '7', '9'],
    solve: (l) => {
      const n = l.map(Number)
      let run = 1, longest = 1, sum = n[0], best = n[0]
      for (let i = 1; i < n.length; i++) {
        run = n[i] > n[i - 1] ? run + 1 : 1
        longest = Math.max(longest, run)
        sum = Math.max(n[i], sum + n[i])
        best = Math.max(best, sum)
      }
      return [Math.max(...n) - Math.min(...n), longest, best].map(String)
    },
    code: `    int x, previous;
    IN >> previous;
    int smallest = previous, largest = previous;
    int run = 1, longest = 1;
    int sum = previous, best = previous;
    while (IN >> x)
    {
        smallest = min(smallest, x);
        largest = max(largest, x);

        if (x > previous)
            run++;
        else
            run = 1;
        longest = max(longest, run);

        if (sum < 0)
            sum = 0;
        sum += x;
        best = max(best, sum);
        previous = x;
    }
    OUT << "1. " << largest - smallest << endl;
    OUT << "2. " << longest << endl;
    OUT << "3. " << best << endl;`
  },
  {
    id: 'cipher', name: ['szyfr', 'cipher'], title: ['Szyfr Cezara', 'Caesar cipher'], topic: ['szyfrowanie, kody znaków, zliczanie', 'encryption, character codes, counting'], data: ['szyfr', 'cipher'],
    about: ['W pliku jest 500 linii. W każdej jest zaszyfrowane słowo z wielkich liter i klucz, oddzielone spacją. Słowo zaszyfrowano, przesuwając każdą literę o klucz miejsc w przód (po Z jest A). Klucz ma od 1 do 100.', 'The file has 500 lines. Each holds an encrypted word in capital letters and a key, separated by a space. Every letter was moved forward by the key (A follows Z). Keys are from 1 to 100.'],
    parts: [
      { points: 2, text: ['Ile kluczy nie zmienia słowa, bo przesuwa litery o pełny alfabet (26, 52 lub 78)?', 'How many keys leave the word unchanged because they move the letters by whole alphabets (26, 52 or 78)?'] },
      { points: 3, text: ['Odszyfruj słowo z ostatniej linii.', 'Decrypt the word in the last line.'] },
      { points: 5, text: ['Po odszyfrowaniu słowa się powtarzają. Podaj to, które występuje najczęściej. Jest tylko jedno takie słowo.', 'Once decrypted, words repeat. Give the one that appears most often. There is only one such word.'] }
    ],
    hint: ['Odszyfrowanie litery: (c - \'A\' - klucz % 26 + 26) % 26 + \'A\'. Do zliczania słów pasuje map<string, int>.', 'To decrypt a letter: (c - \'A\' - key % 26 + 26) % 26 + \'A\'. map<string, int> is good for counting words.'],
    make: () => {
      const r = random(505)
      const words = ['ALGORYTM', 'TABLICA', 'FUNKCJA', 'PETLA', 'ZMIENNA', 'KOMPILATOR', 'REKURENCJA', 'WSKAZNIK', 'STRUKTURA', 'OPERATOR', 'BIBLIOTEKA', 'DEBUGGER', 'PLIK', 'KLASA', 'SORTOWANIE', 'INDEKS']
      return list(500, (i) => { const k = r(0, 24) === 0 ? 26 * r(1, 3) : r(1, 100); const w = i === 499 ? 'MATURZYSTA' : r(0, 11) === 0 ? 'REKURENCJA' : words[r(0, words.length - 1)]; return `${decode(w, 26 - (k % 26))} ${k}` })
    },
    sample: ['DOD 3', 'KOT 26', 'LPU 1', 'ALA 52'],
    solve: (l) => {
      const x = l.map((s) => s.split(' ')).map(([w, k]) => ({ w: decode(w, +k), k: +k }))
      const n = new Map<string, number>()
      for (const { w } of x) n.set(w, (n.get(w) ?? 0) + 1)
      return [`${x.filter((y) => y.k % 26 === 0).length}`, x.at(-1)!.w, [...n].sort((a, b) => b[1] - a[1])[0][0]]
    },
    code: `    string word, last;
    int key, unchanged = 0;
    map<string, int> times;
    while (IN >> word >> key)
    {
        if (key % 26 == 0)
            unchanged++;
        for (char &c : word)
            c = (c - 'A' - key % 26 + 26) % 26 + 'A';
        times[word]++;
        last = word;
    }

    string common;
    int most = 0;
    for (auto &w : times)
        if (w.second > most)
        {
            most = w.second;
            common = w.first;
        }
    OUT << "1. " << unchanged << endl;
    OUT << "2. " << last << endl;
    OUT << "3. " << common << endl;`
  },
  {
    id: 'points', name: ['punkty', 'points'], title: ['Punkty', 'Points'], topic: ['geometria, NWD, pary punktów', 'geometry, GCD, pairs of points'], data: ['punkty', 'points'],
    about: ['W pliku jest 1000 punktów. W każdej linii są dwie liczby całkowite x i y od -200 do 200, oddzielone spacją.', 'The file holds 1000 points. Each line has two whole numbers x and y from -200 to 200, separated by a space.'],
    parts: [
      { points: 2, text: ['Ile punktów leży wewnątrz okręgu o środku (0, 0) i promieniu 100, ale nie na samym okręgu?', 'How many points lie inside the circle with centre (0, 0) and radius 100, but not on the circle itself?'] },
      { points: 4, text: ['Ile jest punktów, w których x i y są dodatnie, a ich największy wspólny dzielnik to 1?', 'How many points have positive x and y whose greatest common divisor is 1?'] },
      { points: 4, text: ['Podaj kwadrat odległości między dwoma najbardziej oddalonymi punktami.', 'Give the square of the distance between the two points that are farthest apart.'] }
    ],
    hint: ['Punkty trzymaj w dwóch tablicach albo w vector. Kwadrat odległości to (x1 - x2)² + (y1 - y2)², pierwiastek nie jest potrzebny.', 'Keep the points in two arrays or vectors. The squared distance is (x1 - x2)² + (y1 - y2)², no square root needed.'],
    make: () => { const r = random(606); return list(1000, () => `${r(-200, 200)} ${r(-200, 200)}`) },
    sample: ['3 4', '100 0', '-5 6', '6 9', '120 7'],
    solve: (l) => {
      const p = l.map((s) => s.split(' ').map(Number))
      let far = 0
      for (const [a, b] of p) for (const [c, d] of p) far = Math.max(far, (a - c) ** 2 + (b - d) ** 2)
      return [p.filter(([x, y]) => x * x + y * y < 10000).length, p.filter(([x, y]) => x > 0 && y > 0 && gcd(x, y) === 1).length, far].map(String)
    },
    code: `    vector<int> x, y;
    int a, b, inside = 0, coprime = 0, farthest = 0;
    while (IN >> a >> b)
    {
        x.push_back(a);
        y.push_back(b);
        if (a * a + b * b < 100 * 100)
            inside++;
        if (a > 0 && b > 0)
        {
            while (b != 0)
            {
                int rest = a % b;
                a = b;
                b = rest;
            }
            if (a == 1)
                coprime++;
        }
    }
    for (size_t i = 0; i < x.size(); i++)
        for (size_t j = i + 1; j < x.size(); j++)
        {
            int dx = x[i] - x[j], dy = y[i] - y[j];
            farthest = max(farthest, dx * dx + dy * dy);
        }
    OUT << "1. " << inside << endl;
    OUT << "2. " << coprime << endl;
    OUT << "3. " << farthest << endl;`
  }
]

export const maxPoints = (t: ExamTask) => t.parts.reduce((s, p) => s + p.points, 0)

/** Everything a task puts on the disk, in one language. */
export function examText(t: ExamTask, lang: Lang) {
  const i = lang === 'pl' ? 0 : 1
  const p = (pl: string, en: string) => [pl, en][i]
  const dataFile = `${t.data[i]}.txt`
  const sampleFile = p('przyklad.txt', 'sample.txt')
  const result = p('wyniki.txt', 'results.txt')
  const [input, output] = [p('dane', 'data'), p('wyniki', 'results')]
  const frame = (top: string, body: string) => `${top}
using namespace std;

int main()
{
    ifstream ${input}("${dataFile}");
    ofstream ${output}("${result}");
    if (!${input})
    {
        cout << "${p('Nie ma pliku ', 'Missing file ')}${dataFile}" << endl;
        return 1;
    }

${body}
    return 0;
}
`
  const head = '#include <algorithm>\n#include <fstream>\n#include <iostream>\n#include <map>\n#include <string>\n#include <vector>\n'
  return {
    dataFile, sampleFile, result, data: t.make().join('\n') + '\n', sample: t.sample.join('\n') + '\n', answers: t.solve(t.make()), sampleAnswers: t.solve(t.sample),
    start: frame(head, `    // ${p('Tu napisz rozwiązanie. Najpierw sprawdź je na pliku', 'Write your solution here. Try it first on')} ${sampleFile}.


    // ${p('Każda odpowiedź w osobnej linii, po numerze pytania:', 'Each answer on its own line, after the number of the question:')}
    // ${output} << "1. " << ... << endl;
`),
    solution: frame(head, t.code.replaceAll('IN', input).replaceAll('OUT', output) + '\n')
  }
}

/** Reads lines such as "1. 25"; an answer may also start on the line below its number. */
export function readAnswers(text: string, parts: number): string[] {
  const out: string[] = Array(parts).fill('')
  let at = -1
  for (const line of text.split(/\r?\n/)) {
    const m = /^\s*(\d)[.):](?:\s+|$)(.*)$/.exec(line)
    if (m && +m[1] >= 1 && +m[1] <= parts) {
      at = +m[1] - 1
      out[at] = m[2]
    } else if (at >= 0) out[at] += ' ' + line
  }
  return out.map((x) => x.trim().replace(/\s+/g, ' '))
}
export function score(t: ExamTask, got: string[]): number[] {
  const right = t.solve(t.make())
  return t.parts.map((p, i) => (got[i] === right[i] ? p.points : 0))
}
