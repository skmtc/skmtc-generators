# Retro: #176 and #177, names for types and unread TanStack fields (PR #179)

## 1. Summary

#176 asked `gen-typescript` to check names with the rule for types. #177 asked both TanStack generators to remove two fields that nothing reads. One pull request had to deliver both.
PR #179 merged as 7584b232 after one review round (1 should-fix, 2 nits), and 13 packages are on jsr.io. `follow_on` saw both fixes in the published packages. Their 235 files match `main` after it reversed the publish step's changes to import specifiers.
Run `2026-11-30-3ykvos`, before this retro: 31m 40s (28m 54s agent time), 27,939 input, 13,783,756 cached and 163,767 output tokens, est. $12.01 (forked review tokens not recorded).
`review` cost the most: 10m 52s and $4.58. It was worth it, because it found lost test coverage that `implement` (9m 49s, $4.32) and its self-review did not find. It found no bug that the change added.

## 2. Findings

| What happened | Cost | Kind | The change that prevents it | Issue |
| --- | --- | --- | --- | --- |
| #177 told `implement` to remove a test that "reads `headerParams`". In each package, it was also the only test of two fallbacks that stay in `MutationFn`. `implement` did not compare coverage, and the pull request said that the tests read only the unused field. `review` found the gap after Coveralls failed. | 1 review round: `address` 2m 51s, $1.01; part of `review` and of `check` (1m 46s, $0.73) | ticket | orbital-ticket-prep: when a ticket removes a test, compare branch coverage with and without it. List each branch that stays and loses its coverage, and ask for a test of it. | triage |
| `implement` wrote a hash script again, for 52 runs and 21,920 files, and did not commit it. No later step ran the comparison again. | Part of `implement` ($4.32) | tool-cost | `.scripts/compare-output.ts` that keeps one SHA-256 for each file, and the paths of its documents in `CLAUDE.md`, Commands. | [#167](https://github.com/skmtc/skmtc-generators/issues/167) |
| `implement` moved 13 versions and their pins with 13 reads and 25 edits. `release.ts` can plan these changes, but it publishes when it writes. | 38 tool calls, part of `implement` | tool-cost | `.scripts/release.ts`: a mode that writes the plan and publishes nothing. | [#67](https://github.com/skmtc/skmtc-generators/issues/67) |
| The prompts for `implement` and `address` ban all scripted edits. The user's `CLAUDE.md` permits a script for a repetitive code change if it fails on a wrong match. Retro #129 also records this. | Most of the 25 edits in the row above | steering | `prompts/implement-ticket-dg/implement.md:22` and `address.md:20`: add this exception from `CLAUDE.md`. | triage |
| In `address`, the first temporary changes made the generator throw, or broke older tests too. The new test stopped before its three output assertions, so `address` made a second set. In `implement`, the old check did not make the `class` test fail, and only `review` removed the check fully. | 12 of the 24 temporary edits in `address`; 1 check left to `review` | steering | `implement.md:38`, and the same rule in `address.md`: for an output assertion, use a change that gives wrong output and no error. Read which assertion failed. For a check, also make it accept everything. | triage |
| `deno lint` skips the `skmtc/*` rules under `.orbital/`. It failed in three members that pass in a normal folder. The 17 passes did not check those rules. `implement` first planned to call the failures old; a lint of `main` in a normal folder showed that they were not. | 4 scratch copies in `implement`, 1 in `address`; more in `review` and `check` | check | `deno/lint-plugin/src/shared/target.ts`: judge dot segments relative to the lint root. | [skmtc#474](https://github.com/skmtc/skmtc/issues/474) |
| On 0d3112a, Coveralls passed both TanStack packages with "Target branch is out-of-sync" and no comparison. `check` had to measure the coverage itself to show that the fix worked. Nobody found the cause; `main` then ended in a retro-only commit, so [#63](https://github.com/skmtc/skmtc-generators/issues/63) is possible. | Part of `check` (1m 46s, $0.73) | check | `tests-coverage.yml`: find which base build Coveralls used for 0d3112a. If it is the cause in #63, use the fix there. | triage |

## 3. Keep

- Before you trust a clean lint, remove one needed ignore comment and see the rule fail. Add this to the skmtc-generator skill's `references/finish.md` §3.
- After Coveralls failed, `review` compared lcov branches and made the code that stays throw on both commits. Add this to `prompts/implement-ticket-dg/review.md` for a removed test.
- `follow_on` compared all 235 published files with `main`, and imported the 13 packages outside the workspace. Add this to `follow-on.md` for releases.

## 4. Deferred

Sources: the [reviewer's comment](https://github.com/skmtc/skmtc-generators/pull/179#issuecomment-7291344248) ("review", items 1 to 6), [PR #179](https://github.com/skmtc/skmtc-generators/pull/179) and the step summaries. Nobody ran a generated hook against a server.

- `gen-tanstack-query-fetch-zod/src/MutationFn.ts:60-65`: it calls `res.json()` before it checks `res.ok`, so the server's error is lost. Users of a fetch mutation meet it when the server returns an error (review 1, self-review).
- Fetch `MutationFn.ts:60` and `QueryFn.ts:49`, supabase `MutationFn.ts:70` and `QueryFn.ts:52`: they reject a successful response with no body. Users meet it on a `204`. The new tests check only the void schema and type (review 2; self-review for the fetch mutation).
- Fetch `MutationFn.ts:55-58`: it sends a JSON body as `text/plain`. Users of a server that checks the content type meet it on each mutation with a body (review 3, self-review; retros #79 and #86).
- `gen-typescript/src/TsArray.ts:32` and `TsObject.ts:72`: a model or `name` called `Array` or `Record` hides the global type. Users meet TS2315 or TS2456 when they compile the output (review 4, self-review).
- The six `toPathTemplate` calls in the two TanStack packages do not URL-encode values. Users with `/`, `?` or `#` in an ID call the wrong URL, which can be a `DELETE`. The best place for the fix is lang-typescript, in skmtc (review 5).
- `QueryEndpoint.ts:18` and `PaginatedQueryEndpoint.ts:18` in both TanStack packages: no test checks a parameter in the query key. A person who changes these classes or lang-typescript meets it, because the tests still pass if the key is wrong. The review says to do it with items 1 to 3 (review 6, the rest of the author's proposal 5).
- `MutationEndpoint.ts:46` in both TanStack packages: a mutation with no tags renders `queryKey: []`, which would invalidate every query. Apps meet it after such a mutation. Seen in the output but not run, and the intent is not known (follow_on; retro #162).
- TanStack `QueryFn.ts`, `PaginatedQueryFn.ts` and `MutationFn.ts`: the hooks accept query and header parameters but do not send them. Users of an operation with these parameters meet it on each call. [#177](https://github.com/skmtc/skmtc-generators/issues/177) excludes it (self-review).
- TanStack `MutationFn.ts`: a parameter named `data` (both packages), `res` (fetch) or `error` (supabase) clashes with a variable in the template. Users with such a parameter get code that does not parse. #177 excludes such clashes (self-review).
- TanStack `MutationFn.ts`: a parameter named `body` is confused with the request body. Users of an operation with both can meet it. The reviewer did not post it, because it is too rare (review).
- `gen-shadcn-form` gives no files for `stripe.json`, and `gen-express` and `gen-supabase-hono` give one each, before and after. Stripe users meet it. Nobody looked for the causes (implement; retro #154).
- `gen-typescript/src/base.ts:10`: no test shows that a name from `refName` uses the rule for types and not for variables. `capitalize` makes the two give the same result, and 253,952 names showed no difference. A person who changes the case of names can meet it (implement, review).
- `deno lint` in Orbital worktrees does not run the `skmtc/*` rules. Each run that lints there meets it ([skmtc#474](https://github.com/skmtc/skmtc/issues/474), implement).
