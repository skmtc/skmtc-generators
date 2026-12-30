# Retro: #310, required parameters and the option id of the shadcn select and table

## 1. Summary

- #310 asked that the output of gen-shadcn-select and gen-shadcn-table compile for two cases: an item `id` that is missing, a number, optional or nullable, and a required parameter that is not in the path. The value of an option becomes `String(item.id)`, and each required parameter becomes a prop. The three shadcn packages go to 0.5.0.
- Delivered in PR #327 (squash `f24994b6`) after one review with no findings. CI on main is green, and the follow-on check passed on main. #310 and #265 are closed.
- Run `2026-12-30-wfnlox`: 23m 08s wall clock, 18m 59s agent time. Tokens: 17,041 input, 15.3M cached, 88,868 output. Estimated cost $8.89.
- The costliest step was implement ($4.85, 11m 23s). It was worth it: the ticket's Context section gave the code to write, the traps and the expected golden diff, so there was no exploration and no fix round.
- Review cost $3.15 (5m 30s) and confirmed a clean diff. Its two dropped findings repeated the author's.

## 2. Findings

| What happened | Cost | Kind | The change that prevents it | Issue |
| --- | --- | --- | --- | --- |
| The author's `/code-review high` (forked) raised 5 findings and the reviewer raised 2. Each contradicted the ticket's "Decided" or "Not in this ticket" section (`String(item.id)` for a nullable id, flat props, #261), so all 7 were dismissed by hand. | ~3 min and two forks whose tokens are not recorded | workflow | orbital-workflows: pass the ticket's "Decided" and "Not in this ticket" sections to the `/code-review` call of the implement and review steps as accepted decisions. | triage |
| Orbital records no tokens for the forked `/code-review` in implement and review, so those two rows understate the run's cost. This is the second run in a row (see retro #311). | unknown tokens | tool-cost | orbital-workflows: record forked sub-agent usage in run stats. | triage |
| `deno fmt --check` fails on main's sources, so I could not use it as a gate on the new files. | ~1 min | check | Make `deno fmt --check` pass at the root (#293, item 2). | [#293](https://github.com/skmtc/skmtc-generators/issues/293) |
| To show that each new test fails on main, I copied the test files into a throwaway `git worktree` of `origin/main`. This worked, but every run rebuilds it by hand. | ~2 min | navigation | `CLAUDE.md`, "Testing": add one line on how to run a new test against main (a temporary worktree of `origin/main`, with the test file copied in). | triage |

## 3. Keep

- A ticket Context section with the exact code it decided on, the traps, the expected golden diff and the file count to assert. Implement needed no exploration. Keep this in orbital-ticket-prep.
- In each e2e test, assert the "still works" cases (`{}` for optional parameters only, no argument for no parameter) next to the new ones. The mutation of the `required` filter broke one of them too.
- Before review, make each new line wrong on purpose (`&& false`, `|| true`), run the tests and see one fail. Already in the workflow prompt.

## 4. Deferred

- `gen-shadcn-select/src/ShadcnSelectInput.ts`: when the `id` is optional or nullable, an item with no `id` gets `value="undefined"` or `"null"`, and two such items share one React key. Anyone whose list has items with no `id` meets it at runtime. This was decided in #310; source: the self-review.
- `gen-shadcn-select/src/ShadcnSelectFieldProps.ts`: a number `id` goes through `Lens<string>` and `onChange(string)`, so a form field that holds a number gets text. Anyone whose foreign key is a number meets it. Source: the self-review.
- `gen-shadcn-select/src/RequiredParams.ts`: a required parameter named `value`, `key`, `label`, `lens`, `placeholder` or `onChange` clashes with a prop of the component. It still compiles, and the hook gets the wrong value. The README lists this. Source: the self-review and retro #311.
- `gen-shadcn-table/src/RequiredParams.ts`: React strips a required parameter named `key`, so the hook gets `undefined`. The README lists this.
- In both packages, the hook takes a required query or header parameter and does not send it. Every user with such an operation meets it until #261 lands. Source: PR #327.
- In both `RequiredParams` classes, a path parameter with an explicit `required: false` (which breaks the OpenAPI spec) is no longer a prop, so the URL gets `undefined`. The reviewer dropped this under CLAUDE.md rule 4. Source: the review of PR #327.
- `HookArgument.ts` and `ParamArgument.ts` are still copied in both packages. The ticket decided to keep the copies.
