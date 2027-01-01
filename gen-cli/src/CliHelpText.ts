import { List } from '@skmtc/core/List'
import type { Maybe } from '@skmtc/core/Nothing'
import type { OasOperation } from '@skmtc/core/OasOperation'
import type { GenerateContextType } from '@skmtc/core/generate'
import { toStringLiteral, TsSnippet } from '@skmtc/lang-typescript'
import { CliHelpAfter } from './CliCalls.ts'
import { CliDocsLine } from './CliHelpLines.ts'
import type { ProgramSettings } from './ProgramSettings.ts'
import { CliScopeHelp } from './ScopeHelp.ts'

/** Arguments for {@link CliHelpText}. */
type CliHelpTextArgs = {
  context: GenerateContextType
  operation: OasOperation
  program: ProgramSettings
  /** The `epilogue` setting. */
  epilogue: Maybe<string>
  /** The names in the path template, in order. */
  placeholders: string[]
  /** The command path below the program: `databases tables list`. */
  command: string
}

/**
 * The text after a command's generated help. Spec R38: one
 * `.addHelpText('after', ...)` call for each line, so no text has a line break.
 */
export class CliHelpText extends TsSnippet {
  /** The `epilogue` setting. `nothing` when there is none. */
  epilogue: Maybe<CliHelpAfter>
  /** One line for each scope parameter of the path (spec R8a). */
  scopes: List<CliScopeHelp>
  /** `GET`. */
  method: string
  /** `/accounts/{account_id}/d1/database`. */
  path: string
  /** The program's name on the command line: `acme`. */
  bin: string
  /** The command path below the program: `d1 list`. */
  command: string
  /** `Docs: acme docs d1 list`, after the `Runs:` line (spec R47). `nothing` when the program has no `docs` command. */
  docs: Maybe<CliDocsLine>

  constructor({ context, operation, program, epilogue, placeholders, command }: CliHelpTextArgs) {
    super({ context })

    this.epilogue = epilogue.map((text) => new CliHelpAfter({ context, text }))
    this.scopes = new List(
      program.scopesOf(placeholders).map(([, { scopes }]) =>
        new CliScopeHelp({ context, scopes, contextParameters: program.contextParameters })
      ),
      '\n  ',
    )
    this.method = operation.method.toUpperCase()
    this.path = operation.path
    this.bin = program.bin
    this.command = command
    this.docs = program.docs.map(() => new CliDocsLine({ context, bin: program.bin, command }))
  }

  override toString(): string {
    const request = `Runs: ${this.method} ${this.path}`
    const schemaHint = `To see the request, run: ${this.bin} ${this.command} --schema`

    return `${this.epilogue}
  ${this.scopes}
  .addHelpText('after', ${toStringLiteral(request)})${this.docs}
  .addHelpText('after', ${toStringLiteral(schemaHint)})`
  }
}
