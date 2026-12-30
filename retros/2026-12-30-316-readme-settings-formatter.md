# Retro: #316, 12 READMEs name settings.formatter, which the CLI no longer runs

Run `2026-12-30-yt6ko8` of `implement-ticket-dg`. PR #318, merged as `75d9d90b`.

## 1. Summary

The ticket asked for one change in 12 generator READMEs: replace the `settings.formatter`
step with the sentence "Skmtc has no formatter for <language>. … run your formatter on it
after `skmtc generate`". The change is delivered in one commit with no review round. CI on
main is green, and the follow-on step checked each done-when item on main. The run took
14m 25s (9m 44s agent time) and $3.31: 19,202 input, 4,196,619 cached and 26,070 output
tokens. `implement` cost the most ($1.93, 4m 07s). About half of that was test runs that
cannot fail for a prose-only change. Its Context table (file, line, command) made the edit
itself a single pass.

## 2. Findings

| What happened | Cost | Kind | The change that prevents it | Issue |
| --- | --- | --- | --- | --- |
| In `implement`, I ran `deno task test` in each of the 12 packages and then the root `deno task test`, which runs those same 12 again. No test reads the changed sentences. | About 2 of the 4 minutes of `implement` | tool-cost | In orbital-ticket-prep, for a docs-only ticket write "Commands: the grep, and one root `deno task test`", and not "in each changed package" as well. | triage |
| The `check` step took 3m 36s ($0.57) on a PR that had no threads, no comments and no new commits since `light_check`. | 3m 36s, $0.57 | workflow | In `implement-ticket-dg`, skip `check` when `refresh_threads` reports 0 threads and the head is still `reviewed_sha`. | triage |
| Root `deno lint` exits 1 with 24 `ban-unused-ignore` problems in files the change does not touch. CI lints each member and is green. Under `.orbital/`, the `skmtc/*` rules do not run, so a local lint cannot gate a run. | Under 1 minute; also noise in 3 summaries | check | #293: pin lint-plugin 0.1.5 so that the rules run under a dot folder. | [#293](https://github.com/skmtc/skmtc-generators/issues/293) (commented) |
| `watch_ci` waited 4m 14s for Publish and Coverage on main after a README-only merge. | 4m 14s | workflow | None: Publish must succeed before the ticket closes. | none: wait is needed |

## 3. Keep

- A ticket Context table that gives each file, line and current value. With it, a 12-file
  edit took one pass and had no findings. That practice is the orbital-ticket-prep skill.
- A done-when item stated as a grep ("lists only the two Go READMEs") is a check that the
  author, the reviewer and the follow-on step can each run in a few seconds.

## 4. Deferred

- Root `deno lint` in a worktree under `.orbital/` reports 24 `ban-unused-ignore` problems:
  `gen-arktype/src/ArktypeObject.ts`, `gen-effect-schema/src/coercion.ts`,
  `gen-hono/src/HonoApp.ts`, `gen-md-types/src/lang/MdFile.ts`,
  `gen-shadcn-form/src/schemaToField.ts`, `test-support/check*.ts` and `test-support/golden.ts`.
  Each agent that runs lint in an Orbital worktree meets them. Tracked in #293.
- The formatter commands that the 12 READMEs name (`dotnet format`, `google-java-format`,
  `php-cs-fixer fix`, `rubocop -A`, `rustfmt --edition 2021`, `scalafmt`,
  `swift-format format --in-place`) are not tested. A user meets a wrong command when they
  follow the README. The follow-on step saw this.
- `gen-go-json/README.md:172` and `gen-go-http/README.md:168` still name `settings.formatter`.
  #313 changes them.
