import {
  toRegExpLiteral,
  toStringLiteral,
  TsSnippet,
  withDescription,
} from '@skmtc/lang-typescript'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { OasString } from '@skmtc/core/OasString'
import { type Maybe, nothing, Present } from '@skmtc/core/Nothing'
import {
  applyModifiers,
  type EffectModifiers,
  libImports,
} from './modifiers.ts'
import { EffectCheck, EffectFormatCheck } from './EffectCheck.ts'
import { Group } from '@skmtc/core/Group'
import { List } from '@skmtc/core/List'
import { formatChecks } from './formats.ts'
import { LIB, LIB_MODULE } from './lib.ts'
import { toLiterals, withNullMember } from './literals.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type EffectStringArgs = {
  context: GenerateContextType
  stringSchema: OasString
  modifiers: EffectModifiers
  destinationPath: WorkspacePath
  generatorKey: GeneratorKey
}

export class EffectString extends TsSnippet {
  type = 'string' as const
  // format + enums are part of the TypeSystemString contract peers rely on.
  format: Maybe<string>
  enums: Maybe<string[] | (string | null)[]>
  /** The filters as one `.check(a, b)` call: `nothing` when there are none. */
  checks: Maybe<Group<EffectCheck | EffectFormatCheck>>
  /** A `pattern` JavaScript rejects, left unchecked and named in a comment. */
  skippedPattern: Maybe<string>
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

    // A format Effect 4 has no check for stays a plain string.
    const format = this.format
      .map((format) => formatChecks.get(format) ?? nothing)
      .map((name) => new EffectFormatCheck({ context, name }))
    const minLength = stringSchema.minLength.map((value) =>
      new EffectCheck({ context, name: 'isMinLength', value })
    )
    const maxLength = stringSchema.maxLength.map((value) =>
      new EffectCheck({ context, name: 'isMaxLength', value })
    )

    // An enum drops the pattern (see `toString()`), so it has nothing to warn
    // about. An empty pattern checks nothing.
    const pattern = this.enums.isNothing()
      ? stringSchema.pattern.map((pattern) => (pattern === '' ? nothing : pattern))
      : nothing
    const literal = pattern.map(toPatternLiteral)

    this.skippedPattern = literal.isNothing() ? pattern : nothing

    // A warning sets this model's result to 'warning', so the CLI and the
    // manifest show it, not only the comment in the output.
    this.skippedPattern.map((skipped) => context.logger.warn(toSkippedPatternNote(skipped)))

    const regex = literal.map((value) =>
      new EffectCheck({ context, name: 'isPattern', value })
    )

    const checks = new List<EffectCheck | EffectFormatCheck>([format, minLength, maxLength, regex])

    this.checks = Group.from(checks, '.check(', ')')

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
    const content = this.enums
      .map((enums) =>
        applyModifiers(toLiterals(enums), withNullMember(this.modifiers, this.enums))
      )
      .valueOr(applyModifiers(`${LIB}.String${this.checks}`, this.modifiers))

    // The trap: a pattern written for another engine (`(?i)`) makes the
    // whole file fail to parse, and throwing fails the whole run. So the
    // check is left out, and the comment says which pattern and why.
    return withDescription(content, {
      description: this.skippedPattern.map(toSkippedPatternNote),
    })
  }
}

/** Says which pattern was left out and why, in the output and the warning. */
const toSkippedPatternNote = (pattern: string): string =>
  `pattern ${toStringLiteral(pattern)} is not a JavaScript regex, so it is not checked`

/**
 * The pattern as a regex literal, or `nothing` when JavaScript rejects it.
 *
 * The trap: without the `u` flag, `^\p{L}+$` is valid and matches the text
 * `p{L}`, not a letter. JSON Schema patterns mean Unicode, so `u` comes
 * first. A pattern valid only without it (`\-` outside a class) falls back to
 * no flag.
 */
const toPatternLiteral = (pattern: string): Maybe<string> =>
  tryRegExpLiteral(pattern, 'u').or(tryRegExpLiteral(pattern, ''))

/**
 * `toRegExpLiteral` lets the engine escape the literal, and throws a
 * `SyntaxError` on a pattern or flags it rejects.
 */
const tryRegExpLiteral = (pattern: string, flags: string): Maybe<string> => {
  try {
    return new Present(toRegExpLiteral(pattern, flags))
  } catch (error) {
    if (error instanceof SyntaxError) {
      return nothing
    }

    throw error
  }
}
