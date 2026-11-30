# Retro: #187, go on after a failed publish that jsr.io lists (PR #189)

## 1. Summary

#187 asked the release script to ask the registry after a failed `deno publish`, and to go on if the version is there. The ticket had the full patch.
PR #189 merged as c63510b after one review round (0 blocking, 1 should-fix, 4 follow-ups). The fix gives each recovery lookup a new URL. The Publish run after the merge succeeded and published nothing. `follow_on` ran the merged `isPublished` against jsr.io. It was correct for 3 versions that exist, 1 version that does not and 1 unknown package. Nobody has seen a recovery from a real 500.
Run `2026-11-30-v1zqon`, before this retro: 22m 25s (20m 41s agent time), 27,848 input, 6,590,637 cached and 93,605 output tokens, est. $6.96 (forked review tokens not recorded).
`review_standard` cost the most ($2.48, 6m 59s). It was worth it: its cache simulation showed that the patch could miss a live version. `implement` took longer (7m 21s, $2.36).

## 2. Findings

| What happened | Cost | Kind | The change that prevents it | Issue |
| --- | --- | --- | --- | --- |
| `implement`'s self-review found that all lookups could get the same cached answer. The ticket says that the script asks the registry up to 5 times, but `implement` put the fix under "Proposed, not built", because it could not show a failed purge. `review_standard` simulated the cache and asked for the fix. | 1 review round: `address` 1m 44s, $0.53; part of `review_standard` and of `check` (1m 29s, $0.56) | workflow | `prompts/implement-ticket-dg/implement.md`: for each proposed item, quote the ticket rule that still holds without it. If there is none, build the item. | [orbital-workflows#80](https://github.com/dmitrigrabov/orbital-workflows/issues/80) |
| The ticket said that the patch would have recovered both cited runs, but nobody had compared its 12 seconds of waits with the 60-second cache of `meta.json`. Its comment also gave the status check as the only cause, but the second log has no status-check error. `implement` fixed the comment (61320a0). | Cause of the round above; commit 61320a0 | ticket | orbital-ticket-prep: for a patch that polls a service, record the response's cache headers and compare them with the wait. Compare the stated cause with each cited log. | triage |
| No committed test runs the publish loop. `implement` wrote a driver in `/tmp` with a fake `deno`, and no later step ran the loop cases again. `JSR_URL` also redirects Deno's `jsr:` imports, so the first two tries stopped at `@std/path`. | 3 driver runs for one result in `implement`, 1 more in `address` | check | `.scripts/release.ts`: move publish-and-recover into a function that takes the publish and lookup calls. Test both outcomes in `release.test.ts`, which the Registry workflow runs. | triage |
| The self-review and `review_standard` both had to work out what the new check does when a cascade chooses a version that exists. CI does not commit cascade bumps. | Part of `implement` and `review_standard` | check | A pull request check that fails on a `cascade` entry in the release plan (option 2 of the issue). | [#67](https://github.com/skmtc/skmtc-generators/issues/67) |
| To check the JSR purge, `implement` gave a `web-fetch` agent guessed source paths. Those files returned 404, and the agent did not read the purge code. `implement` then found it with the repository tree, `gh search code` and `gh api`. | 46,879 subagent tokens, 27s | tool-cost | `~/.claude-two/CLAUDE.md`, Tools: to read the source of another GitHub repository, find the path with `gh search code`, then read it with `gh api`. | triage |
| The default mirror of `release.ts` (`jsr.skmtc.co.uk`) returned 530 to all 3 of `address`'s requests, with and without a query string. Thus nobody could check the new query string there. | 3 requests; 1 check not made | information | Start the mirror, or change `DEFAULT_JSR_URL` in `.scripts/release.ts` if it is no longer used. | triage |

## 3. Keep

- To test a publish script, use a fake `deno`, name only that file in `--allow-run` and only the local registry in `--allow-net`. Use a stand-in for `jsr:` imports. Add this to `CLAUDE.md`, Testing.
- `review_standard` tested the real function against a server with the measured cache time, and `check` used that server again on the fix. Add this to `prompts/implement-ticket-dg/review.md` for code that polls a service.
- After the merge, `follow_on` ran the merged function against the real service with GET requests only. Add this to `follow-on.md`.

## 4. Deferred

Sources: the [reviewer's comment](https://github.com/skmtc/skmtc-generators/pull/189#issuecomment-7295104796) ("review", items 1 to 4), [PR #189](https://github.com/skmtc/skmtc-generators/pull/189) and the step summaries. Line numbers are for `.scripts/release.ts` at c63510b. Nobody reproduced these failures in a real release.

- Lines 372-382: recovery can hide a failed manifest check after the version is live. The maintainer meets it when JSR's manifest does not match the upload: the run is green, and a registry item can be built from source that JSR may not have (review 1, from the source of Deno 2.9.8).
- Lines 372-382: recovery can hide a failed provenance signing, or a failure before it. The maintainer meets it in a signing outage or after a 500: the run is green without provenance. `gen-effect-schema@0.2.13` and `gen-supabase-hono@0.2.45` already have `rekorLogId: null` in the JSR API, from the failed runs before this change (review 1, self-review).
- Lines 160-164 and 372: a cascade can choose a version that exists, because CI does not commit the bumps. From its source, Deno 2.9.8 skips that version and exits 0. If Deno fails before or during that check, recovery now goes on. In both cases, the release lists a version that it did not publish. The dependent does not get its new pins, and a registry item can differ from JSR. The maintainer meets it at a second cascade without a committed bump. The next patch of the 18 public packages from before #186 was unused at review ([#67](https://github.com/skmtc/skmtc-generators/issues/67), review 2, self-review).
- Lines 235 and 274: a lookup has no timeout, so a request that stalls can hold the Publish job and the runs that wait for it. The maintainer can meet it in a jsr.io outage (review 3, self-review).
- Line 274: the errors of failed lookups are not logged. If all five fail, the log does not say that the version may be live. The maintainer meets it in a jsr.io outage (review 3, self-review).
- Lines 347-396: no committed test covers the recovery condition, the `RELEASED_FILE` write or the error. The next person who changes the loop meets it: CI stays green, and a fault appears only when a publish fails (review 4, self-review).
- Lines 373-377 and `publish.yml:16-17`: the advice to run the release again can be wrong after a partial cascade. A new checkout does not plan a dependent whose dependency is already published. The maintainer meets it when a cascade fails partway (self-review; the review fork ran `planRelease` with this state).
- `registry` branch: `gen-effect-schema@0.2.13` and `gen-supabase-hono@0.2.45` have no item, so `skmtc clone` reads them from JSR. Users who clone those versions meet it. [#187](https://github.com/skmtc/skmtc-generators/issues/187) excludes the items, and `CLAUDE.md` says never to build them from main.
- Nobody reported the 500s to jsr.io. The maintainer can meet them again at any release. #187 excludes the report and a retry of `deno publish`.
- Line 32: the default mirror returned 530. A person who runs the release script without `JSR_URL` meets it if the mirror is still down (`address`). Nobody looked for the cause.
