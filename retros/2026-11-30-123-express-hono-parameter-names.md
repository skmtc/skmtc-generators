# Retro: #123, parameter names in gen-express and gen-supabase-hono (PR #182)

## 1. Summary

#123 asked both generators for valid code when a parameter name is reserved or not an identifier. The service must get each value under its document name.
PR #182 merged as e513869e with no fix round (0 blocking, 0 should-fix, 2 follow-ups). gen-express 0.2.41 and gen-supabase-hono 0.2.44 are on jsr.io. `follow_on` generated with them and called the handlers with stub modules: each service got the correct values.
Run `2026-11-30-01hc52`, before this retro: 17m 23s (15m 17s agent time), 15,415 input, 6,372,070 cached and 92,832 output tokens, est. $6.91 (forked review tokens not recorded).
`implement` cost the most: 7m 18s and $3.51. It was worth it for the tests that call the handler, the comparison and the real servers. `review_standard` (4m 26s, $2.14) found no fault that had to be fixed. It added the Hono results and the suffix case for text next to a placeholder.

## 2. Findings

| What happened | Cost | Kind | The change that prevents it | Issue |
| --- | --- | --- | --- | --- |
| `implement` wrote a comparison script again and changed none of the 316 files from the four documents. `review_standard` compared the saved output but did not generate it again. The four documents have no name that the change renames, so only the probe, with the ticket's names, showed the change. | Part of `implement` ($3.51); about 6 MB left in `/private/tmp` | tool-cost | `.scripts/compare-output.ts`, which also accepts a small probe document for the names in the ticket. | [#167](https://github.com/skmtc/skmtc-generators/issues/167) |
| The goal asked for each new test to fail without the change. `implement` wrote a separate test that ordinary names stay the same, which passes without the change by design. It saw this only after its 14 breaks, then merged the two tests in each package. | Both packages' tests edited again, and the 14 breaks and the run on the old source repeated | steering | The goal text for these runs (and `orbital-ticket-prep`): put assertions that output stays the same in the test that fails without the change. | triage |
| `implement` sent unquoted `--include=*.ts` and `--include=*.json` to zsh, which stopped three searches with `no matches found`. They were at the end of long compound calls, and the failures were easy to miss. | 3 failed searches, run again with `git grep` | tool-cost | The user's `CLAUDE.md`, Tools: in zsh, quote each glob, or use `git grep -- '*.ts'`. | triage |
| The goal says to load `skmtc-lang-typescript`. The plugin copy (0.1.0) still gives `sanitizePropertyName` for property keys and destructuring, which this ticket forbids, and does not mention `toParameterVariable`. `references/typescript.md` in the `skmtc-generator` skill has the table with `toParameterVariable`. | No rework, because the ticket named both functions; one out-of-date skill loaded | steering | The goal text: name `references/typescript.md` in `skmtc-generator` in place of the plugin skill, or update the skmtc plugin from skmtc's `main`. | triage |
| In the forked self-review, `deno info jsr:@skmtc/lang-typescript` added a line to `deno.lock`, and the fork restored it. The same happened in #175. | 1 restore; no commit affected | steering | `CLAUDE.md`, Commands: use `--no-lock` and an exact version when you only inspect a package with `deno info`. | triage |
| `deno lint` in `test-support` failed in the `.orbital/` worktree on an ignore comment in a file that the change does not touch. The `skmtc/*` rules do not run there. | 2 scratch copies in `implement`; a lint note in the PR | check | `deno/lint-plugin/src/shared/target.ts`: judge dot segments relative to the lint root. | [skmtc#474](https://github.com/skmtc/skmtc/issues/474) |
| The ticket's outside facts covered route syntax and not how each server reads a query. The self-review found that Express 4's default parser changes bracketed names, so `ids[]` is now `undefined` with no error. `review_standard` repeated this on real servers. | Part of both reviews; 1 deferred finding | ticket | `orbital-ticket-prep`: for generated server code, list the supported framework versions, and how each one reads path and query names. | triage |

## 3. Keep

- Import the whole generated file from a data: URL with stub modules, then call the handler. This parses the file and shows what the service gets, with no new dependency or permission. Name `toGeneratedUrl` from `test-support` in `CLAUDE.md`, Testing.
- Run server output on each supported framework version. A stub router stores the route and does not match URLs. Add this to the skmtc-generator skill's `references/finish.md` §3.
- `follow_on` compared all 28 published files with the merge commit, generated with the packages from jsr.io and called the handlers. Add this to `prompts/implement-ticket-dg/follow-on.md` for releases.

## 4. Deferred

Sources: the [reviewer's comment](https://github.com/skmtc/skmtc-generators/pull/182#issuecomment-7291932348) ("review", items 1 and 2), [PR #182](https://github.com/skmtc/skmtc-generators/pull/182) ("Limits") and the step summaries.

- `gen-express/src/ExpressRoute.ts:119`, with the key from `ParamEntry.ts:29`: `ids[]` and `filter[name]` give `undefined` with no error. Users meet it on Express 4's default query parser, or on Express 5 with the extended parser (review 1, self-review).
- `gen-express/src/ExpressRoute.ts:114` and `gen-supabase-hono/src/SupabaseRoute.ts:100`: text next to a placeholder gives a wrong route. Users with `/a/{id}:cancel` get an error from Express 5 when the route is registered, or the parameter `id:cancel` in Hono 4. Users with `/a/{user-id}abc` get the Express parameter `userIdabc`. Hono 4 also reads the pattern `/a/:b.:c` as one parameter; nobody generated that pattern (review 2; self-review for the colon in Express 5).
- `gen-express/src/ExpressRoute.ts:114`: Express 4 does not match path names with `$` or non-ASCII letters. Users with such names get a 404. The reviewer reproduced `$` on Express 4. The self-review tested both with path-to-regexp 0.1.12 (self-review, PR Limits).
- `ExpressRoute.ts:118-119` and `SupabaseRoute.ts:105-106`: one name in both the path and the query declares a variable twice, as before. Users with such an operation get code that does not parse (self-review).
- The same lines: two names can become one variable (`user-id` and `userId`). Users with such an operation get code that does not parse. #123 excludes it (self-review).
- The same lines: a name can be the same as a template variable (`req`, `res`, `c`, `body`, `v`). Users with such a name can get code that does not parse or fails on a request. #123 excludes it (self-review).
- The same lines: when the parameter `constructor` is absent, the variable may get the inherited `Object` member from a plain query object. Users with that name could meet it. From reading only, and the output is the same as before (follow_on).
- `gen-express/src/ParamEntry.ts` and `gen-supabase-hono/src/ParamEntry.ts` differ only in their comments. A person who changes the rule must change both. Dismissed, because #123 asks for one class in each generator (self-review).
- `stripe.json` gives one file for each of the two generators, before and after. Stripe users meet it. Nobody looked for the cause (implement; retros #154 and #176).
- Both generators give no files for the full `cloudflare.json`, before and after. Cloudflare users meet it. For gen-supabase-hono it is `Registered definition mismatch` on `streamWatermarkAtUpload`. Nobody read the gen-express error (implement).
- `test-support/checkGenerated.ts:1`: `deno lint` fails in Orbital worktrees and does not run the `skmtc/*` rules. Each run that lints there meets it ([skmtc#474](https://github.com/skmtc/skmtc/issues/474), implement).
- Nobody type-checked the generated code in a target project, or installed the new packages with the skmtc CLI. Users would be the first to meet an error there. The ticket does not ask for either check (implement, follow_on).
- `/private/tmp/skmtc123.S1sxI5` (about 6 MB) and small temporary directories from `serve.ts` are still on the host. The next run on this machine meets the disk use (implement, follow_on).
