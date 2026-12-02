# Coding standards for a generator review

Walk this list for each generator pull request. Each item ends in a check
you can do. When a check fails, report a fault (see "Report").

Tools check the mechanical rules: complexity, functions outside a class,
concatenation, templates outside `toString()` and imports from the root of
`@skmtc/core`. Run `deno lint` and `deno task quality --check`, and do not
check these rules by hand.

A change can pass the tools with a worse record or a new ignore. Read the
diff of `.scripts/quality/<generator>.json`, and search the diff for
`deno-lint-ignore`. A number that goes up, a new name or a new ignore is a
fault.

## Levels

Each piece of logic has one level:

| Level | What it holds |
| --- | --- |
| core | the parser, the schema model, register and insert |
| the language package (`@skmtc/lang-<language>`) | target syntax that each generator of the language writes |
| parse settings | repairs of a broken or rare document |
| the generator | the producer classes of one library |
| enrichments | the choices a user makes for one schema or operation |

- [ ] No generator function inspects, repairs, merges or compares schemas.
  Check: each function in `src/` reads the schema it gets and does not
  rewrite it.
- [ ] Two generators of one language do not repeat target syntax. Check:
  search the sibling generators for the same template. A copy goes to the
  language package.
- [ ] An operation generator inserts each schema from the model generator.
  Check: an operation file renders no schema inline.
- [ ] Names and export paths come from `base.ts`. Check: search `src/` for
  code outside `base.ts` that builds a name or a path.
- [ ] A run stops only for a fundamental fault. Check: each `throw` names a
  fault that no output can survive. Other faults give a fallback or a
  README "Limits" bullet.

## Shape

- [ ] One class for each part of the output that a reader can name (a
  field, a method, a model). Check: name each class as a part of the output.
- [ ] Each field of a class is a part or a fact. Check: no field holds
  `lines`, `parts`, `chain` or another bag of mixed text.
- [ ] A fix removes the problem. It does not move it. Check that the fix is
  not one of these:
  - a helper function that is now a static method;
  - a template that is now in a getter;
  - a list of mixed parts that has a new name;
  - a constructor that now holds two concerns;
  - a `deno-lint-ignore` in place of a fix.

## Output

- [ ] Read the generated code as a senior developer of the target language.
  Compare it with the reference SDK that the `skmtc-lang-<language>` skill
  names. When the skill names no SDK, choose a well-known SDK of the
  language with the same libraries. Name it in the review. Check:
  each difference is a fault or has a reason.
- [ ] The worst fault is wrong output that compiles. Check behavior at run
  time, not only the compile:
  - a round trip of JSON through a model;
  - one client call against a fake server.
- [ ] Check the output for each of these cases, which failed in practice:
  - a required property that is nullable;
  - an optional property that is nullable;
  - a discriminated union with a partial mapping, or with no mapping;
  - a discriminator value that the union does not know;
  - `additionalProperties` beside `properties`;
  - a media type with a parameter (`application/json; charset=utf-8`);
  - a property name that is a number or a keyword of the language;
  - two things that get one name.

## Truth

- [ ] A test asserts behavior. Check: no test compares the output with a
  string that the test built itself.
- [ ] The README tells the truth. Check: compare each row of the "What it
  writes" table and each "Limits" bullet with real output.
- [ ] A declined review comment has evidence. Check: the reply says which
  command the author ran and what happened.

## Defaults

- [ ] A stock generator is an example with sensible defaults. Check: code for
  a rare or broken document is not in the change. That case goes to the
  README "Limits".

## Report

- [ ] Each fault has a scenario: the input, what happens, and what should
  happen.
- [ ] Each fault has a concrete fix.
- [ ] Each fault has the mark **Important** or **Nit**.
- [ ] After the fixes, a second review checks each reply against the code.
  Check: the code has a fix for each fault, or the reply has evidence.
