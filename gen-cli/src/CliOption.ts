import { List } from '@skmtc/core/List'
import { Maybe, nothing } from '@skmtc/core/Nothing'
import type { GenerateContextType } from '@skmtc/core/generate'
import { TsSnippet } from '@skmtc/lang-typescript'
import { match } from 'ts-pattern'
import type { CliField } from './CliField.ts'
import { CliFlags } from './CliFlags.ts'
import { type CliValue, toCliValue } from './CliValue.ts'
import type { Scalar } from './enrichments.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

/** Arguments for {@link CliNegation}. */
type CliNegationArgs = {
  context: GenerateContextType
  /** The flag's long name. */
  cliName: string
  field: CliField
  value: CliValue
}

/**
 * `.addOption(new Option('--no-<name>', ...))`, its own chain call after the
 * option (spec R11). `''` unless the option is a boolean whose default is `true`.
 */
export class CliNegation extends TsSnippet {
  cliName: string
  /** Whether the flag can be turned off: a boolean whose default is `true`. */
  negatable: boolean

  constructor({ context, cliName, field, value }: CliNegationArgs) {
    super({ context })

    this.cliName = cliName
    this.negatable = value.kind === 'boolean' && field.shownDefault.valueOr(false) === true
  }

  override toString(): string {
    const help = `Turn off --${this.cliName}.`

    return this.negatable ? `.addOption(new Option('--no-${this.cliName}', ${JSON.stringify(help)}))` : ''
  }
}

/** Arguments for {@link CliDefaultNote}. */
type CliDefaultNoteArgs = {
  context: GenerateContextType
  /** The schema's default. */
  value: unknown
}

/** `(default: 5)`: the note of a default that help shows and the CLI does not send (spec R12). */
class CliDefaultNote extends TsSnippet {
  value: unknown

  constructor({ context, value }: CliDefaultNoteArgs) {
    super({ context })

    this.value = value
  }

  override toString(): string {
    return `(default: ${JSON.stringify(this.value)})`
  }
}

/** Arguments for {@link CliOptionHelp}. */
type CliOptionHelpArgs = {
  context: GenerateContextType
  field: CliField
}

/**
 * `"The zone. (required in the body) (deprecated) (default: 5)"`: the help
 * text of one option, as a string literal. The description, then the notes
 * that apply.
 */
class CliOptionHelp extends TsSnippet {
  /** The description, then each note that applies, with a space between them. */
  text: List<string | CliDefaultNote>

  constructor({ context, field }: CliOptionHelpArgs) {
    super({ context })

    // The schema default is not shown when the CLI sends a default of its own.
    const shownDefault = field.sentDefault.isNothing() ? field.shownDefault : nothing

    this.text = new List([
      field.description,
      field.location === 'body' && field.required ? '(required in the body)' : nothing,
      field.deprecated ? '(deprecated)' : nothing,
      shownDefault.map((value) => new CliDefaultNote({ context, value })),
    ], ' ')
  }

  override toString(): string {
    return JSON.stringify(`${this.text}`)
  }
}

/** How the CLI asks for a required body option that is missing: text, masked text, or one of a list. */
export type PromptKind = 'text' | 'secret' | 'enum'

/** Arguments for {@link CliOption}. */
type CliOptionArgs = {
  context: GenerateContextType
  field: CliField
  /** The option's long name, after the clash rules (spec R15). */
  cliName: string
  /** The command file. */
  destinationPath: WorkspacePath
}

/**
 * `.addOption(new Option('-z, --zone <value>', "..."))`: one option, for one
 * parameter or body field (spec R10). The constructor selects the value kind
 * once.
 */
export class CliOption extends TsSnippet {
  field: CliField
  cliName: string
  /** `-z, --zone <value>`: the short and long forms, then the placeholder. */
  flags: CliFlags
  /** The option's help text, as a string literal. */
  help: CliOptionHelp
  /** How the option reads its value: its kind, and `.choices(...)` or `.argParser(...)` when it needs one. */
  value: CliValue
  /**
   * The value the CLI sends when the option is not given. An override of
   * `null` is no default, as cf reads it: none is sent, and help shows none.
   */
  defaultValue: Maybe<Scalar>
  /** `--no-<name>`: the command renders it as its own chain call after this one. */
  negation: CliNegation
  /** How the CLI asks for the value when it is required and missing. `nothing` for a kind it does not ask for. */
  promptKind: Maybe<PromptKind>

  constructor({ context, field, cliName, destinationPath }: CliOptionArgs) {
    super({ context })

    this.field = field
    this.cliName = cliName
    this.value = toCliValue({ context, destinationPath, field })
    this.flags = new CliFlags({ context, cliName, short: field.short, takesValue: this.value.takesValue })
    this.help = new CliOptionHelp({ context, field })
    this.defaultValue = field.sentDefault.map((value) => (value === null ? nothing : value))
    this.negation = new CliNegation({ context, cliName, field, value: this.value })
    this.promptKind = match({ required: field.required, kind: this.value.kind })
      .returnType<Maybe<PromptKind>>()
      .with({ required: true, kind: 'string' }, () => Maybe.fromUndefined<PromptKind>(field.sensitive ? 'secret' : 'text'))
      .with({ required: true, kind: 'enum' }, () => Maybe.fromUndefined<PromptKind>('enum'))
      .otherwise(() => nothing)

    this.register({ imports: { commander: ['Option'] }, destinationPath })
  }

  override toString(): string {
    // `.makeOptionMandatory()`: commander requires the option. `.hideHelp()`:
    // the option works, but help does not list it.
    const mandatory = this.field.mandatory ? '.makeOptionMandatory()' : ''
    const hidden = this.field.hidden ? '.hideHelp()' : ''
    // `.default(...)`: a value the CLI sends when the option is not given (spec R12).
    const sent = this.defaultValue.map((value) => `.default(${JSON.stringify(value)})`)

    return `.addOption(new Option('${this.flags}', ${this.help})${this.value.call}${mandatory}${sent}${hidden})`
  }
}
