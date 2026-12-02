# Feature Map — `byox-shell`

## Architecture
- `src/core/lexer.ts` — Quotes (`'`, `"`), escape sequences, `$VAR` interpolation, and operators (`|`, `>`, `>>`, `<`, `&&`, `||`, `;`).
- `src/core/parser.ts` — Pipeline and logical command-chain AST parser.
- `src/core/evaluator.ts` — Pure built-ins (`echo`, `pwd`, `cd`, `env`, `export`, `unset`, `alias`, `history`, `cat`, `grep`, `wc`, `sort`, `head`, `tail`, `ls`, `mkdir`, `touch`, `help`).
- `src/adapters/virtual-env.ts` — Sandboxed in-memory filesystem and session environment adapter.
- `src/ui/server.ts` — Web Terminal Playground (`GET /`, `POST /api/exec`, `GET /api/history`, `GET /api/env`).
- `src/cli/index.ts` — CLI `-c "<command>"` and interactive REPL.

## Verification
`node scripts/run-guardrails.ts && node --test tests/*.test.ts`
