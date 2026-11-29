# Retro: #162, one owner for the identifier rule (PR #163)

## 1. Summary

#162 asked both TanStack generators to use lang-typescript's `sanitizePropertyName` in place of Babel's identifier package, and to drop lodash from the root import map.
PR #163 merged as 7ecd89e4 with no review round. The five published releases pass a consumer `deno check` from JSR, which the old ones fail.
Run `2026-11-29-oogsti`, before this retro: 19m 37s (18m 04s agent time), 22,821 input, 12,962,026 cached and 109,244 output tokens, est. $6.38 (forked `/code-review` tokens not recorded).
`implement` cost the most: 9m 31s and $3.42. Its 13-document comparison met the done-when, although the changed field never reaches the output.

## 2. Findings

| What happened | Cost | Kind | The change that prevents it | Issue |
| --- | --- | --- | --- | --- |
| The ticket changed `headerParams`, which no `toString()` reads, and called the helper "the same rule"; four of the five self-review findings concern that field or its tests, none was fixable within the ticket, and the real defect (headers are never sent) stayed. | Most of $6.38 for no output change; new tests pin an unread field | ticket | orbital-ticket-prep: for a render change, generate once and quote the output line that changes; with none, ticket the field's use or removal. | triage; evidence on [#123](https://github.com/skmtc/skmtc-generators/issues/123), whose done-when names unread `queryParamArgs` |
| "The repository's bench documents" do not exist here, so `implement` picked them from a sibling checkout and wrote `dump.ts` again; `light_check` reused it from `/tmp`. | ~3m of implement, part of light_check (4m 03s, $1.38); seen in #154 and #157 | tool-cost | Add `scripts/compare-output.ts <base-ref> <docs-dir>` and name the bench documents in `CLAUDE.md` Commands. | triage |
| `release.ts` publishes whenever it writes, so "bump through the release script only" meant repeated dry runs and hand edits to five `deno.json` files; `light_check` checked them on a base copy, as no test pins a `fetch-zod` version. | ~1.5m implement, part of light_check | tool-cost | `.scripts/release.ts`: a `--write` mode that applies the plan and publishes nothing. | [#67](https://github.com/skmtc/skmtc-generators/issues/67) |
| `follow_on` ran its comparison with the repository's `--config`, which resolved `jsr:…@0.2.40` to the workspace member with no warning for that version, then needed a second rerun for a missing `@std/path`. | 2 reruns, part of 1m 51s ($0.51) | navigation | `CLAUDE.md`: test a published release from a directory outside the workspace, with its own `deno.json`. | triage |
| `coverage/coveralls` failed at -0.8%: base run 46298142577 (aea64d6) split its uploads over Coveralls builds 83354915 (13 members) and 83354916 (5), and the PR was compared with the first; none of 5 other `main` runs checked split. | `check` (1m 10s, $0.57) mostly spent on it; `merge` explained it again | check | `tests-coverage.yml`: upload every member's lcov from one job after the matrix, or create the parallel build before it. | triage |
| The done-when grep matched a quoted error in the #157 retro, so `implement` reworded a historical record and the self-review objected. | ~1m, 1 review finding; later retros must avoid the package names | ticket | orbital-ticket-prep: run each grep done-when on `origin/main` when writing it, and exclude `retros/`. | triage |
| `deno lint` skips `skmtc/*` rules under `.orbital/`, so `implement` linted a copy outside dot-directories. | ~1m, 1 scratch copy | check | `deno/lint-plugin/src/shared/target.ts`: judge dot segments relative to the lint root. | [skmtc#474](https://github.com/skmtc/skmtc/issues/474) |
| "The user hasn't heard from you" prompts interrupted unattended turns (four in `implement`, one after the `open_pr` handoff), each forcing a progress note nobody was waiting for. | 5 forced notes, one an extra turn after the work ended | tool-cost | Find the sender (Orbital or the harness) and turn the reminder off for unattended steps. | triage |

## 3. Keep

- `follow_on` checked old and new releases from JSR with an empty `DENO_DIR`, proving what `implement` could not; add to the `follow_on` prompt for releases.
- Take the output baseline before the first source edit; add to the skmtc-generator skill's `references/finish.md` §5.
- Dry-run `release.ts` without `--allow-write` or `--allow-run`, so it cannot publish; add to `CLAUDE.md` Commands.

## 4. Deferred

Sources: [reviewer's comment](https://github.com/skmtc/skmtc-generators/pull/163#issuecomment-7261134462) ("review"), [PR #163](https://github.com/skmtc/skmtc-generators/pull/163) and the step summaries.

- TanStack `MutationFn.ts:63` (fetch) and `:67` (supabase): hooks require header parameters and send none. API users with a required header meet it on the first call (review, follow_on).
- skmtc `lang-typescript/src/sanitizePropertyName.ts:9`: `constructor`, `toString`, `valueOf`, `hasOwnProperty` return inherited members. Clones that render `headerParams`, and other callers, meet it (review, implement).
- TanStack `MutationFn.ts:24`: `int`, `native`, `boolean` and similar become `intValue` etc. in `headerParams`, while the hook binds `int`. A clone rendering the field meets it (implement).
- lang-typescript `protectedKeywords.ts`: `class`, `let`, `await`, `super`, `enum` and others never match (keys end in ` *`), and `-default` camel-cases to a reserved word. Callers meet it (implement).
- TanStack `MutationFn`, `QueryFn`, `PaginatedQueryFn`: `queryParamArgs` and `headerParams` are assigned and never read. Cloners and #123 meet it (implement).
- TanStack `MutationEndpoint.ts:46`: an untagged operation renders `queryKey: []`, which would invalidate every query; intent unchecked. Apps with untagged mutations meet it (follow_on).
- TanStack e2e tests pin the unread `headerParams`; dismissed, as the ticket requires them. Whoever removes the field removes them (self-review).
- `retros/2026-11-29-157-core-0-59-3.md:40` no longer quotes the exact consumer error; dismissed for the done-when. A search for that error misses it (self-review).
- TanStack 0.2.39 and shadcn 0.3.37 still fail consumer `deno check` from JSR; cause unknown. Users pinned to old releases meet it (follow_on).
- No test fails if the removed npm entries return; only the grep and the lock diff show them. A later change could re-add them unnoticed (implement).
- Both TanStack generators give no files on both full Cloudflare documents, before and after (`Registered definition mismatch`). Users with such documents meet it (implement, light_check).
- Root `deno.json` `publish` task omits both private `gen-kotlin-*`; `publish.yml` runs `release`, so only a hand publish meets it ([#59](https://github.com/skmtc/skmtc-generators/issues/59), follow_on).
- `/tmp/skmtc162.QxGGUj` (script, fixture, logs, lock copies) is left on the host. A later run on this machine may find it.
