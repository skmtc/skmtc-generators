import type { OasOperation } from '@skmtc/core/OasOperation'
import type { GenerateContextType } from '@skmtc/core/generate'
import invariant from 'tiny-invariant'
import { CliArgument } from './CliArgument.ts'
import { type CliField, CliParameterField } from './CliField.ts'
import { CliOption } from './CliOption.ts'
import type { CliRequestBody } from './CliRequestBody.ts'
import { CliWords } from './CliWords.ts'
import type { CommandSettings } from './CommandSettings.ts'
import { BUILT_IN_OPTIONS, OptionNames } from './OptionNames.ts'
import type { ProgramSettings } from './ProgramSettings.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

/**
 * Header parameters the command has no option for (spec R14). As OpenAPI
 * says, the SDK leaves their definitions out: the security requirements give
 * `Authorization`, and the body and the response give the other two.
 */
const SET_BY_CLI: readonly string[] = ['accept', 'authorization', 'content-type']

/** The order of a command's options, by where each value is sent (spec R17): the field options of the body come last. */
const OPTION_ORDER: readonly string[] = ['path', 'query', 'header', 'body']

/** Arguments for {@link CommandFields}. */
type CommandFieldsArgs = {
  operation: OasOperation
  settings: CommandSettings
  program: ProgramSettings
  requestBody: CliRequestBody
  /** The command's own name, in kebab-case. */
  cliName: string
}

/**
 * The fields of one command: the parameters it sends, and the fields it
 * takes on the command line, as positionals and as options, each in order.
 *
 * Spec R7, as in cf: the command's subject is the last path parameter that
 * the program does not fill (spec R8, R8a). A `list` or `bulk…` command acts
 * on no single item, so it has none.
 */
class CommandFields {
  /** The names in the path template, in order. */
  placeholders: string[]
  /**
   * Every parameter the CLI sends. Context and scope path parameters (spec
   * R8, R8a) are sent too, but they are no positional or option of this command.
   */
  sent: CliParameterField[]
  /**
   * Spec R7: the positional path parameters (an override can make more than
   * the subject one) in the order of the path template, then the other
   * positional parameters, then the body's (spec R17d, as cf).
   */
  positionals: CliField[]
  /** The options: path, query and header parameters, then the field options of the body (spec R17). */
  options: CliField[]

  constructor({ operation, settings, program, requestBody, cliName }: CommandFieldsArgs) {
    this.placeholders = [...operation.path.matchAll(/\{([^}]+)\}/g)].map(([, name]) => name)

    const filledIn = program.filledIn(this.placeholders)
    const subject = cliName === 'list' || cliName.startsWith('bulk')
      ? undefined
      : this.placeholders.filter((name) => !filledIn.has(name)).at(-1)

    this.sent = operation.toParams(['path', 'query', 'header'])
      .filter((parameter) => !(parameter.location === 'header' && SET_BY_CLI.includes(parameter.name.toLowerCase())))
      .map((parameter) =>
        new CliParameterField({
          parameter,
          override: settings.parameters[parameter.name],
          subject: parameter.location === 'path' && parameter.name === subject,
        })
      )
    // As cf, the program fills path parameters only: a query `zone_id` is the command's own `--zone-id`.
    const fields = this.sent.filter((field) => !(field.location === 'path' && filledIn.has(field.wireName)))

    this.positionals = [
      ...fields
        .filter((field) => field.positional && field.location === 'path')
        .toSorted((a, b) => this.placeholders.indexOf(a.wireName) - this.placeholders.indexOf(b.wireName)),
      ...fields.filter((field) => field.positional && field.location !== 'path'),
      ...requestBody.fields.filter((field) => field.positional),
    ]
    // The sort keeps the order of the document inside each location.
    this.options = [...fields, ...requestBody.fields]
      .filter((field) => !field.positional)
      .toSorted((a, b) => OPTION_ORDER.indexOf(a.location) - OPTION_ORDER.indexOf(b.location))
  }
}

/** Arguments for {@link CommandInputs}. */
type CommandInputsArgs = {
  context: GenerateContextType
  operation: OasOperation
  settings: CommandSettings
  program: ProgramSettings
  requestBody: CliRequestBody
  /** The command's own name, in kebab-case. */
  cliName: string
  /** Whether the success response is binary, so that the command has `--text` (spec R33a). */
  binaryOutput: boolean
  /** The command file. */
  destinationPath: WorkspacePath
}

/**
 * The positionals and options of one command, from its parameters and the
 * field options of its body.
 *
 * Spec R7, as in cf: the command's subject is its one positional, the last
 * path parameter that the program does not fill (spec R8, R8a). A `list` or
 * `bulk…` command acts on no single item, so it has none. The other path
 * parameters name the item's parents, as required options.
 */
export class CommandInputs {
  /** The names in the path template, in order. */
  placeholders: string[]
  /**
   * Every parameter the CLI sends. Context and scope path parameters (spec
   * R8, R8a) are sent too, but they are no positional or option of this command.
   */
  sent: CliParameterField[]
  positionals: CliArgument[]
  options: CliOption[]
  /** The long name of each option field, after the clash rules (spec R15). */
  names: OptionNames

  constructor(
    { context, operation, settings, program, requestBody, cliName, binaryOutput, destinationPath }: CommandInputsArgs,
  ) {
    const fields = new CommandFields({ operation, settings, program, requestBody, cliName })
    const { positionals: positionalFields, options: optionFields } = fields

    this.placeholders = fields.placeholders
    this.sent = fields.sent

    // The document's extension values are external data: a value of the
    // wrong type was left out, and is a warning on this command, not an
    // error that would stop generation.
    const problems = [...this.sent, ...requestBody.fields].flatMap((field) => field.problems)

    problems.forEach((problem) => context.logger.warn(problem))

    this.names = new OptionNames({
      fields: optionFields,
      reserved: [
        ...BUILT_IN_OPTIONS,
        // Spec R33a: as cf, `--text` only where the output is binary, so a `text` parameter elsewhere keeps its name.
        ...(binaryOutput ? ['text'] : []),
        ...Object.values(program.contextParameters).map(({ option }) => option),
      ],
    })

    // Commander's attribute name of each body option, by property name, after the clash rules (spec R15).
    const bodyAttributes = new Map(optionFields.flatMap((field) => {
      const name = this.names.byField.get(field)

      return field.location === 'body' && name !== undefined
        ? [[field.wireName, new CliWords({ text: name }).camel]]
        : []
    }))

    this.positionals = positionalFields.map((field) => new CliArgument({ context, field, destinationPath }))
    this.options = optionFields.map((field) => {
      const name = this.names.byField.get(field)

      invariant(name !== undefined, `no option name for parameter '${field.wireName}'`)

      // A conflicting property with no option (readOnly, or a custom value) has no attribute to name.
      // A flattened one has an option for each property inside it (`location.lat`): each conflicts.
      const conflicts = [
        ...new Set(
          field.conflicts.flatMap((wire) =>
            [...bodyAttributes].flatMap(([bodyWire, attribute]) =>
              bodyWire === wire || bodyWire.startsWith(`${wire}.`) ? [attribute] : []
            )
          ),
        ),
      ]

      return new CliOption({ context, field, cliName: name, destinationPath, conflicts })
    })
  }
}
