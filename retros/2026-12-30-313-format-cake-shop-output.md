# Retro: #313, format the Cake Shop output with `@skmtc/format`

## 1. Summary

#313 asked to format the Cake Shop output of the TypeScript, Go and Python
generators in `toGoldenDifferences`, and to prove it with a format-again test.
Delivered in PR #319, merged as d908fda7. 539 generated files and 20 READMEs
changed, and no generator source changed. CI on main is green. The run took
32m 08s (27m 24s of agent time): 18.7k input, 17.0M cached and 84.8k output
tokens, about $9.03. `implement` cost the most ($4.06, 13m). That was worth it:
the ticket's Context section gave the exact shape, lock size and README lines,
and each matched on the first try. One review round fixed a README sentence.

## 2. Findings

| What happened | Cost | Kind | The change that prevents it | Issue |
| --- | --- | --- | --- | --- |
| In `address`, I replied that the other examples in `gen-typescript/README.md` "match oxfmt". My grep covered lines 1–85, and the examples sit below line 86. They use single quotes and no semicolons. The reviewer's suggested text had the same error. `check` found it and fixed it in ae837d19. | ~5 min (`check` step), 1 wrong claim on the PR | review-rule | Reviewer rules: before you suggest prose that states a fact about a page ("the examples are shown after X"), check the fact against the whole page and quote the lines you checked in the comment. | triage |
| The ticket listed the block sentences to replace. It left out the **Formatting** bullet of `gen-typescript/README.md` ("shown after Prettier"), which the change made false. I left the bullet as out of scope, and the reviewer raised it. | 1 review round (address + check, ~6 min) | ticket | `orbital-ticket-prep`: for a ticket that changes how output looks, grep the touched READMEs for `format`/`Prettier` and list every sentence that the change makes false. | triage |
| `deno lint` failed with 24 problems, all already on main. One is `ban-unused-ignore` on `test-support/golden.ts:1`. The worktree path has `.orbital/`, so lint-plugin 0.1.4 is silent there and every `skmtc/*` ignore counts as unused. Lint could not serve as a gate in this run. | ~3 min to show that none were mine; no lint gate | check | #293 item 1: pin lint-plugin 0.1.5. | #293 (commented) |
| `coverage (gen-java-http)` on the PR failed on an HTTP 429 from Maven when it downloaded the jars, and passed on rerun. | 1 CI rerun, a few minutes of reviewer time | check | In the Java CI jobs, cache the Maven jars (`actions/cache` on `~/.m2`) or retry the download. | triage |
| In `open_pr`, I started `git push` in the same command as `git fetch`. Main had moved (#316), so I had to rebase and force-push a branch I had just pushed. | ~1 min | tool-cost | In the `open_pr` prompt: compare `HEAD..origin/main` after the fetch, and only then start the push. | none: cheap, rare |

## 3. Keep

- Ticket Context with the measured file counts, the lock delta and the exact README lines: each check was a comparison, not a search. Already in `orbital-ticket-prep`.
- Mutation checks on each new guard, with a no-write test that relies on the test task having no `--allow-write`. Worth naming in `references/finish.md` of the skmtc-generator skill as a pattern for test helpers.

## 4. Deferred

- `gen-hono/README.md:107` says "The generator does not format its output. Run your formatter after `skmtc generate`." This is still true, but it does not name `settings.format`. Readers of the gen-hono README meet it after #309 releases the package. The reviewer dropped it as not substantiated.
- `gen-httpx-pydantic/README.md` and `gen-go-http/README.md` have no sentence that says their Cake Shop block is formatted with `ruff`/`gofmt`. The ticket only replaced existing sentences. Readers of those READMEs meet this.
- `test-support/test/cakeShop.test.ts` converts paths to POSIX inline, the same as the private `toPosix` in `test-support/golden.ts`. A future editor of either file meets the duplication.
- `deno lint` has 24 existing problems in a checkout under a dot folder (see #293). Every agent run in an Orbital worktree meets them.
- `coverage (gen-java-http)` is flaky on Maven HTTP 429 (PR #319 checks). Any PR can meet it.
