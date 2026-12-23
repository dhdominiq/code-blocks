import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { parseDiagnostics, pinpoint, sameOutput, splitArgs } from '../../src/shared/diagnostics'
import { decode, encode } from '../../src/shared/encoding'
import { explain, explainExit } from '../../src/shared/explain'
import { parseMi, miQuote } from '../../src/main/debug/mi'
import { tidyType, tidyValue } from '../../src/main/debug/gdb'
import { searchRegex } from '../../src/shared/search'
import { parseDeps } from '../../src/main/build'

describe('diagnostics', () => {
  it('shows a missing character where it belongs, not on the next line', () => {
    const src = ['int main()', '{', '    int x = 5   // piec', '', '    // komentarz', '    cout << x;', '    f(a b);', '}']
    const at = (line: number, col: number, message: string) => { const d = pinpoint({ file: 'a.cpp', line, col, severity: 'error', message }, () => src); return [d.line, d.col] }
    expect(at(6, 5, "expected ',' or ';' before 'cout'")).toEqual([3, 13])
    expect(at(6, 5, "Expected ';' at end of declaration")).toEqual([3, 13])
    expect(at(6, 5, "expected initializer before 'cout'")).toEqual([3, 13])
    expect(at(7, 9, "expected ')' before 'b'")).toEqual([7, 9])
    expect(at(6, 5, "'cout' was not declared in this scope")).toEqual([6, 5])
  })
  it('says which { has no pair', () => {
    const [d] = parseDiagnostics("a.cpp:9:2: error: expected '}' at end of input\na.cpp:4:1: note: to match this '{'\n")
    expect(explain(d.message, 'pl')).toContain('z linii 4')
  })
  it('hides "unused" warnings only while the same file has errors', () => {
    const w = "a.cpp:5:9: warning: unused variable 'x' [-Wunused-variable]\n"
    const other = 'a.cpp:7:3: warning: no return statement [-Wreturn-type]\n'
    expect(parseDiagnostics(w + other).length).toBe(2)
    expect(parseDiagnostics(`a.cpp:6:5: error: expected ',' or ';' before 'cout'\n${w}${other}`).map((d) => d.line)).toEqual([6, 7])
    expect(parseDiagnostics(`b.cpp:6:5: error: expected ';'\n${w}`).length).toBe(2)
  })
  it('reads gcc, clang and Windows paths', () => {
    const d = parseDiagnostics("main.cpp: In function 'int main()':\nmain.cpp:5:17: error: expected ';' before 'return'\nC:\\Users\\Ala\\a b.cpp:3:1: warning: unused variable 'x' [-Wunused-variable]\n")
    expect(d).toEqual([
      { file: 'main.cpp', line: 5, col: 17, severity: 'error', message: "expected ';' before 'return'" },
      { file: 'C:\\Users\\Ala\\a b.cpp', line: 3, col: 1, severity: 'warning', message: "unused variable 'x' [-Wunused-variable]" }
    ])
  })
  it('reads linker errors', () => {
    const gnu = parseDiagnostics("/usr/bin/ld: main.o: in function `main':\n/home/a/main.cpp:4: undefined reference to `foo()'\ncollect2: error: ld returned 1 exit status")
    expect(gnu.some((d) => d.message.includes("undefined reference to `foo()'"))).toBe(true)
    const mingw = parseDiagnostics("C:/w64/bin/ld.exe: C:/w64/lib/libmingw32.a(lib64_libmingw32_a-crtexewin.o): in function `main':\ncrtexewin.c:67:(.text.startup+0xbd): undefined reference to `WinMain'")
    expect(mingw.some((d) => d.message.includes('WinMain'))).toBe(true)
    const apple = parseDiagnostics('Undefined symbols for architecture arm64:\n  "_main", referenced from:\n      <initial-undefines>\nld: symbol(s) not found')
    expect(apple[0].message).toBe("undefined reference to 'main'")
    expect(explain(apple[0].message, 'en')).toContain('main function')
  })
  it('splits arguments', () => {
    expect(splitArgs(`a "b c" 'd e' "" x\\"y`)).toEqual(['a', 'b c', 'd e', '', 'x"y'])
  })
  it('compares output leniently', () => {
    expect(sameOutput('1 2 \r\n3\r\n', '1 2\n3')).toBe(true)
    expect(sameOutput('1 2', '1  2')).toBe(false)
  })
})

