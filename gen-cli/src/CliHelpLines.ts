import type { GenerateContextType } from '@skmtc/core/generate'
import { toStringLiteral, TsSnippet } from '@skmtc/lang-typescript'
import { DOCS_NAME } from './paths.ts'

/** Arguments for {@link CliRunsLine}. */
type CliRunsLineArgs = {
  context: GenerateContextType
  /** `GET`. */
  method: string
  /** `/accounts/{account_id}/d1/database`. */
  path: string
}

/** `Runs: GET /accounts/{account_id}/d1/database`, after a command's help (spec R38). */
export class CliRunsLine extends TsSnippet {
  method: string
  path: string

  constructor({ context, method, path }: CliRunsLineArgs) {
    super({ context })

    this.method = method
    this.path = path
  }

  override toString(): string {
    const text = `Runs: ${this.method} ${this.path}`

    return `.addHelpText('after', ${toStringLiteral(text)})`
  }
}

/** Arguments for a line that names a command of the program. */
type CliCommandLineArgs = {
  context: GenerateContextType
  /** The program's name on the command line: `acme`. */
  bin: string
  /** The command path below the program: `d1 list`. */
  command: string
}

/** A line after a command's help that names the command. */
abstract class CliCommandLine extends TsSnippet {
  bin: string
  command: string

  constructor({ context, bin, command }: CliCommandLineArgs) {
    super({ context })

    this.bin = bin
    this.command = command
  }
}

/** `To see the request, run: acme d1 list --schema`, the last line of a command's help (spec R38). */
export class CliSchemaLine extends CliCommandLine {
  override toString(): string {
    const text = `To see the request, run: ${this.bin} ${this.command} --schema`

    return `.addHelpText('after', ${toStringLiteral(text)})`
  }
}

/** `Docs: acme docs d1 list`, after a command's help when the program has the `docs` command (spec §5.11). */
export class CliDocsLine extends CliCommandLine {
  override toString(): string {
    const text = `Docs: ${this.bin} ${DOCS_NAME} ${this.command}`

    return `.addHelpText('after', ${toStringLiteral(text)})`
  }
}

/** Arguments for {@link CliDocsHint}. */
type CliDocsHintArgs = {
  context: GenerateContextType
  /** The program's name on the command line: `acme`. */
  bin: string
}

/** The line after the root's help that says how to read the docs of a command (spec §5.11). */
export class CliDocsHint extends TsSnippet {
  bin: string

  constructor({ context, bin }: CliDocsHintArgs) {
    super({ context })

    this.bin = bin
  }

  override toString(): string {
    const text = `To read the docs of a command, run: ${this.bin} ${DOCS_NAME} <command>`

    return `.addHelpText('after', ${toStringLiteral(text)})`
  }
}
