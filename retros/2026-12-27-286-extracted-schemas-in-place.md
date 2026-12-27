# Retro: #286, an extracted schema is written where it was written (PR #287)

## 1. Summary

#286 asked gen-md-types to write a schema that the parser extracted in its own row, with no heading and no link.
PR #287 merged as c18266e3 (gen-md-types 0.2.0, gen-md-docs 0.5.0). CI on main is green, and #286 is closed.
The Stripe run went from 1,656,725 to 1,250,563 characters. The Cloudflare document went from 117,061 to 82,258.
Run `2026-12-27-gljm83`, before this retro: 39m 48s (26m 36s agent time), 16,961 input, 15,602,168 cached and 135,385 output tokens, est. $4.97 plus unpriced steps.
`implement` took the most time (12m 42s) and shows $0.00. It was worth it: its self-review found the one defect of the change.
`review_standard` has the highest recorded cost: $4.30 in 11m 57s. It changed no code. It confirmed the change and two known gaps.

## 2. Findings

| What happened | Cost | Kind | The change that prevents it | Issue |
| --- | --- | --- | --- | --- |
| The `open_pr` prompt says to push, and the goal of the run says never to push. `open_pr` returned `blocked` with nothing wrong in the branch. This retro meets the same conflict. | 9m 38s of waiting, and a second `open_pr` visit | workflow | `implement-ticket-dg`: add an input that says who pushes, and a push gate for each push. | [orbital-workflows#136](https://github.com/dmitrigrabov/orbital-workflows/issues/136) |
| The self-review and the reviewer both ran a review at level `high` on the same diff. The reviewer found no fault that the self-review had not listed. | 11m 57s and $4.30 | tool-cost | `implement-ticket-dg`, `review_standard`: when the self-review ran at `high` and its fixes are small, review those fixes and the proposals, and not the whole diff again. | triage |
| The ticket measured a prototype and gave its size as the result to expect. The prototype lost the allowed values of an array of enums, and nobody had seen it. `implement` found it from a gap of 61,104 characters. | About 1m, and one decision past the ticket's text | ticket | orbital-ticket-prep skill: when a prototype removes output, list the content that the old output had and the new one has not. | triage |
| A description with two paragraphs ended its bullet, so nested fields lost their parent. No test or check saw it, and 68 rows of the Stripe run had it. The `high` self-review found it. | One more commit, inside `implement` | check | `gen-md-docs/test/helpers/invariants.ts`: add a check that each nested bullet has a parent bullet, and give the kitchen-sink document a description with two paragraphs. | triage |
| `deno doc jsr:@skmtc/core@0.81.0 OasRef`, as the ticket and the skill give it, fails with "Module not found". `deno doc jsr:@skmtc/core@0.81.0/OasRef` works. | Two failed calls | steering | `skmtc-generator` skill, "Signatures", in the skmtc repo: write the symbol as a path of the package. | triage |
| `implement` made its first source edits with a script. The user's instructions allow a script for a repetitive code change, and the step's prompt forbids each script and gives those instructions as its reason. | One process note, no rework | steering | `implement-ticket-dg`, `implement` prompt: remove the rule, or give it the same exception. | triage |
| `deno lint` ran on a copy of the tree, because the pinned lint plugin 0.1.4 is silent in the worktree. skmtc/skmtc#474 is now closed, and 0.1.5 is on JSR. | 3 copies in `implement` | check | Root and member `deno.json` files: pin `jsr:@skmtc/lint-plugin@0.1.5`, all in one change, and run `deno lint` in a worktree. | triage |
| The figures show $0.00 for `implement` and "unpriced" for `open_pr`: `claude-opus-5-6` has no price. The retro of #283 has the same finding. | No cost for 13m 30s of agent time | information | Orbital's price table: add `claude-opus-5-6`, and show "unpriced" and not $0.00. | triage |

## 3. Keep

- Run the ticket's real documents on main and on the branch, and explain each difference from the expected number. This found the lost enum values. Add it to [#167](https://github.com/skmtc/skmtc-generators/issues/167).
- The Context section named the files, the core method and the lint trap, and `implement` finished in 12m 42s. Keep it as the standard form in the orbital-ticket-prep skill.
- Break each rule in a copy of the tree, three copies at a time, with the worktree unchanged. Add it to `references/finish.md` of the `skmtc-generator` skill, section 4.

## 4. Deferred

- `gen-md-types/src/snippets/Schema.ts`, `toExpansion`: the inline object or union items of an array do not show their own description, title, flags or constraints. A reader does not learn that an item can be null. Each document that describes such items has it. Source: [the review, item 1](https://github.com/skmtc/skmtc-generators/pull/287#issuecomment-8118009071) and the self-review.
- `gen-md-types/src/snippets/TypeDefinition.ts`, `TypeContent`: only a definition writes `externalDocs`, so the link of an inline object or union is lost. It is rare. Source: [the review, item 2](https://github.com/skmtc/skmtc-generators/pull/287#issuecomment-8118009071) and the self-review.
- `gen-md-types/src/snippets/Schema.ts`, `Schema`: when a parameter or a header has a description, the description of its inline schema is not shown. The definition had it before. The reviewer dropped this one, because the override is an existing rule. Source: the self-review, in [PR #287](https://github.com/skmtc/skmtc-generators/pull/287), "No longer shown".
- The third run of #286 (400 consecutive Cloudflare operations) was not measured on the merged code. The prototype wrote 2,771,068 characters. It matters to a person who uses the ticket's table as a record.
- `gen-md-docs/src/snippets/Parameters.ts`: the constructors of `Parameter` and `ParameterNote` keep a `deno-lint-ignore skmtc/complexity` from before this change. The next author who changes them meets it.