describe('explanations', () => {
  it.each([
    ["expected ';' before 'return'", 'średnik'], ["expected ';' after expression", 'średnik'],
    ["expected ',' or ';' before 'cout'", 'średnik'],
    ["'cout' was not declared in this scope", 'std::cout'], ["use of undeclared identifier 'cout'", 'std::cout'],
    ["'liczba' was not declared in this scope; did you mean 'liczby'?", 'liczba'],
    ["undefined reference to `WinMain'", 'main'], ["undefined reference to `foo()'", 'treści'],
    ['windows.h: No such file or directory', 'Windows'], ["'conio.h' file not found", 'getch'], ["'x.h' file not found", 'x.h']
  ])('%s', (msg, want) => expect(explain(msg, 'pl')).toContain(want))
  it('covers the usual mistakes of beginners, as reported by GCC and Clang', () => {
    const all = fs.readFileSync(path.join(__dirname, 'mistakes.txt'), 'utf8').trim().split('\n')
    expect(all.length).toBeGreaterThan(50)
    expect(all.filter((m) => !explain(m, 'pl') || !explain(m, 'en'))).toEqual([])
    expect(explain("'std::string' {aka 'class std::__cxx11::basic_string<char>'} has no member named 'lenght'; did you mean 'length'?", 'pl')).toContain('Czy chodziło o „length”?')
  })
  it('explains crashes', () => {
    expect(explainExit(-1073741819, 0, 'win32', 'pl')).toContain('pamięci')
    expect(explainExit(0, 11, 'linux', 'en')).toContain('memory')
    expect(explainExit(0, 0, 'linux', 'en')).toBeNull()
    expect(explainExit(1, 0, 'win32', 'en')).toBeNull()
  })
})

describe('encoding', () => {
  it('round-trips the Polish Windows code page', () => {
    const cp = Uint8Array.from([0x5a, 0x61, 0xbf, 0xf3, 0xb3, 0xe6])
    const d = decode(cp)
    expect(d).toEqual({ text: 'Zażółć', encoding: 'windows-1250' })
    expect([...encode(d.text, 'windows-1250')]).toEqual([...cp])
    expect(decode(encode('π', 'windows-1250')).text).toBe('π')
  })
  it('keeps the UTF-8 mark', () => {
    const b = encode('ąę', 'utf-8-bom')
    expect(decode(b)).toEqual({ text: 'ąę', encoding: 'utf-8-bom' })
  })
})

describe('gdb interface', () => {
  it('parses records', () => {
    const r = parseMi('*stopped,reason="breakpoint-hit",disp="keep",bkptno="1",frame={func="main",args=[],file="a.cpp",fullname="/x/a.cpp",line="7"},thread-id="1"')!
    expect(r.cls).toBe('stopped')
    expect((r.data.frame as Record<string, string>).line).toBe('7')
    const s = parseMi('12^done,stack=[frame={level="0",func="f"},frame={level="1",func="main"}]')!
    expect(s.token).toBe(12)
    expect((s.data.stack as Record<string, string>[]).map((f) => f.func)).toEqual(['f', 'main'])
    expect(parseMi('^done,value="\\"za\\305\\274\\303\\263\\305\\202\\304\\207\\""')!.data.value).toBe('"zażółć"')
    // Exactly what GDB sends for a folder with Polish letters: raw and escaped bytes mixed.
    const raw = Buffer.concat([Buffer.from('^done,value="/tmp/Za'), Buffer.from([0xc5, 0xbc, 0xc3, 0xb3, 0xc5]), Buffer.from('\\202'), Buffer.from([0xc4]), Buffer.from('\\207"')])
    expect(parseMi(raw.toString('latin1'))!.data.value).toBe('/tmp/Zażółć')
    expect(parseMi('(gdb) ')).toBeNull()
    expect(parseMi('^done,variables=[]')!.data.variables).toEqual([])
  })
  it('quotes and tidies', () => {
    expect(miQuote('a "b" \\c')).toBe('"a \\"b\\" \\\\c"')
    expect(tidyType('std::vector<int, std::allocator<int> >')).toBe('vector<int>')
    expect(tidyType('std::map<std::__cxx11::basic_string<char, std::char_traits<char>, std::allocator<char> >, int, std::less<std::__cxx11::basic_string<char, std::char_traits<char>, std::allocator<char> > >, std::allocator<std::pair<std::__cxx11::basic_string<char, std::char_traits<char>, std::allocator<char> > const, int> > >')).toBe('map<string, int>')
    expect(tidyValue('std::vector of length 3, capacity 4 = {1, 2, 3}')).toBe('{1, 2, 3}')
    expect(tidyValue('std::vector of length 0, capacity 0')).toBe('{}')
    expect(tidyValue('@0x7ffe10: std::vector of length 2, capacity 2 = {1, 2}')).toBe('{1, 2}')
    expect(tidyValue('std::map with 2 elements = {["a"] = 1, ["b"] = 2}')).toBe('{["a"] = 1, ["b"] = 2}')
  })
})

it('builds search patterns', () => {
  expect('int ile; ileX'.match(searchRegex({ text: 'ile', matchCase: true, wholeWord: true, regex: false }))).toHaveLength(1)
  expect('a.b a+b'.match(searchRegex({ text: 'a+b', matchCase: false, wholeWord: false, regex: false }))).toEqual(['a+b'])
})

it('reads dependency files', () => {
  expect(parseDeps('C:/t/a.o: C:/Moje\\ pliki/a.cpp \\\n  b.h\n')).toEqual(['C:/Moje pliki/a.cpp', 'b.h'])
})
