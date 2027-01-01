import type { GenerateContextType } from '@skmtc/core/generate'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'
import { toStringLiteral, TsDynamicImport, TsSnippet } from '@skmtc/lang-typescript'

/** Arguments for {@link CliLazyChild}. */
type CliLazyChildArgs = {
  context: GenerateContextType
  /** The child's name on the command line. */
  cliName: string
  /** The child's identifier in its own file. */
  identifier: string
  /** The child's own file. */
  exportPath: WorkspacePath
  /** The program's file, which the loader is written in. */
  destinationPath: WorkspacePath
  /** Whether the root's help leaves the child out. It stays callable. */
  hidden: boolean
  /** The child's line in the root's help: what commander lists for it before it is loaded. */
  summary: string
}

/**
 * A top-level child's `.addLazyChild({...})` in the program (spec R42): its
 * name, its help line, and a loader that imports its file on demand. The
 * child's module, with everything under it, loads only when the child is
 * called.
 */
export class CliLazyChild extends TsSnippet {
  cliName: string
  summary: string
  hidden: boolean
  /** `import('@/cli/d1/index.generated.ts')`. */
  module: TsDynamicImport
  identifier: string

  constructor({ context, cliName, identifier, exportPath, destinationPath, hidden, summary }: CliLazyChildArgs) {
    super({ context })

    this.cliName = cliName
    this.summary = summary
    this.hidden = hidden
    this.module = new TsDynamicImport({ context, module: exportPath, destinationPath })
    this.identifier = identifier
  }

  override toString(): string {
    const name = toStringLiteral(this.cliName)
    const summary = toStringLiteral(this.summary)
    const load = `async () => (await ${this.module}).${this.identifier}`

    return `.addLazyChild({ name: ${name}, summary: ${summary}, hidden: ${this.hidden}, load: ${load} })`
  }
}
