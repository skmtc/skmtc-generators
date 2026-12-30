import { toRegExpLiteral, toStringLiteral, TsSnippet, withDescription } from '@skmtc/lang-typescript'
import { List } from '@skmtc/core/List'
import { type Maybe, nothing, Present } from '@skmtc/core/Nothing'
import { applyModifiers, type ZodModifiers } from "./applyModifiers.ts";
import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { OasString } from '@skmtc/core/OasString'
import { ZodConstraint } from "./ZodConstraints.ts";
import { formatSchemas } from "./formats.ts";
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type ZodStringArgs = {
  context: GenerateContextType;
  stringSchema: OasString;
  modifiers: ZodModifiers;
  destinationPath: WorkspacePath;
  generatorKey: GeneratorKey;
};

export class ZodString extends TsSnippet {
  type = "string" as const;
  format: Maybe<string>;
  enums: Maybe<string[] | (string | null)[]>;
  /** `z.string()`, or the Zod 4 schema that checks the format (`formats.ts`). */
  base: string;
  constraints: List<ZodConstraint>;
  /** A `pattern` JavaScript rejects, left unchecked and named in a comment. */
  skippedPattern: Maybe<string>;
  modifiers: ZodModifiers;
  constructor(
    { context, stringSchema, generatorKey, destinationPath, modifiers }:
      ZodStringArgs,
  ) {
    super({ context, generatorKey, stackTrail: stringSchema.stackTrail.clone() });

    this.enums = stringSchema.enums;
    this.format = stringSchema.format;
    // A format Zod 4 has no check for stays a plain string.
    this.base = this.format
      .map((format) => formatSchemas.get(format) ?? nothing)
      .valueOr("z.string()");

    // `.min(0)` checks nothing.
    const min = stringSchema.minLength.map((value) =>
      value > 0 ? new ZodConstraint({ context, name: "min", value }) : nothing
    );
    const max = stringSchema.maxLength.map((value) =>
      new ZodConstraint({ context, name: "max", value })
    );

    // An enum drops the pattern (see `toString()`), so it has nothing to warn
    // about. An empty pattern checks nothing.
    const pattern = this.enums.isNothing()
      ? stringSchema.pattern.map((pattern) => (pattern === "" ? nothing : pattern))
      : nothing;
    const literal = pattern.map(toPatternLiteral);

    this.skippedPattern = literal.isNothing() ? pattern : nothing;

    // A warning sets this model's result to 'warning', so the CLI and the
    // manifest show it, not only the comment in the output.
    this.skippedPattern.map((skipped) => context.logger.warn(toSkippedPatternNote(skipped)));

    const regex = literal.map((value) => new ZodConstraint({ context, name: "regex", value }));

    this.constraints = new List([min, max, regex], "");

    this.modifiers = modifiers;

    this.register({ imports: { zod: ["z"] }, destinationPath });
  }

  override toString(): string {
    // An enum lists every value it accepts, so the format, length and
    // pattern checks add nothing, and `z.enum` / `z.literal` have no
    // `.max()` to call. ZodNumber and ZodInteger drop theirs the same way.
    const literals = this.enums.map((members: Array<string | null>) => {
      // Core lists `null` only on a nullable schema, and the nullable
      // modifier adds `.nullable()`, so the enum lists the strings. An
      // empty `enum: []` accepts nothing.
      const values = members.filter((value): value is string => value !== null);

      if (values.length === 0) {
        return members.includes(null) ? "z.null()" : "z.never()";
      }

      return values.length === 1
        ? `z.literal(${toStringLiteral(values[0])})`
        : `z.enum([${values.map(toStringLiteral).join(", ")}])`;
    });

    const content = applyModifiers(
      literals.valueOr(`${this.base}${this.constraints}`),
      this.modifiers,
    );

    // The trap: a pattern written for another engine (`(?i)`) makes the
    // whole file fail to parse, and throwing fails the whole run. So the
    // check is left out, and the comment says which pattern and why.
    return withDescription(content, {
      description: this.skippedPattern.map(toSkippedPatternNote),
    });
  }
}

// Copied from gen-effect-schema's EffectString.ts (#130): no package both
// generators import holds it yet.

/** Says which pattern was left out and why, in the output and the warning. */
const toSkippedPatternNote = (pattern: string): string =>
  `pattern ${toStringLiteral(pattern)} is not a JavaScript regex, so it is not checked`;

/**
 * The pattern as a regex literal, or `nothing` when JavaScript rejects it.
 *
 * The trap: without the `u` flag, `^\p{L}+$` is valid and matches the text
 * `p{L}`, not a letter. JSON Schema patterns mean Unicode, so `u` comes
 * first. A pattern valid only without it (`\-` outside a class) falls back to
 * no flag.
 */
const toPatternLiteral = (pattern: string): Maybe<string> =>
  tryRegExpLiteral(pattern, "u").or(tryRegExpLiteral(pattern, ""));

/**
 * `toRegExpLiteral` lets the engine escape the literal, and throws a
 * `SyntaxError` on a pattern or flags it rejects.
 */
const tryRegExpLiteral = (pattern: string, flags: string): Maybe<string> => {
  try {
    return new Present(toRegExpLiteral(pattern, flags));
  } catch (error) {
    if (error instanceof SyntaxError) {
      return nothing;
    }

    // `new RegExp` with string arguments throws only a SyntaxError, so no
    // test reaches this line. It stays, as in EffectString, for any other error.
    // deno-coverage-ignore-start
    throw error;
  }
  // deno-coverage-ignore-stop
};
