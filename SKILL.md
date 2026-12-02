# `byox-shell` Agent Skill
1. Consult `FEATURE_MAP.md` and `feature-map.json` before modifying lexer, parser, or built-in commands.
2. Keep `src/core/` pure (no `node:fs`, `node:http`, `adapters`, `ui`, `cli`).
3. Zero comments in `src/**/*.ts`. No `useEffect`, explicit `any`, `eval`, or hardcoded secrets.
4. Run `node --test tests/*.test.ts` and `node scripts/run-guardrails.ts` after every change.
