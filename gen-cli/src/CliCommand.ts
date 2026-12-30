import { List } from '@skmtc/core/List'
import type { Maybe } from '@skmtc/core/Nothing'
import type { OasOperationProjectionConstructorArgs } from '@skmtc/core/dsl'
import { SdkRequest } from '@skmtc/gen-sdk'
import { CliAction } from './CliAction.ts'
import type { CliArgument } from './CliArgument.ts'
import { CliBodyInput } from './CliBodyInput.ts'
import { CliBuiltInOptions } from './CliBuiltInOptions.ts'
import { CliDescription, CliExitOverride, CliSummary } from './CliCalls.ts'
import { CliHelpText } from './CliHelpText.ts'
import type { CliNegation, CliOption } from './CliOption.ts'
import { isBinaryOutput } from './CliOutputKind.ts'
import { CliRequestBody } from './CliRequestBody.ts'
import { CommandAbout } from './CommandAbout.ts'
import { CommandInputs } from './CommandInputs.ts'
import { CliCommandBase, toCommandSources } from './base.ts'
import { CommandPlace } from './CommandPlace.ts'
import { CommandSettings } from './CommandSettings.ts'
import type { EnrichmentSchema } from './enrichments.ts'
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
  summary: Maybe<CliSummary>
  // Not `description`: that field of a projection is the comment above its declaration.
  about: Maybe<CliDescription>
  exitOverride: CliExitOverride
  positionals: List<CliArgument>
  /** The options of the parameters and body fields: each option, then its `--no-<name>` when it has one (spec R11). */
  fieldOptions: List<CliOption | CliNegation>
  body: CliBodyInput
  builtIns: CliBuiltInOptions
  help: CliHelpText
  action: CliAction

  constructor(
    { context, operation, settings }: OasOperationProjectionConstructorArgs<EnrichmentSchema>,
  ) {
    super({ context, operation, settings })

    // The enrichment and the document's keys of this variant (spec R0, R3a).
    const sources = toCommandSources({ operation, enrichments: settings.enrichments, variant: settings.variant })
    const place = new CommandPlace({ operation, ...sources })
    const commandSettings = new CommandSettings(sources)
    const program = new ProgramSettings({ context })
    const destinationPath = settings.exportPath

    // The document's extension values are external data: a value of the
    // wrong type was left out, and is a warning on this command, not an
    // error that would stop generation.
    commandSettings.problems.forEach((problem) => context.logger.warn(problem))

    const about = new CommandAbout({ operation, availability: commandSettings.availability })
    const command = place.fullName.map((name) => name.kebab).join(' ')
    const requestBody = new CliRequestBody({ operation, overrides: commandSettings.properties })
    const binaryOutput = isBinaryOutput({ operation })
    // Spec R21: a sentence, even `''`, or the method DELETE. `undefined` when the command does not ask.
    const confirm = commandSettings.confirm ?? (operation.method === 'delete' ? '' : undefined)

    const inputs = new CommandInputs({
      context,
      operation,
      settings: commandSettings,
      program,
      requestBody,
      cliName: place.name.kebab,
      binaryOutput,
      destinationPath,
    })

    this.cliName = place.name.kebab
    this.hidden = commandSettings.hidden
    this.listed = about.listed
    this.summary = about.summary.map((text) => new CliSummary({ context, text }))
    this.about = about.description.map((text) => new CliDescription({ context, text }))
    this.exitOverride = new CliExitOverride({ context, destinationPath })
    this.positionals = new List(inputs.positionals, '\n  ')
    this.fieldOptions = new List(inputs.options.flatMap((option) => [option, option.negation]), '\n  ')
    // Spec R16 and R20: the whole body, and its media type when there is a choice.
    this.body = new CliBodyInput({ context, destinationPath, requestBody, names: inputs.names })
    this.builtIns = new CliBuiltInOptions({
      context,
      destinationPath,
      command,
      method: operation.method,
      path: operation.path,
      inputs,
      confirm,
      availability: commandSettings.availability,
      binaryOutput,
      body: requestBody.present && requestBody.defaultMediaType !== undefined ? requestBody : null,
    })
    this.help = new CliHelpText({
      context,
      operation,
      program,
      epilogue: commandSettings.epilogue,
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
  ${this.fieldOptions}
  ${this.body}
  ${this.builtIns}
  ${this.help}
  ${this.action}`
  }
}
