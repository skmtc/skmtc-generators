import type { GenerateContextType } from '@skmtc/core/generate'
import { type Maybe, nothing } from '@skmtc/core/Nothing'
import { TsSnippet } from '@skmtc/lang-typescript'
import { CliSchemaHandler, type SchemaBodySource } from './CliSchema.ts'
import type { CommandInputs } from './CommandInputs.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

/** Arguments for {@link CliTextOption} and {@link CliForceOption}. */
type CliFixedOptionArgs = {
  context: GenerateContextType
}

/** `.option('--text', ...)`: the option of a command whose success response is binary (spec R33a), as cf's. */
class CliTextOption extends TsSnippet {
  constructor({ context }: CliFixedOptionArgs) {
    super({ context })
  }

  override toString(): string {
    return `.option('--text', 'Write the response as UTF-8 text, also to a terminal.')`
  }
}

/** `.option('-f, --force', ...)`: the option of a command that asks before it runs (spec R22). */
class CliForceOption extends TsSnippet {
  constructor({ context }: CliFixedOptionArgs) {
    super({ context })
  }

  override toString(): string {
    return `.option('-f, --force', 'Skip the confirmation question.')`
  }
}

/** Arguments for {@link CliBuiltInOptions}. */
type CliBuiltInOptionsArgs = {
  context: GenerateContextType
  /** The command file. */
  destinationPath: WorkspacePath
  /** The command path below the program: `databases tables list`. */
  command: string
  method: string
  path: string
  inputs: CommandInputs
  /** The confirmation sentence, or `nothing` when the command does not ask. */
  confirm: Maybe<string>
  availability: Maybe<string>
  /** Whether the success response is binary (spec R33a). */
  binaryOutput: boolean
  /** The body of the request description, or `nothing` when the operation has none. */
  body: Maybe<SchemaBodySource>
}

/**
 * The options that the CLI adds to a command, not the API: `--dry-run`
 * (spec R23), `--text` (R33a), `--force` (R22) and `--schema` (R39). Their
 * names are in `BUILT_IN_OPTIONS`, so no field option takes one.
 */
export class CliBuiltInOptions extends TsSnippet {
  /** `--text`. `nothing` unless the success response is binary. */
  text: Maybe<CliTextOption>
  /** `--force`. `nothing` unless the command asks before it runs. */
  force: Maybe<CliForceOption>
  /** Prints the request when `--schema` is given. */
  schemaHandler: CliSchemaHandler

  constructor(
    { context, destinationPath, command, method, path, inputs, confirm, availability, binaryOutput, body }:
      CliBuiltInOptionsArgs,
  ) {
    super({ context })

    this.text = binaryOutput ? new CliTextOption({ context }) : nothing
    this.force = confirm.map(() => new CliForceOption({ context }))
    this.schemaHandler = new CliSchemaHandler({
      context,
      destinationPath,
      command,
      method,
      path,
      positionals: inputs.positionals,
      options: inputs.options,
      confirm,
      availability,
      body,
    })
  }

  override toString(): string {
    return `.option('--dry-run', 'Print the request and send nothing.')
  ${this.text}
  ${this.force}
  .option('--schema', 'Print the request this command sends, and exit.')
  ${this.schemaHandler}`
  }
}
