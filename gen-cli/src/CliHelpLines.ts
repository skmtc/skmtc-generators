import type { GenerateContextType } from '@skmtc/core/generate'
import { toStringLiteral, TsSnippet } from '@skmtc/lang-typescript'
import { DOCS_CHILDREN, DOCS_NAME } from './paths.ts'

// The two help lines of the `docs` command (spec R47). Each is in a `Maybe`
// at the end of the line before it, and writes its own line break. So with
// no `docs` setting it leaves no empty line, and the output is the output
// without the `docs` command.

/** Arguments for {@link CliDocsLine}. */
type CliDocsLineArgs = {
  context: GenerateContextType
  /** The program's name on the command line: `acme`. */
  bin: string
  /** The command path below the program: `d1 list`. */
  command: string
}

/**
 * `Docs: acme docs d1 list`, on a line of its own after the `Runs:` line of a command's help.
 * `Docs: acme docs -- search issues` for a command that a child of `docs` hides (spec R53).
 */
export class CliDocsLine extends TsSnippet {
  bin: string
  command: string
  /** Whether the first word of the command is a child of `docs`. */
  afterDashes: boolean

  constructor({ context, bin, command }: CliDocsLineArgs) {
    super({ context })

    this.bin = bin
    this.command = command
    this.afterDashes = DOCS_CHILDREN.includes(command.split(' ')[0])
  }

  override toString(): string {
    const text = `Docs: ${this.bin} ${DOCS_NAME} ${this.afterDashes ? '-- ' : ''}${this.command}`

    return `\n  .addHelpText('after', ${toStringLiteral(text)})`
  }
}

/** Arguments for {@link CliDocsHint}. */
type CliDocsHintArgs = {
  context: GenerateContextType
  /** The program's name on the command line: `acme`. */
  bin: string
}

/** How to read the docs of a command, on a line of its own after the line about `--schema` in the root's help. */
export class CliDocsHint extends TsSnippet {
  bin: string

  constructor({ context, bin }: CliDocsHintArgs) {
    super({ context })

    this.bin = bin
  }

  override toString(): string {
    const text = `To read the docs of a command, run: ${this.bin} ${DOCS_NAME} <command>`

    return `\n  .addHelpText('after', ${toStringLiteral(text)})`
  }
}
