# Retro: #311, compile the output of the three shadcn generators

## 1. Summary

- #311 asked for typecheck tests for gen-shadcn-form, gen-shadcn-select and gen-shadcn-table, and for three fixes: select path parameters, `CustomValue` optional keys in gen-typescript, and no hook argument for an operation with no parameter.
- Delivered in PR #323 (squash `abd5f108`). CI on main is green, and the follow-on check passed on main.
- Run `2026-12-30-4rawcx`: 49m 02s wall clock, 45m 51s agent time. Tokens: 22,433 input, 41.5M cached, 185,033 output. Estimated cost $18.39.
- The costliest steps were implement ($8.77, 18m 51s) and review ($7.31, 19m 36s).
  - The review was worth its cost. It found two comments that were false, and three real deferred defects, one of which (`value`/`key`) my self-review had not seen.
- One review round: two should-fix threads, fixed in 1m 32s.

## 2. Findings

| What happened | Cost | Kind | The change that prevents it | Issue |
| --- | --- | --- | --- | --- |
| `deno lint` in the `.orbital` worktree reported every `skmtc/*` ignore as unused, because plugin 0.1.4 is silent under a dot folder. I had to copy the diff into a `/tmp` worktree to lint it for real. | ~6 min, ~2 lint passes | check | Pin `@skmtc/lint-plugin` 0.1.5 in root and members (#293). | [#293](https://github.com/skmtc/skmtc-generators/issues/293) |
| The ticket's "Evidence" credited the form's 3 errors to `placeholder`/`defaultValues` (fix 2). They came from the union properties (#263), which the ticket's enrichments already route around, so fix 2 has no compile test in the form. | ~3 min to prove by reverting | ticket | orbital-ticket-prep: tie each error in Evidence to the fix that removes it, by reverting the fix and compiling. | triage |
| I wrote two comments in the test stubs ("follow the guide", "has the props of the shadcn source") that claimed more than the stubs give. The reviewer caught both with the registry sources and a `deno check`. | 1 review round, $0.71 | review-rule | Author prompt: a comment that says a stub matches an outside source must name what it leaves out. The reviewer keeps checking stub comments against the source. | triage |
| The field's spread `...pathParams` uses the path-parameter names as prop names. A parameter named `value` or `key` compiles and sends the wrong request. My self-review found only `label`/`lens`/`placeholder`, and the reviewer found `value`/`key`. | deferred | ticket | The ticket's "Decided" section chose the spread shape. Ticket prep should check prop-name clashes before deciding a props shape. | triage |
| #313 merged during the run, so the rebase conflicted in 11 generated files and READMEs. The ticket comment's rule (take main, run `golden`) made it mechanical. | ~2 min | workflow | None needed: the rule worked. Keep writing it into tickets that touch goldens. | none, worked as designed |
| The self-review at `high` ran as a forked agent, and Orbital records none of its tokens, so the implement row understates its cost. | unknown tokens | tool-cost | orbital-workflows: record forked sub-agent usage in run stats. | triage |
| `deno fmt --check` fails on all new files, as it does on main, so I could not use it as a check. | ~1 min | check | Same as #293, item 2. | [#293](https://github.com/skmtc/skmtc-generators/issues/293) |

## 3. Keep

- A broken-output test in each typecheck test, with its broken member named, plus a file-count assert. Already in the #307 twins; CLAUDE.md "Checking the generated output" could name the pattern.
- Remove-the-line checks for each fix before review. They found that fix 2 has no form compile test. Already in the workflow prompt.
- The ticket's import map and stub table, given as decided facts. They saved the whole setup step. Keep this in orbital-ticket-prep.

## 4. Deferred

- `gen-shadcn-select/src/ShadcnSelectField.ts` spreads `...pathParams` into the select's own props.
  - A path parameter named `value` or `key` compiles and sends the wrong request. One named `label`, `lens` or `placeholder` gives TS2741.
  - Anyone whose API has such a parameter meets it.
  - Fix: one `pathParams` prop. Source: [PR #323 deferred (a)](https://github.com/skmtc/skmtc-generators/pull/323#issuecomment-8224944281).
- `gen-shadcn-table`, `TanstackColumns`: columns of two value types do not compile against the guide's `DataTable<TData, TValue>`.
  - The test stub hides this.
  - Anyone with a table of two columns of different types meets it.
  - Source: [deferred (b)](https://github.com/skmtc/skmtc-generators/pull/323#issuecomment-8224944281).
- `HookArgument.ts` and `PathParamArgument.ts` are byte-identical in gen-shadcn-select and gen-shadcn-table, against CODING_STANDARDS "a copy goes to the language package".
  - Source: [deferred (c)](https://github.com/skmtc/skmtc-generators/pull/323#issuecomment-8224944281).
- `gen-shadcn-form/src/schemaToField.ts`: `complexity.ts` exits 1, as before this run. The ticket says not to split it here.
- No compile test shows fix 2 in the form (`defaultValues?`, `onSuccess?`). Only the golden and the gen-typescript unit test guard it.
