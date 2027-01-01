import type { GenerateContextType } from '@skmtc/core/generate'
import type { OasOperation } from '@skmtc/core/OasOperation'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'
import { toStringLiteral, TsDynamicImport, TsSnippet } from '@skmtc/lang-typescript'
import { toDocsPageKey } from './base.ts'

/** Arguments for {@link CliDocsPage}. */
type CliDocsPageArgs = {
  context: GenerateContextType
  operation: OasOperation
  /** `cakes create`: the command with its groups, as the command line has them. */
  command: string
  /** The command's line in a list of pages. */
  title: string
  /** Whether a list of pages leaves the command out. */
  hidden: boolean
  /** The command's identifier in its own file. */
  identifier: string
  /** The command's own file. */
  exportPath: WorkspacePath
  /** The file of the index, which the loader is written in. */
  destinationPath: WorkspacePath
}

/**
 * One command's `.addPage({...})` in the index of the docs pages (spec
 * §5.11): the command, its operation, the key of its page on skmtc.dev, and
 * a loader that imports its file on demand, as a lazy child of the program
 * has (spec R42).
 */
export class CliDocsPage extends TsSnippet {
  command: string
  /** `POST`. */
  method: string
  /** `/cakes/{cakeId}`. */
  path: string
  /** `cakes/:cakeId/post`. */
  page: string
  title: string
  hidden: boolean
  /** `import('@/cli/cakes/create.generated.ts')`. */
  module: TsDynamicImport
  identifier: string

  constructor(
    { context, operation, command, title, hidden, identifier, exportPath, destinationPath }: CliDocsPageArgs,
  ) {
    super({ context })

    this.command = command
    this.method = operation.method.toUpperCase()
    this.path = operation.path
    this.page = toDocsPageKey({ method: operation.method, path: operation.path })
    this.title = title
    this.hidden = hidden
    this.module = new TsDynamicImport({ context, module: exportPath, destinationPath })
    this.identifier = identifier
  }

  override toString(): string {
    return `.addPage({
    command: ${toStringLiteral(this.command)},
    method: ${toStringLiteral(this.method)},
    path: ${toStringLiteral(this.path)},
    page: ${toStringLiteral(this.page)},
    summary: ${toStringLiteral(this.title)},
    hidden: ${this.hidden},
    load: async () => (await ${this.module}).${this.identifier},
  })`
  }
}
