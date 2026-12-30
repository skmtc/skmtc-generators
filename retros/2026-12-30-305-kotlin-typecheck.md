# Retro: #305, compile the output of both Kotlin generators in CI

## 1. Summary

- **Ticket.** Add `checkKotlin`, a `test:typecheck` task and CI setup for `gen-kotlin-jackson` and `gen-kotlin-spring`, with an `ApiError` test that fails without the fix of #304.
- **Delivered.** PR #308, merged as faa12569. CI on main is green. The review found 0 findings and the run had 1 review round.
- **Figures.** Run `2026-12-30-3c7iwm` took 18m 40s (15m 35s of agent time). Tokens: 17,273 input, 10.15M cached, 70,953 output. Estimated cost: $7.25.
- **Most costly step.** `implement`, at 9m 08s and $3.80. This was worth it: the ticket's Context section gave paths, versions, a SHA-256 and the traps, so there was no exploration or rework.
- **Second step.** `review_standard` cost $2.31. It read the CI logs of both jobs by hand, which is the one check that no test makes (finding 1).

## 2. Findings

| What happened | Cost | Kind | The change that prevents it | Issue |
| --- | --- | --- | --- | --- |
| If a package with a `test:typecheck` task is left out of the `if` list of "Typecheck generated output" in `tests-coverage.yml`, CI stays green. The reviewer had to open the logs of both coverage jobs to see that the tests ran and were not ignored. | Part of the 4m 20s review. Each future language ticket pays the same. | check | In `test-support/test/workspace.test.ts`, assert that each member whose `deno.json` has `test:typecheck` is in that `if` list. | triage |
| Coveralls went red for both Kotlin packages (−1.4% and −3.2%). `coverage:report` counts `test/generate.ts` and `test/typecheck.test.ts`, and the coverage run skips the typecheck tests. The `check` step spent time on the red statuses before it found that they are not a gate. | Part of the 47s `check` step. The noise repeats on each typecheck PR. | check | Make the `coverage:report` task of each member leave out `test/`, for example with `--exclude=test/`. | triage |
| `deno lint` in `test-support` gives `ban-unused-ignore` on every `check*.ts`, because the `skmtc/*` rules do not run under `.orbital/`. So a local lint run cannot gate a run. The ticket warned of this, so it cost almost nothing here. | Under 1 minute | check | Make the lint plugin resolve in a worktree under a dot folder (see the memory note on lint-plugin scope), or have the workflow's lint run in a path with no dot folder. | none: known trap (#293) |
| I guessed that the `ApiError` run writes 4 files. It writes 3: the model and `ApiError2` share `ApiError.generated.kt`. That took one failed typecheck run. | About 1 minute | navigation | None needed: the test assertion now records the file list. | none: recorded in test |

## 3. Keep

- A ticket Context section with the exact versions, digests, file counts and traps that someone checked. With it, a three-package CI change took one pass. That practice is the orbital-ticket-prep skill.
- To prove a "done when", revert the fix line, quote the compiler's errors in the PR, and add a committed negative test against a check that always passes. Write this in the twin pattern of `CLAUDE.md` "Checking the generated output".

## 4. Deferred

- `test-support/checkKotlin.ts` asks for Jackson "2.18 or later", but `test-support/checkJava.ts` asks for "2.15 or later". A person who sets up the Java tools from the error text could pick a version that CLAUDE.md does not support. Source: the implement summary.
- `.scripts/scorecard-checks.ts` still has its own `checkKotlin`, with `-nowarn` and `SCORECARD_KOTLIN_CLASSPATH`. The two Kotlin checks and their two variables can drift apart, and scorecard users meet this. The ticket left joining them out of scope.
- The coverage statuses for `gen-kotlin-jackson`, `gen-kotlin-spring` and the total are red on PR #308. Every typecheck PR meets the same noise until finding 2 is fixed. Source: the `check` step.
- CI ran the typecheck on temurin 17 and the local run used JRE 27. No difference was seen, and run time on the runner was not measured.
