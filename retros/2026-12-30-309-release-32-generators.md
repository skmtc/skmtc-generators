# Retro: #309, release the 32 generators of the compile check tickets

Run `2026-12-30-3yq4ei` of `implement-ticket-dg`, PR #325, merged as 4994b1f3.

## 1. Summary

The ticket asked for one patch bump for each of the 32 public generators that #305, #306, #307, #311, #313 and #316 changed, with every pin moved, and for one Publish run. It was delivered. The Publish run succeeded, the 32 new versions are on JSR, the `registry` branch has a file for each, and no other package got a new version. The run took 18m 55s, with 12m 10s of agent time. It used 17,117 input, 7,318,691 cached and 40,366 output tokens, for about $5.25. `implement` cost the most: $2.58 and 6m 34s. About a third of that went to work a dry-run would have saved (finding 2). `review_standard` cost $1.87 on a diff of version lines only.

## 2. Findings

| What happened | Cost | Kind | The change that prevents it | Issue |
| --- | --- | --- | --- | --- |
| The ticket said that each dependent of a bumped package is among the 32. `gen-csharp-http` and `gen-java-http` pin `gen-csharp-stj` and `gen-java-jackson`, so the done-when items "no old pin" and "no other package has a new version" pulled against each other. I moved their pins and kept their versions at 0.4.0. | ~4 min in `implement`, plus one self-review finding to argue down | ticket | In `orbital-ticket-prep`, for a release ticket, list the dependents from `JSR_URL=https://jsr.io/ deno task release --dry-run` (its `cascade` lines), not by hand. | #67 (commented) |
| I wrote `/tmp/309-bump/plan.ts` to call `planRelease` and see which packages would release. `deno task release --dry-run` already does that, but neither CLAUDE.md nor the ticket names it. | ~2 min, one failed run (`@std/path` not found without `--config`) | navigation | In CLAUDE.md "Publishing": name `JSR_URL=https://jsr.io/ deno task release --dry-run` as the way to see the plan before a merge. | triage |
| `deno lint` in the worktree gave 25 `ban-unused-ignore` errors that main has too, because the path has `.orbital/` and lint-plugin 0.1.4 is silent there. I needed two extra `git worktree` checkouts in /tmp to show that none were mine. | ~3 min | check | #293 item 1: pin lint-plugin 0.1.5. | #293 (commented) |
| `review_standard` ran `/review high` on 35 files of version lines only (+98/−98). It found nothing that the author's planRelease run had not already shown. | $1.87 and 2m 21s | workflow | In `orbital-ticket-prep`, give a ticket whose diff is versions and pins only the review depth `light`, now that the workspace test and the Registry check cover pins. | triage |

## 3. Keep

- The "Context" of the ticket had the twin PR, the `git diff` that finds the packages, and the JSR `meta.json` check. The list matched on the first run. This is already in `orbital-ticket-prep`.
- A proof by removal against the release plan: an old pin back in → the workspace test fails and the plan has 33 releases. Write it in CLAUDE.md "Publishing" as the check for a release PR.

## 4. Deferred

- `gen-csharp-http/deno.json` and `gen-java-http/deno.json`: main pins `gen-csharp-stj@0.4.1` and `gen-java-jackson@0.4.1`, but the 0.4.0 versions on JSR pin 0.4.0. Whoever next changes either package meets this when they bump it. Until then, `skmtc clone` of 0.4.0 gives the old pin, which differs from 0.4.1 only in its README. Source: PR #325 body.
- The self-review finding "bump the two pin-only packages, or revert their pins" was dismissed: either change breaks a done-when item. The reviewer agreed with this from `release.ts:129-170`.
- Not checked: whether #67's claim that moved pins without a bump "cascade-publish the dependents" still holds. In this run `planRelease` did not plan them, and JSR confirms that nothing extra was published (follow_on step).
