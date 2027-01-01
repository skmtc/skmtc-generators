import { List } from '@skmtc/core/List'
import { Maybe, nothing } from '@skmtc/core/Nothing'
import type { OasOperationProjectionConstructorArgs } from '@skmtc/core/dsl'
import { SdkRequest } from '@skmtc/gen-sdk'
import { CliAction } from './CliAction.ts'
import type { CliArgument } from './CliArgument.ts'
import { CliBodyInput } from './CliBodyInput.ts'
import { CliBuiltInOptions } from './CliBuiltInOptions.ts'
import { CliDescription, CliExitOverride, CliSummary } from './CliCalls.ts'
import { CliHelpText } from './CliHelpText.ts'
import type { CliNegation, CliOption } from './CliOption.ts'
import { CliRequestBody } from './CliRequestBody.ts'
import type { PropertyOptions } from './PropertyFields.ts'
import { CommandAbout } from './CommandAbout.ts'
import { CommandInputs } from './CommandInputs.ts'
import { CliCommandBase } from './base.ts'
import { CommandPlace } from './CommandPlace.ts'
import type { EnrichmentSchema, ParameterOverride, PropertyOverride } from './enrichments.ts'
import { ProgramSettings } from './ProgramSettings.ts'

/**
 * One operation as one commander `Command`, in its own file: one chain of
 * calls, one per line, ending in the action that sends the request. The
 * request is the SDK's: the command inserts the operation's request function
 * from `@skmtc/gen-sdk`, and its action calls it.
 */
export class CliCommand extends CliCommandBase {
  /** The command's name on the command line. */
  cliName: string
  /** Whether the parent's help leaves the command out. It stays callable. */
  hidden: boolean
  /** The command's line in the root's help, for a command in no group (spec R42). */
  listed: string
  /** `workflows instances pause`: the command with its groups, which the index of the docs pages reads (spec §5.11). */
  command: string
  /** The command's line in a list of docs pages: its text with no availability label. */
  title: string
  summary: Maybe<CliSummary>
  // Not `description`: that field of a projection is the comment above its declaration.
  about: Maybe<CliDescription>
  exitOverride: CliExitOverride
  positionals: List<CliArgument>
  /** The options of the parameters: each option, then its `--no-<name>` when it has one (spec R11). */
  parameterOptions: List<CliOption | CliNegation>
  /** The options of the body's properties (spec R17), as the body holds them. */
  bodyOptions: List<PropertyOptions>
  body: CliBodyInput
  builtIns: CliBuiltInOptions
  help: CliHelpText
  action: CliAction

  constructor(
    { context, operation, settings }: OasOperationProjectionConstructorArgs<EnrichmentSchema>,
  ) {
    super({ context, operation, settings })

    // What `skmtc.config.json` sets for the command of this variant (spec R0, R3a).
    const enrichment = settings.enrichments.subject
    const availability = enrichment.map(({ availability }) => availability)
    const parameters: Record<string, ParameterOverride> = enrichment.map(({ parameters }) => parameters).valueOr({})
    const properties: Record<string, PropertyOverride> = enrichment.map(({ properties }) => properties).valueOr({})
    const place = new CommandPlace({ operation, enrichment })
    const program = new ProgramSettings({ context })
    const destinationPath = settings.exportPath
    const requestBody = new CliRequestBody({ context, destinationPath, operation, overrides: properties })

    const about = new CommandAbout({ operation, availability })
    const { command } = place
    // Spec R21: a sentence, even `''`, or the method DELETE. `nothing` when the command does not ask.
    const confirm = enrichment
      .map(({ confirm }) => confirm)
      .or(operation.method === 'delete' ? Maybe.fromUndefined('') : nothing)

    const inputs = new CommandInputs({
      context,
      operation,
      parameters,
      program,
      requestBody,
      cliName: place.name.kebab,
      destinationPath,
    })

    const { binaryOutput } = inputs

    this.cliName = place.name.kebab
    this.hidden = enrichment.map(({ hidden }) => hidden).valueOr(false)
    this.listed = about.listed
    this.command = command
    this.title = about.title
    this.summary = about.summary.map((text) => new CliSummary({ context, text }))
    this.about = about.description.map((text) => new CliDescription({ context, text }))
    this.exitOverride = new CliExitOverride({ context, destinationPath })
    this.positionals = new List(inputs.positionals, '\n  ')
    this.parameterOptions = new List<CliOption | CliNegation>(
      inputs.parameterOptions.flatMap((option) => [option, option.negation]),
      '\n  ',
    )
    this.bodyOptions = requestBody.fieldOptions
    // Spec R16 and R20: the whole body, and its media type when there is a choice.
    this.body = new CliBodyInput({ context, destinationPath, requestBody })
    this.builtIns = new CliBuiltInOptions({
      context,
      destinationPath,
      command,
      method: operation.method,
      path: operation.path,
      inputs,
      confirm,
      availability,
      binaryOutput,
      // A body has a default media type only when the operation has a body.
      body: requestBody.defaultMediaType.map(() => requestBody),
    })
    this.help = new CliHelpText({
      context,
      operation,
      program,
      epilogue: enrichment.map(({ epilogue }) => epilogue),
      placeholders: inputs.placeholders,
      command,
    })
    this.action = new CliAction({
      context,
      destinationPath,
      operation,
      // The request function of the operation: each variant of the command calls the same one.
      requestFunction: this.insert({ projection: SdkRequest, operation }).toName(),
      inputs,
      program,
      requestBody,
      identifier: settings.identifier.name,
      confirm,
      binaryOutput,
    })

    this.register({ imports: { commander: ['Command'] } })
  }

  override toString(): string {
    return `new Command('${this.cliName}')
  ${this.summary}
  ${this.about}
  ${this.exitOverride}
  ${this.positionals}
  ${this.parameterOptions}
  ${this.bodyOptions}
  ${this.body}
  ${this.builtIns}
  ${this.help}
  ${this.action}`
  }
}
