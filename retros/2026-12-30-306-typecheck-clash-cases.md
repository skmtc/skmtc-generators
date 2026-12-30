# Retro: #306, compile the name clash cases in the typecheck tests of the SDK generators

## 1. Summary

#306 asked for 22 compile tests across 11 SDK and server generators (Java, Ruby, Scala, Python, C#, Swift, PHP, Rust, Blood, Erlang, Hono). Each test covers a name clash case that until now was checked only as text. All 22 were delivered as test-only changes in PR #314, merged as `20d0430c` with CI green, and each case compiled. Run `2026-12-30-gpg9ig` took 22m 23s: 21,926 input, 13.6M cached and 60,589 output tokens, an estimated $7.02. `implement` cost the most: 14m and $4.99, about 70%. That was worth it. It ran each package's compiler serially, plus one failure demo per language. The ticket's Context section (line numbers, how `skip` arrives, the change for each demo, the traps) left almost no exploration, and review found nothing.

## 2. Findings

| What happened | Cost | Kind | The change that prevents it | Issue |
| --- | --- | --- | --- | --- |
| The ticket's Commands section says to export `PATH` and `JAVA_CLASSPATH` "once, in the shell of the run", but agent Bash calls keep no env between calls. The first Java failure demo failed in 10 ms on a missing classpath, not on the break. | ~1 min, one misleading red run | steering | orbital-ticket-prep template: write each command with its env inline (`JAVA_CLASSPATH=… deno task test:typecheck`), or point to a `.scripts/typecheck-env.sh` to source in the same call | triage |
| In `implement`, the 4 Java tests were appended to `gen-java-http/test/typecheck.test.ts` with a shell heredoc, against the user's rule and the step prompt. Only the author's own report caught it. No hook did. | 0 min of rework; a rule broken unseen | check | Claude Code PreToolUse hook on Bash: refuse `cat >>`/`<<'EOF'` redirects into tracked `*.ts` files | triage |
| `deno lint` on main reports 24 problems in untouched files (`test-support/check*.ts`, `gen-effect-schema`, `gen-md-types`, …). The author had to sort which, if any, were theirs. | ~2 min, plus noise in every summary | check | Make `deno lint` exit 0 on main and gate it in CI, with #293 | [#293](https://github.com/skmtc/skmtc-generators/issues/293) (commented) |
| The ticket gave no expected file lists. Each list came from writing `[]`, running the test and copying the actual list from the diff: one extra run per package. | ~3 min of extra compiler runs | tool-cost | none needed: the extra run is a short failure before the compiler starts. Keep as practice (see Keep) | none: cheap, deliberate |
| The `skip` tests of Java, Ruby, Scala and Python prove only that the output compiles, not which tag names the accessor, as the ticket's Traps said. Review noted the same. | 0 min; a known gap | ticket | none here: the text tests in `mod.test.ts` carry it | none: ticket already decided |

## 3. Keep

- In a file-list assertion, first write `[]`, run once, then paste the actual list after checking it against the text test. Worth a line in the skill's `references/finish.md`, next to the rule to assert files before compiling.
- A ticket Context section with a "Change → Result" table for each failure demo made every demo one edit and one run. Keep it in the orbital-ticket-prep template; it is already used there.
- Running one package's `test:typecheck` at a time, not in parallel agents, kept the logs readable and cost little: about 1 to 40 s per package.

## 4. Deferred

- `deno lint` reports 24 problems on main in files outside this ticket (`test-support/check*.ts:1`, `test-support/golden.ts:1`, `test-support/checkPython.ts:88`, `gen-effect-schema/src/coercion.ts:14`, `gen-effect-schema/src/Effect.ts:113`, `gen-hono/src/HonoApp.ts:40`, `gen-md-types/src/lang/MdFile.ts:33,40,49`, `gen-shadcn-form/src/schemaToField.ts:38`, `gen-arktype/src/ArktypeObject.ts:203`, `gen-ruby-data/src/base.ts:145`). Every author who runs the root checks meets them. See #293.
- The `skip` compile tests (Java, Ruby, Scala, Python) do not prove the skip itself. A regression in which tag names the accessor would pass them and fail only the text test in `mod.test.ts`.
- The "no text test" cells of the #306 Context table were left out by the ticket's decision, among them: C#, Swift, PHP, Rust and Erlang `skip`; Swift tags and methods; Scala and Python method names. No compile test covers these.
- The other seven failure demos (Ruby, Python, Swift, Blood, Erlang, PHP, Rust) stand on the author's report alone. The reviewer re-ran Java, Scala, C# and Hono.
