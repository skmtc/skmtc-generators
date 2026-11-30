# Retro: #175, Kotlin generators make names with `sanitize` (PR #178)

## 1. Summary

#175 asked both Kotlin generators to make names with lang-kotlin's `sanitize`, from a patch in the ticket, with tests and an output comparison.
PR #178 merged as 8f7ef476 with no fix round. Four of 4,744 output files changed, one line each, as the ticket said.
Run `2026-11-30-nfhv3c`, before this retro: 18m 11s (15m 59s agent time), 21,763 input, 6,023,245 cached and 80,936 output tokens, est. $6.68 (forked review tokens not recorded).
`implement` cost the most: 6m 02s and $2.85. It was worth it for the tests and the comparison. `review_standard` cost almost as much (5m 10s, $2.55) and repeated most of that proof, with no blocking, should-fix or nit finding.

## 2. Findings

| What happened | Cost | Kind | The change that prevents it | Issue |
| --- | --- | --- | --- | --- |
| `implement` wrote a comparison script and `review_standard` ran it again. Its first try used `--no-lock` outside the workspace, and Deno's 24-hour dependency age rule refused core 0.63.4. The next failed on `/tmp` and `/private/tmp`. `follow_on` generated the output again to compile and compare it. | Part of $2.85, $2.55 and $0.59; 2 failed tries | tool-cost | `.scripts/compare-output.ts`, run with the workspace config, a frozen lockfile and real paths. | [#167](https://github.com/skmtc/skmtc-generators/issues/167) |
| `review_standard` repeated all nine temporary code changes that `implement` had listed. Each gave the result that `implement` reported. | Part of 5m 10s and $2.55 | steering | `prompts/implement-ticket-dg/review.md`, "name the test that fails": say to sample the listed changes, and to run what the author did not. | triage |
| `implement` and `review_standard` found no `kotlinc`, so they compiled no Kotlin. `follow_on` did, after the merge, with the compiler in Gradle 9.5.1. A compile error would have reached `main`. | Part of `follow_on`'s 2m 48s; no compile before the merge | information | `CLAUDE.md`, Commands: how to compile Kotlin output with Gradle's `kotlin-compiler-embeddable` jar and `java`, and the Spring and Jackson jars it needs. | triage |
| `implement` did not run its enum test on the old enum code. `review_standard` did, and all 42 jackson tests passed, so the test does not tell the new enum code from the old. | 1 check left to the reviewer; no rework | steering | `prompts/implement-ticket-dg/implement.md`, "which test fails": also run the new tests with each changed source file at its base version, one at a time. | triage |
| The installed `skmtc-lang-kotlin` skill taught `sanitizePropertyName` and `replaceAll`, which the ticket removes. skmtc's `main` has the new text (skmtc/skmtc#558). The installed skill is a link to a local skmtc checkout, 14 commits behind `origin/main` when I wrote this. | No rework, because the ticket had the patch; the summary reported a skill gap that skmtc had closed | steering | Link `~/.claude/skills/skmtc-*` to a checkout that only follows `origin/main`, and update it before a run. | triage |
| `deno lint` skips the `skmtc/*` rules under `.orbital/`, and failed on an unused ignore in `test-support/checkGenerated.ts`. `implement` linted a copy through `tail`, which hid the exit codes. `review_standard` linted its own copy and read them. | 2 scratch copies | check | `deno/lint-plugin/src/shared/target.ts`: judge dot segments relative to the lint root. | [skmtc#474](https://github.com/skmtc/skmtc/issues/474) |
| `CLAUDE.md` step 5 asks `complexity.ts` to exit 0, but `gen-kotlin-jackson` exits 1 on `main`. The ticket had to state its own rule. | One ticket trap; a comparison with the base | steering | `CLAUDE.md` step 5: ask for no new or higher entry than the base. | [#141](https://github.com/skmtc/skmtc-generators/issues/141) |
| In `implement`'s forked review, a `deno info` call added `jsr:@skmtc/lang-kotlin@*` to `deno.lock`, which this run had to leave alone. The fork restored it. | 1 restore; the commit was not affected | steering | `CLAUDE.md`, Commands: use `--no-lock` and an exact version when you only inspect a package with `deno info`. | triage |

## 3. Keep

- The ticket had the patch, its base commit, the expected file counts and the traps, so `implement` took 6 minutes. Write this in `orbital-ticket-prep`, for work that starts from a tested patch.
- `follow_on` compiled output from the base and from `main`: the base probe failed (74 errors) and `main` gave 0. Add this to the skmtc-generator skill's `references/finish.md` §3.

## 4. Deferred

Sources: the [reviewer's comment](https://github.com/skmtc/skmtc-generators/pull/178#issuecomment-7291090684) ("review") and the step summaries. In the first five entries, the run reports success. The compile errors there come from Kotlin's rules, because nobody compiled those cases.

- `gen-kotlin-jackson/src/KotlinObject.ts:313`, `KotlinEnumEntries.ts:79`, `gen-kotlin-spring/src/SpringBinding.ts:24`: document text goes into Kotlin strings without escapes (`$filter`, `$ref`, `a"b`). `KotlinSealedInterface.ts:101` and `:176`, and `operationParts.ts:51-59` and `:73`, have the same pattern, from reading the code only. Anyone with `$`, `"` or `\` in these places meets it, for example with OData parameters (review 1).
- `gen-kotlin-spring/src/SpringControllerMethod.ts:57` and `OperationInputs.ts:46`: a parameter `service` hides the controller's property, and a parameter `body` clashes with the request body. Anyone with such an operation meets it. `body` is close to the excluded clashes, so the owner decides (review 2).
- `gen-kotlin-jackson/src/KotlinObject.ts:336`: the property `additional_properties` clashes with the map for extra keys, and the fallback name is not checked. Anyone with an object that has both meets it. It is also close to the excluded clashes (review 3).
- `KotlinObject.ts:303`, `KotlinEnumEntries.ts:69`, `gen-kotlin-spring/src/base.ts:24`: two document names can become one Kotlin name (`_id` and `id`, `<` and `>`, `+1` and `-1`). Anyone with such names in one class, enum or operation meets it. #175 excludes clashes (self-review).
- `gen-kotlin-jackson/src/base.ts:12`, `gen-kotlin-spring/src/base.ts:37` and `:87`: model and tag class names (`404Error`, `2faService`) and `serviceMethodName` are not made valid. Anyone with such a name or setting meets it. #175 excludes class names and does not mention `serviceMethodName`; nobody generated that case (self-review).
- `KotlinObject.ts:307`: Jackson may write `xAxis` or `URL` under another name when there is no annotation. Users with such properties could meet it when they serialize. Not verified; the reviewer dropped it (self-review).
- `gen-kotlin-jackson/src/toSynthesizedName.ts` (`toSegments` 20, `toOperationRootedName` 11) and `sealedMembership.ts` (`walkSchema` 12): over the complexity limit on `main`. Anyone who changes the package meets it ([#141](https://github.com/skmtc/skmtc-generators/issues/141)).
- Not run: a Jackson or Spring round trip at runtime. The ticket does not ask for one (follow_on).
- `/tmp/skmtc-175` (44 MB) is still on the host. The next run on this machine meets the disk use (implement, follow_on).
