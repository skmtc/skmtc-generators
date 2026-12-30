import { toRegExpLiteral, toStringLiteral, TsSnippet, withDescription } from '@skmtc/lang-typescript'
import { applyModifiers } from './applyModifiers.ts'
import { formatActions } from './formats.ts'
import { ValibotAction, ValibotFormatAction, ValibotPipe } from './ValibotPipe.ts'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { OasString } from '@skmtc/core/OasString'
import { List } from '@skmtc/core/List'
import { type Maybe, nothing, Present } from '@skmtc/core/Nothing'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type ValibotStringArgs = {
  context: GenerateContextType
  stringSchema: OasString
  modifiers: Modifiers
  destinationPath: WorkspacePath
  generatorKey: GeneratorKey
}

export class ValibotString extends TsSnippet {
  type = 'string' as const
  format: Maybe<string>
  enums: Maybe<string[] | (string | null)[]>
  /** `v.string()`, piped through the checks of its format, lengths and pattern. */
  pipe: ValibotPipe
  /** A `pattern` JavaScript rejects, left unchecked and named in a comment. */
  skippedPattern: Maybe<string>
  modifiers: Modifiers
  constructor({
    context,
    stringSchema,
    generatorKey,
    destinationPath,
    modifiers
  }: ValibotStringArgs) {
    super({ context, generatorKey, stackTrail: stringSchema.stackTrail.clone() })

    this.enums = stringSchema.enums
    this.format = stringSchema.format
    this.modifiers = modifiers

    // A format valibot has no action for stays a plain string.
    const format = this.format
      .map(format => formatActions.get(format) ?? nothing)
      .map(name => new ValibotFormatAction({ context, name }))
    const minLength = stringSchema.minLength.map(
      value => new ValibotAction({ context, name: 'minLength', value })
    )
    const maxLength = stringSchema.maxLength.map(
      value => new ValibotAction({ context, name: 'maxLength', value })
    )

    // An enum drops the pattern (see `toString()`), so it has nothing to warn
    // about. An empty pattern checks nothing.
    const pattern = this.enums.isNothing()
      ? stringSchema.pattern.map(pattern => (pattern === '' ? nothing : pattern))
      : nothing
    const literal = pattern.map(toPatternLiteral)

    this.skippedPattern = literal.isNothing() ? pattern : nothing

    // A warning sets this model's result to 'warning', so the CLI and the
    // manifest show it, not only the comment in the output.
    this.skippedPattern.map(skipped => context.logger.warn(toSkippedPatternNote(skipped)))

    const regex = literal.map(value => new ValibotAction({ context, name: 'regex', value }))

    this.pipe = new ValibotPipe({
      schema: 'v.string()',
      actions: new List<ValibotAction | ValibotFormatAction>([format, minLength, maxLength, regex])
    })

    this.register({ imports: { valibot: [{ '*': 'v' }] }, destinationPath })
  }

  override toString(): string {
    // An enum lists every value it accepts, so the format, length and
    // pattern checks add nothing.
    const content = applyModifiers(
      this.enums.map(toEnumContent).valueOr(`${this.pipe}`),
      this.modifiers
    )

    // The trap: a pattern written for another engine (`(?i)`) makes the
    // whole file fail to parse, and throwing fails the whole run. So the
    // check is left out, and the comment says which pattern and why.
    return withDescription(content, {
      description: this.skippedPattern.map(toSkippedPatternNote)
    })
  }
}

const toEnumContent = (enums: string[] | (string | null)[]): string => {
  // Core lists `null` only on a nullable schema, and the nullable
  // modifier adds `v.nullable(…)`, so the picklist lists the strings.
  // An empty `enum: []` accepts nothing.
  const members: Array<string | null> = enums
  const values = members.filter((value): value is string => value !== null)

  if (values.length === 0) {
    return members.includes(null) ? 'v.null()' : 'v.never()'
  }

  if (values.length === 1) {
    return `v.literal(${toStringLiteral(values[0])})`
  }

  return `v.picklist([${values.map(toStringLiteral).join(', ')}])`
}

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
