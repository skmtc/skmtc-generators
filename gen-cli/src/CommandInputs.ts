import type { OasOperation } from '@skmtc/core/OasOperation'
import type { GenerateContextType } from '@skmtc/core/generate'
import invariant from 'tiny-invariant'
import { CliArgument } from './CliArgument.ts'
import type { CliParameterField } from './CliField.ts'
import { CliOption } from './CliOption.ts'
import type { CliRequestBody } from './CliRequestBody.ts'
import type { ParameterOverride } from './enrichments.ts'
import { CommandFields } from './CommandFields.ts'
import type { ProgramSettings } from './ProgramSettings.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

/** Arguments for {@link CommandInputs}. */
type CommandInputsArgs = {
  context: GenerateContextType
  operation: OasOperation
  /** The `parameters` setting of the command: the overrides, by the name of the parameter in the document. */
  parameters: Record<string, ParameterOverride>
  program: ProgramSettings
  requestBody: CliRequestBody
  /** The command's own name, in kebab-case. */
  cliName: string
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
  /** The options of the path, query and header parameters. */
  parameterOptions: CliOption[]
  /** Each option: those of the parameters, then those of the body (spec R17). */
  options: CliOption[]
  /** Whether the success response is binary, so that the command has `--text` (spec R33a). */
  binaryOutput: boolean

  constructor(
    { context, operation, parameters, program, requestBody, cliName, destinationPath }: CommandInputsArgs,
  ) {
    const fields = new CommandFields({ operation, parameters, program, requestBody, cliName })
    const { positionals: positionalFields, options: optionFields } = fields

    this.placeholders = fields.placeholders
    this.sent = fields.sent

    this.binaryOutput = fields.binaryOutput

    // Spec R15: the name of an option is its own. The enrichment defaults give another name to one
    // whose name is taken, so a name that is still taken is one that the config must settle.
    const taken = [...fields.reserved, ...optionFields.map((field) => field.name.kebab)]
    const clash = optionFields.find((field, index) =>
      taken.indexOf(field.name.kebab) < fields.reserved.length + index
    )

    invariant(
      clash === undefined,
      `the option name '--${clash?.name.kebab}' of '${clash?.wireName}' is already taken. Give it another name: the 'name' setting of the ${
        clash?.location === 'body' ? 'property' : 'parameter'
      }, in 'properties' or 'parameters' of the command`,
    )

    this.positionals = positionalFields.map((field) => new CliArgument({ context, field, destinationPath }))
    this.parameterOptions = optionFields
      .filter((field) => field.location !== 'body')
      .map((field) => new CliOption({ context, field, cliName: field.name.kebab, destinationPath }))
    this.options = [...this.parameterOptions, ...requestBody.options]
  }
}
