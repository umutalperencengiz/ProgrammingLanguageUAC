# UAC — a tiny language built with lex and yacc

**Live site:** https://umutalperencengiz.github.io/ProgrammingLanguageUAC/

UAC (Umut Alperen Cengiz) is a small imperative language from a compiler-construction
assignment. It has a flex scanner, a bison grammar and a C program that evaluates as it
parses. The keywords are Turkish, variables are single letters, and every statement ends
with a colon.

This repository contains the original project and a browser lab:

- **Code playground** — edit and run UAC in the browser, with output, all 52 variables and
  a statement trace.
- **Block builder** — arrange Scratch-style blocks and get real, runnable UAC.
- **Grammar and reference** — the actual scanner and grammar, precedence, worked examples
  and an honest list of what the original parser does.

The site is plain HTML, CSS and JavaScript in `docs/`, published with GitHub Pages. There
is no build step, no framework, no dataset and no server.

## The language

| Keyword | Meaning | Example |
| --- | --- | --- |
| `yazzz` | print a decimal number | `yazzz a + 1:` |
| `şayet` / `son_seçenek` | if / else | `şayet a < b ? { yazzz 1: } :` |
| `çalıştır` | while | `çalıştır i < 5 ? { i = i + 1: } :` |
| `ve` / `yada` | and / or | `a < b ve c > 0` |
| `çıkış` | stop the program | `çıkış:` |

- Variables are exactly one ASCII letter: `A`–`Z` and `a`–`z`, case-sensitive, 52 slots,
  all starting at `0`.
- Expressions use `+ - * /`, with `*` and `/` binding tighter than `+` and `-`.
  Division is integer division that truncates toward zero.
- Conditions use only `<` and `>`. `ve` binds tighter than `yada`.
- There are no strings, floats, arrays, functions, parentheses, unary minus or equality.
- The step limit is 100,000 so an accidental infinite loop cannot lock the browser tab.

A complete program:

```uac
i = 0:
çalıştır i < 5 ? {
  i = i + 1:
  yazzz i:
} :
```

Output: `1`, `2`, `3`, `4`, `5`.

## Run the browser lab locally

From a checkout of the repository:

```sh
cd docs
python -m http.server 8000
```

Then open <http://127.0.0.1:8000/>. Opening `docs/index.html` directly also works in most
browsers, but a local server avoids any file-origin restrictions.

## Build the original lex/yacc project

You need `flex`, `bison` and a C compiler:

```sh
flex UAC.l
bison -d UAC.y
gcc lex.yy.c y.tab.c -o uac

./uac < example.UAC
```

The generated `lex.yy.c`, `y.tab.c` and `y.tab.h` are checked in as well. One portability
fix was applied to `UAC.y`: `exit(WEXITED)` requires the POSIX-only `<sys/wait.h>`, so it is
now `exit(0)` — the same normal program exit.

## Original parser vs. browser lab

The checked-in parser is a grammar demonstration: statements run as they are reduced, but
control flow is not interpreted.

| Feature | `UAC.y` / `UAC.l` | Browser lab |
| --- | --- | --- |
| Branch and loop bodies | prints `if worked` / `while worked`; both branch bodies still run once, unconditionally, and loops never repeat | chooses a branch and repeats loops while the condition holds |
| Statements per body | exactly one | one, or a `{ ... }` block |
| `ve` / `yada` | reduced and printed, not evaluated | short-circuit, chainable |
| Comparisons | actions are inverted (`<` computes `$1 > $3`) | natural `<` and `>` |
| Comments | none | `//` to end of line |
| Errors | a bison message | line, column and a hint |
| Infinite loops | the process hangs | stopped at 100,000 steps |

The site keeps the original grammar visible on the Grammar tab and documents every
extension rather than pretending the C parser executes programs. The browser dialect adds:

- `{ statement* }` for multi-statement branch and loop bodies, with the original closing
  `:` still required: `çalıştır i < 5 ? { ... } :`
- `//` line comments
- chained conditions and short-circuit evaluation
- an execution trace, a variable inspector and a step limit

## Tests

The interpreter and the language rules are tested with Node's built-in test runner:

```sh
node --test tests/uac.test.js
```

CI runs those tests and also builds the original parser with flex, bison and gcc, then
checks a smoke program:

```sh
printf 'a = 10:\nyazzz a + 24:\nçıkış:\n' | ./uac
# 34
```

## Repository layout

```
UAC.l                     flex scanner (original)
UAC.y                     bison grammar (original, portable exit fix)
example.UAC               original sample program
ReportOfTheProject(readMe)  original design report
lex.yy.c, y.tab.c/.h      generated parser sources
docs/                     the GitHub Pages site
  index.html              six tabs: overview, code, blocks, grammar, reference, about
  static/uac.js           lexer, parser and interpreter (also used by the Node tests)
  static/playground.js    code editor, output, variables, trace
  static/blocks.js        block editor and UAC code generator
  static/site.css         shared design system
  static/uac.css          site-specific layout
tests/uac.test.js         interpreter tests
.github/workflows/verify.yml  Node tests + original parser build
```

## Limitations

This is a teaching language, not a production runtime. It has no keyboard input, strings,
functions or error recovery beyond stopping at the first bad token. Names longer than one
letter are rejected with an explanation. The browser lab implements the intended semantics;
the C parser retains the original assignment's debug actions.

## Credits

Original language, scanner, grammar and report: **Umut Alperen Cengiz**. The browser lab and
tests were added to make the language runnable and teachable; the original sources remain
the reference for the syntax.
