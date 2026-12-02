import {
  toRegExpLiteral,
  toStringLiteral,
  TsSnippet,
  withDescription,
} from '@skmtc/lang-typescript'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { OasString } from '@skmtc/core/OasString'
import {
  applyModifiers,
  type EffectModifiers,
  libImports,
} from './modifiers.ts'
import { EffectCheck, EffectChecks } from './EffectChecks.ts'
import { formatChecks } from './formats.ts'
import { LIB, LIB_MODULE } from './lib.ts'
import { toLiterals, withNullMember } from './literals.ts'

type EffectStringArgs = {
  context: GenerateContextType
  stringSchema: OasString
  modifiers: EffectModifiers
  destinationPath: string
  generatorKey: GeneratorKey
}

export class EffectString extends TsSnippet {
  type = 'string' as const
  // format + enums are part of the TypeSystemString contract peers rely on.
  format: string | undefined
  enums: string[] | (string | null)[] | undefined
  checks: EffectChecks
  /** A `pattern` JavaScript rejects, left unchecked and named in a comment. */
  skippedPattern: string | undefined
  modifiers: EffectModifiers

  constructor(
    { context, stringSchema, generatorKey, destinationPath, modifiers }:
      EffectStringArgs,
  ) {
    super({
      context,
      generatorKey,
      stackTrail: stringSchema.stackTrail.clone(),
    })

    this.format = stringSchema.format
    this.enums = stringSchema.enums
    this.modifiers = modifiers
    this.checks = new EffectChecks()

    // A format Effect 4 has no check for stays a plain string.
    const formatCheck = this.format === undefined ? undefined : formatChecks.get(this.format)

    if (formatCheck !== undefined) {
      this.checks.values.push(new EffectCheck({ context, name: formatCheck }))
    }

    if (stringSchema.minLength !== undefined) {
      this.checks.values.push(
        new EffectCheck({
          context,
          name: 'isMinLength',
          value: stringSchema.minLength,
        }),
      )
    }

    if (stringSchema.maxLength !== undefined) {
      this.checks.values.push(
        new EffectCheck({
          context,
          name: 'isMaxLength',
          value: stringSchema.maxLength,
        }),
      )
    }

    // An enum drops the pattern (see `toString()`), so it has nothing to warn about.
    if (stringSchema.pattern && stringSchema.enums === undefined) {
      const literal = toPatternLiteral(stringSchema.pattern)

      if (literal === undefined) {
        this.skippedPattern = stringSchema.pattern

        // A warning sets this model's result to 'warning', so the CLI and
        // the manifest show it, not only the comment in the output.
        context.logger.warn(toSkippedPatternNote(stringSchema.pattern))
      } else {
        this.checks.values.push(
          new EffectCheck({ context, name: 'isPattern', value: literal }),
        )
      }
    }

    this.register({
      imports: { [LIB_MODULE]: libImports(modifiers) },
      destinationPath,
    })
  }

  override toString(): string {
    // A format is a check that keeps the value a string, as gen-typescript
    // types it (`formats.ts`): the wire value of a `date-time` or `uri` is
    // a string, and a decoded value the type file does not know about
    // would not match it. An enum lists every value it accepts, so it drops
    // the format, length and pattern checks. An empty `enum: []` goes to
    // `toLiterals` too: it accepts nothing.
    if (this.enums !== undefined) {
      return applyModifiers(
        toLiterals(this.enums),
        withNullMember(this.modifiers, this.enums),
      )
    }

    const content = applyModifiers(`${LIB}.String${this.checks}`, this.modifiers)

    // The trap: a pattern written for another engine (`(?i)`) makes the
    // whole file fail to parse, and throwing fails the whole run. So the
    // check is left out, and the comment says which pattern and why.
    return this.skippedPattern === undefined ? content : withDescription(content, {
      description: toSkippedPatternNote(this.skippedPattern),
    })
  }
}

/** Says which pattern was left out and why, in the output and the warning. */
const toSkippedPatternNote = (pattern: string): string =>
  `pattern ${toStringLiteral(pattern)} is not a JavaScript regex, so it is not checked`

/**
 * The pattern as a regex literal, or `undefined` when JavaScript rejects it.
 *
 * The trap: without the `u` flag, `^\p{L}+$` is valid and matches the text
 * `p{L}`, not a letter. JSON Schema patterns mean Unicode, so `u` comes
 * first. A pattern valid only without it (`\-` outside a class) falls back to
 * no flag.
 */
const toPatternLiteral = (pattern: string): string | undefined =>
  tryRegExpLiteral(pattern, 'u') ?? tryRegExpLiteral(pattern, '')

/**
 * `toRegExpLiteral` lets the engine escape the literal, and throws a
 * `SyntaxError` on a pattern or flags it rejects.
 */
const tryRegExpLiteral = (pattern: string, flags: string): string | undefined => {
  try {
    return toRegExpLiteral(pattern, flags)
  } catch (error) {
    if (error instanceof SyntaxError) {
      return undefined
    }

    throw error
  }
}
