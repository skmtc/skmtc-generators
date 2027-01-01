import type { GenerateContextType } from '@skmtc/core/generate'
import type { Maybe } from '@skmtc/core/Nothing'
import { TsSnippet } from '@skmtc/lang-typescript'
import type { CliArgument } from './CliArgument.ts'
import type { CliLocation } from './CliField.ts'
import type { CliOption } from './CliOption.ts'
import type { CliValueKind } from './CliValue.ts'
import { LIB_SCHEMA } from './paths.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

/** One positional or option in the `--schema` output. */
type SchemaInput = {
  /** The name on the command line. */
  name: string
  in: CliLocation
  /** The name on the wire. */
  wire: string
  required: boolean
  kind: CliValueKind
}

/** The body in the `--schema` output. */
type SchemaBody = {
  mediaTypes: string[]
  required: boolean
}

/** The `--schema` output: the request a command sends (spec R39). */
type CommandSchema = {
  command: string
  method: string
  path: string
  positionals: SchemaInput[]
  options: SchemaInput[]
  body: SchemaBody | null
  confirm: string | null
  availability: string | null
}

/** The part of a request description's body that `--schema` prints. */
export type SchemaBodySource = {
  mediaTypes: { mediaType: string }[]
  required: boolean
}

/** Arguments for {@link CliSchemaHandler}. */
type CliSchemaHandlerArgs = {
  context: GenerateContextType
  /** The command file. */
  destinationPath: WorkspacePath
  /** The command path below the program: `databases tables list`. */
  command: string
  method: string
  path: string
  positionals: CliArgument[]
  options: CliOption[]
  /** The confirmation sentence, or `nothing` when the command does not ask. */
  confirm: Maybe<string>
  availability: Maybe<string>
  /** The body of the request description, or `nothing` when the operation has none. */
  body: Maybe<SchemaBodySource>
}

/**
 * `.on('option:schema', () => printSchema({...}))`. The listener runs while
 * commander reads the options, before it checks the positionals, so
 * `--schema` needs none (spec R39). Built from the same `CliArgument` and
 * `CliOption` producers that render the command, so the two cannot disagree.
 */
export class CliSchemaHandler extends TsSnippet {
  schema: CommandSchema

  constructor(
    { context, destinationPath, command, method, path, positionals, options, confirm, availability, body }:
      CliSchemaHandlerArgs,
  ) {
    super({ context })

    this.schema = {
      command,
      method: method.toUpperCase(),
      path,
      positionals: positionals.map(({ field, value }) => ({
        name: field.name.kebab,
        in: field.location,
        wire: field.wireName,
        required: field.required,
        kind: value.kind,
      })),
      options: options.map(({ field, value, cliName }) => ({
        name: cliName,
        in: field.location,
        wire: field.wireName,
        required: field.required,
        kind: value.kind,
      })),
      // `--schema` prints `null` for no body.
      body: body
        .map(({ mediaTypes, required }): SchemaBody => ({
          mediaTypes: mediaTypes.map(({ mediaType }) => mediaType),
          required,
        }))
        .valueOr(null),
      confirm: confirm.valueOr(null),
      availability: availability.valueOr(null),
    }

    this.register({ imports: { [LIB_SCHEMA]: ['printSchema'] }, destinationPath })
  }

  override toString(): string {
    return `.on('option:schema', () => printSchema(${JSON.stringify(this.schema)}))`
  }
}
