# Retro: #307, compile the output of five TypeScript server and data generators

## 1. Summary

#307 asked for compile checks for gen-express, gen-supabase-hono, gen-msw, gen-effect-http and
gen-tanstack-query-supabase-zod, plus a fix for gen-msw path parameters. It is delivered in PR #315
(squash `50273fbb`). Each package has a `test:typecheck` with a file count, a broken-member test and
a missing-library test. `checkGenerated` has a `load` option. gen-msw types each path parameter as
`string`. Run `2026-12-30-v3ikp1` took 34m 11s, with 19,639 input, 20.45M cached and 94,503 output
tokens, about $10.03. `implement` cost the most (13m 51s, $5.40). That was worth it: the ticket's
Context section (versions, file counts, stub shapes, traps) left almost no exploration to do.

## 2. Findings

| What happened | Cost | Kind | The change that prevents it | Issue |
| --- | --- | --- | --- | --- |
| `deno lint` in the `.orbital/` worktree reported only old ban-unused-ignore noise. It missed two real errors in new code: `skmtc/tostring-purity` (`new List` in `MswPathParams.toString()`) and `skmtc/no-template-imports` (`test-support/handwritten.ts`). CI on the PR failed, and `check` fixed both in 9c13944e. | about 6m of `check`, $1.08, 1 extra CI round | check | Pin `@skmtc/lint-plugin` 0.1.5 so lint works under a dot folder (#293). Until then, the author runs lint on a copy outside `.orbital/`. | https://github.com/skmtc/skmtc-generators/issues/293 |
| A CLAUDE.md line I added said the output of all five packages reads the environment when it loads. That is false for gen-express and gen-effect-http. My self-review fixed the same claim in three test comments but not in CLAUDE.md. The reviewer caught it. | 1 review round, about 1m address | review-rule | Add to the reviewer's rules: when a self-review commit rewords a claim, grep the diff's docs for the same claim. | triage |
| The ticket's Context put "the output of all five reads the environment" under Decided, unchecked. The claim spread from there into my prose. | part of the round above | ticket | `orbital-ticket-prep`: mark a fact that no one ran as "assumed", not "Decided". | triage |
| core 0.85's `List` has no `bookends` option, but the cached older lang-typescript docs and `List` source showed one. This cost one failed `deno check`. | about 1m | navigation | Add to the skill's `references/typescript.md` that `List` (core ≥0.85) is `new List(items, separator)`, and to wrap braces in `toString()`. | triage |
| The cwd persisted after a `cd` into a cake-shop folder. Later relative commands then ran in the wrong folder. | about 1m | tool-cost | None needed: use absolute paths in Bash, as the harness already says. | none, already documented |

## 3. Keep

- A ticket Context with exact versions, file counts and "the member to break" made the tests a copy job. Keep it in `orbital-ticket-prep`.
- A proof for each guard (undo the line, see the test fail) found nothing wrong this time, but it showed that the typed stubs catch a wrong argument (TS2322).
- The missing-library test, which drops one import-map entry and expects its name in the failure, is cheap and generic. Add it to the typecheck twin pattern named in CLAUDE.md.

## 4. Deferred

- `gen-msw/src/MockRoute.ts`: example data for `Cake` has only some of its required properties, so five Cake Shop handlers do not compile. The test skips them. Anyone who uses gen-msw mocks with strict types meets it (#262).
- `gen-tanstack-query-supabase-zod`: a parameter named `data` or `error` gives TS2300. It is not in the test. A user with such a parameter meets it (#261).
- gen-express and gen-supabase-hono: `/pets/{id}` beside `/pets/id` is not in the tests. It needs a design (PR #304).
- `deno fmt --check` fails for the new test files, as for most files on main (#293).
- gen-effect-http is compile only, though Effect loads with no permissions (the reviewer checked). A load step could be added to its typecheck test. Source: https://github.com/skmtc/skmtc-generators/pull/315#discussion_r5098941246.
