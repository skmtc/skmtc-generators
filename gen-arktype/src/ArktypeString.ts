import { toRegExpLiteral, toStringLiteral, TsSnippet, withDescription } from '@skmtc/lang-typescript'
import { applyModifiers, applyValueModifiers } from './applyModifiers.ts'
import { ArktypeStringBounds } from './ArktypeStringBounds.ts'
import { toAtomicSyntax } from './toAtomicSyntax.ts'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { OasString } from '@skmtc/core/OasString'
import { type Maybe, nothing, Present } from '@skmtc/core/Nothing'

type ArktypeStringArgs = {
  context: GenerateContextType
  stringSchema: OasString
  modifiers: Modifiers
  destinationPath: string
  generatorKey: GeneratorKey
}

export class ArktypeString extends TsSnippet {
  type = 'string' as const
  /** The enum, or the keyword of the format with the lengths, before the modifiers. */
  content: string
  /**
   * The pattern as a regex literal. Arktype's string syntax has no regex
   * flags, and a pattern needs `u`, so the pattern is a `RegExp` value
   * beside the string syntax: `["string", "&", /^\p{L}+$/u]`.
   */
  pattern: Maybe<string>
  /** A `pattern` JavaScript rejects, left unchecked and named in a comment. */
  skippedPattern: Maybe<string>
  /** The string syntax, or `undefined` when a pattern, checked or skipped, needs the value form. */
  stringSyntax: string | undefined
  atomicStringSyntax: string | undefined
  modifiers: Modifiers
  /** Carried for the core `TypeSystemString` contract. */
  format: Maybe<string>
  enums: Maybe<string[] | (string | null)[]>

  constructor({ context, stringSchema, generatorKey, modifiers }: ArktypeStringArgs) {
    super({ context, generatorKey, stackTrail: stringSchema.stackTrail.clone() })

    this.modifiers = modifiers
    this.format = stringSchema.format
    this.enums = stringSchema.enums

    // An enum lists every value it accepts, so the format, length and
    // pattern checks add nothing.
    const bounds = new ArktypeStringBounds({
      context,
      format: stringSchema.format,
      minLength: stringSchema.minLength,
      maxLength: stringSchema.maxLength
    })

    this.content = this.enums.map(toContent).valueOr(`${bounds}`)

    // An enum drops the pattern, so it has nothing to warn about. An empty
    // pattern checks nothing.
    const pattern = this.enums.isNothing()
      ? stringSchema.pattern.map(pattern => (pattern === '' ? nothing : pattern))
      : nothing

    this.pattern = pattern.map(toPatternLiteral)
    this.skippedPattern = this.pattern.isNothing() ? pattern : nothing

    // A warning sets this model's result to 'warning', so the CLI and the
    // manifest show it, not only the comment in the output.
    this.skippedPattern.map(skipped => context.logger.warn(toSkippedPatternNote(skipped)))

    // A parent that reads the string syntax never calls `toString()`, so a
    // skipped pattern takes the value form too, and keeps its comment.
    this.stringSyntax = pattern.isNothing() ? applyModifiers(this.content, modifiers) : undefined
    this.atomicStringSyntax = this.stringSyntax === undefined ? undefined : toAtomicSyntax(this.stringSyntax)
  }

  override toString(): string {
    const value = this.pattern
      .map(pattern => `[${JSON.stringify(this.content)}, "&", ${pattern}]`)
      .valueOr(JSON.stringify(this.content))

    const content = this.stringSyntax === undefined
      ? applyValueModifiers(value, this.modifiers)
      : JSON.stringify(this.stringSyntax)

    // The trap: a pattern written for another engine (`(?i)`) makes the
    // whole file fail to parse, and throwing fails the whole run. So the
    // check is left out, and the comment says which pattern and why.
    return withDescription(content, {
      description: this.skippedPattern.map(toSkippedPatternNote)
    })
  }
}

const toContent = (enums: string[] | (string | null)[]): string => {
  // An empty `enum: []` accepts nothing. Joined, it gave `type("")`,
  // which arktype cannot parse.
  return enums.length === 0 ? 'never' : enums.map(toEnumMember).join(' | ')
}

/**
 * Renders one enum member as arktype string syntax. A `null` member is the
 * `null` keyword, not the four-character string `'null'`, and a value carrying
 * a quote or a backslash has to escape it — either would otherwise end the
 * literal early and produce a definition arktype cannot parse.
 */
const toEnumMember = (value: string | null): string =>
  value === null ? 'null' : `'${value.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`

// Copied from gen-effect-schema's EffectString.ts, as gen-zod's ZodString
// does (#130, #132): no package the validators all import holds it yet.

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

    // `new RegExp` with string arguments throws only a SyntaxError, so no
    // test reaches this line. It stays, as in EffectString, for any other error.
    // deno-coverage-ignore-start
    throw error
  }
  // deno-coverage-ignore-stop
}
