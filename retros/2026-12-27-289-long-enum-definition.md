# Retro: #289, a long enum is defined once under "Referenced types" (PR #290)

## 1. Summary

#289 asked gen-md-types to write an enum with more than 12 values as a link, with one definition at the end of the document.
PR #290 merged as eac25647 (gen-md-types 0.3.0, gen-md-docs 0.6.0). CI on main is green, and #289 is closed.
In the document of Stripe `POST /v1/issuing/cards`, the three long lists are now after the last field. The document went from 39,299 to 40,564 characters.
Run `2026-12-27-iesb9w`, before this retro: 17m 40s (14m 10s agent time), 15,516 input, 8,130,767 cached and 74,555 output tokens, est. $2.93 plus unpriced steps.
`implement` took the most time (7m 48s) and most of the tokens. It shows $0.00, because its model has no price.
`review_standard` has the highest recorded cost: $2.38 in 4m 20s, with no findings. It was worth part of that: it tested a guard that the author had changed after the author's own test of it.

## 2. Findings

| What happened | Cost | Kind | The change that prevents it | Issue |
| --- | --- | --- | --- | --- |
| The self-review and `review_standard` both ran a review at level `high` on the same commit, and both found nothing. The retro of #286 has the same finding. | 4m 20s and $2.38, less the one useful guard test | tool-cost | `implement-ticket-dg`, `review_standard`: when the self-review ran at `high` on the same commit, check the "done when" items and what changed after the author's tests, and do not run `/review` again. | triage |
| `implement` wrote its own script again to compare the Stripe output of two versions, with a copy of the base in `/tmp`. | Part of `implement`, not recorded | check | Add the compare script of the issue. Give it a count of characters for one file and for the run, and a check of anchor links. | [#167](https://github.com/skmtc/skmtc-generators/issues/167) |
| The ticket gave 1,250,563 characters as the size of the whole Stripe output. It is the size of a run with one operation. The whole output is 11,717,678. | One more run on each version | ticket | `orbital-ticket-prep` skill: give each measured number with its input document, its operations and its command. | triage |
| `implement` edited `TypeInfo.ts` with a Python script. The prompt of the step forbids it, and the user's instructions, which it gives as its reason, allow a script for a repetitive code change. The run of #286 did the same. | One more read of the diff | steering | `implement-ticket-dg`, `implement` prompt: give the rule the same exception as the user's instructions. | triage |
| `deno lint` found a wrong test for `undefined` in `Placement.ts`, but only in a copy of the tree. The pinned plugin 0.1.4 is silent in the worktree. | One copy, one fix, and four more checks | check | Root and member `deno.json` files: pin `jsr:@skmtc/lint-plugin@0.1.5`, all in one change, and run `deno lint` in a worktree. | triage |
| The skill says that core gives each `enum` as a `Maybe`. The `enums` of an `OasRef` is `unknown[]` or `undefined`, so the first version did not compile. The second version compiled, and lint refused it. | Two more edits | steering | `skmtc-generator` skill, "Rules that the output needs": say that a keyword next to a `$ref` is raw, and is read through `Maybe.fromUndefined`. | triage |
| The ticket lists `deno fmt` as a command before the pull request. `deno fmt --check` fails for 1,235 of 1,643 files on main, so its result says nothing about a change. | Two checks with no use | check | Root `deno.json`: set the `fmt` options to the style of the repository. Until then, remove `deno fmt` from `CLAUDE.md` and from the tickets. | triage |
| The figures show $0.00 for `implement` and "unpriced" for `open_pr`: `claude-opus-5-6` has no price. The retros of #283 and #286 have the same finding. | No cost for 8m 31s of agent time | information | Orbital's price table: add `claude-opus-5-6`, and show "unpriced" and not $0.00. | triage |

## 3. Keep

- The Context section named the constructor to change, the case to copy and the traps. The first design held, with no review round. Keep the form in the `orbital-ticket-prep` skill.
- Probe the parser with a small document before the design. It showed that an `enum` next to a `$ref` stays in OpenAPI 3.1, which the ticket does not name. Add it to `SKILL.md` of `skmtc-generator`, "Steps".
- When an edit follows the test that removes each rule, name that edit in the summary. The reviewer then tested only that guard. Add it to the `implement` prompt of `implement-ticket-dg`.

## 4. Deferred

- `gen-md-types/src/Placement.ts`: two extracted enums with equal values get two definitions, so the Stripe output grew by 1.2%. A reader of a document with the same list in several fields meets it. The ticket leaves it to core: a mark on an extracted schema that names an earlier equal one. Source: [#289](https://github.com/skmtc/skmtc-generators/issues/289), "Not in this ticket".
- `gen-md-types/src/snippets/Schema.ts`, `toExpansion`: an array whose items are a `$ref` with an `enum` of its own next to it shows no values of that `enum`. It was so before this change. A document in OpenAPI 3.1 with such items meets it. It comes from a read of the code, and no test ran for it.
- The Stripe output has 24 links to an anchor that its document does not have, such as `#scheduled_queries`, in 0.2.0 and in 0.3.0. The cause was not examined. A reader who follows such a link meets it.
- Root `deno.json`: `deno fmt --check` fails on main. Each author who runs the command from `CLAUDE.md` meets it. Source: the self-review and `follow_on`.
- Root and member `deno.json` files: lint plugin 0.1.4 is silent in a worktree under a dot folder. Each Orbital run meets it. Source: the self-review and `follow_on`.
