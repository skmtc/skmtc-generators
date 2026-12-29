# Retro: #297, every generator on the new Cake Shop Names patterns (PR #300)

## 1. Summary

#297 asked to pin the new `@skmtc/cake-shop`, record what each generator writes for its new patterns, and file what fails.
PR #300 merged as c59ac846 with cake-shop 0.5.0 and a compile record of 26 generators. #298 and #299 have the faults. CI on main is green.
Run `2026-12-29-tsbsp2`, before this retro: 1h 20m (30m 46s agent time), 19,263 input, 23,153,888 cached and 128,976 output tokens, est. $2.92 plus unpriced steps.
`implement` took the most: 1h 07m and 17.9M cached tokens. Its cost shows $0.00, because its model has no price. About half of its compile time was for a version that the ticket had dropped.
`review_standard` has the highest recorded cost: $2.34 in 7m 00s, with no findings to fix. It ran the changed Blood test again, which was the one part that needed a second look.

## 2. Findings

| What happened | Cost | Kind | The change that prevents it | Issue |
| --- | --- | --- | --- | --- |
| `implement` compiled all generators on cake-shop 0.4.1. Comments at 21:19 and 21:29 had moved the ticket to 0.5.0, and the author read them at 21:47, just before it filed the issues. | 33 min of compile time, one issue draft and one test change | workflow | `implement` prompt: read the comments again before a long job. `orbital-delivery-lead` skill: send a scope change to an active run with `message_run`. | [orbital-workflows#140](https://github.com/dmitrigrabov/orbital-workflows/issues/140) |
| `names:compile` writes one file for all generators, so 26 compiles ran one after another. The type-check tests of 28 packages ran four at a time in about 5 minutes. | 30 to 33 min for each full pass | tool-cost | `.scripts/names.ts`: write one record file for each generator with its own pins, as `.scripts/quality/` has. Then generators can run side by side. | triage |
| `implement` ended its turn to wait for the compile. The session ended, and the compile stopped after 17 of 26 generators. | One resume, one compile run again, about 20 wait calls | workflow | `implement` prompt: name one way to wait inside the turn, and say that the turn ends only at the handoff. | [orbital-workflows#92](https://github.com/dmitrigrabov/orbital-workflows/issues/92) |
| The pin made `test:typecheck` of both Blood packages fail on 0.4.1, and of `gen-blood-http` on 0.5.0. They compile all of Names. Neither the ticket nor `CLAUDE.md` says so. The fork of the self-review found it. | One fix, two more test runs. Without the review, one red CI round | navigation | `CLAUDE.md`, "The table of generator by pattern": after a change of the cake-shop pin, run `test:typecheck` for each package whose test imports `cakeShops`. | triage |
| "Done when" asks for a comment on the ticket, and the `implement` prompt forbids a change to the ticket. Five steps reported the comment as still to do. | Five reports, and the table copied through each step | steering | `implement` prompt: permit a comment that a "done when" item asks for, or hand its text to `close_ticket`. | [orbital-workflows#90](https://github.com/dmitrigrabov/orbital-workflows/issues/90) |
| `deno lint` gave 25 false problems in the worktree, because plugin 0.1.4 is silent under `.orbital`. | Three clones | check | Root and member `deno.json` files: pin `@skmtc/lint-plugin` 0.1.5. | [#293](https://github.com/skmtc/skmtc-generators/issues/293) |
| The reviewer's nit says that seven type-check tests use the Names document. They use `awkwardNamesDocument`, a fixture of `test-support/mod.ts`. `follow_on` then repeated the nit as a defect of the PR text. | One wrong nit, repeated once | review-rule | `review` prompt: before a comment calls a sentence false, name the import or the line that shows it. | triage |

## 3. Keep

- Run the generated code for a pattern, and do not only compile it. `erlc` accepts the module of #298, and only a call showed the fault. Add it to `CLAUDE.md`, "The table of generator by pattern".
- Read the ticket's comments just before the first public write. It stopped one issue that the ticket had ruled out. It is in orbital-workflows#140.

## 4. Deferred

- `.scripts/names.ts:212`, `withGenerator`: a compile of one generator writes the current pins for the whole record. Who follows `CLAUDE.md` and compiles one generator after a pin moved then labels 25 old rows as new. Source: the [deferred findings of PR #300](https://github.com/skmtc/skmtc-generators/pull/300#issuecomment-8201938595).
- `.scripts/scorecard-coverage.ts:163`, `toComponentFiles`: it finds the files of a component by the start of the name. A component with no file can count as `rendered`, such as `Drink` in `gen-php-dto`. A reader of `NAMES.md` meets it. The reviewer dropped it for lack of evidence. On 0.4.1 I saw it for `Jam`: `gen-php-dto`, `gen-ruby-data` and `gen-csharp-stj` wrote no file for it, and the record said `rendered`.
- `RsSerdeUnionDecode.ts`, `PhpDtoUnion.ts` and the union of `gen-blood-json`: a discriminator value that two members share reads as the first member. PHP gives no error for the second `match` arm. A user with such a document meets it. The [ticket](https://github.com/skmtc/skmtc-generators/issues/297) says that the document is at fault, so there is no issue.
- `NAMES.md`, the URL table on #297: only the Erlang row comes from a run. The others come from a read of the code, and a wrong URL there would show only to a user of that SDK.
