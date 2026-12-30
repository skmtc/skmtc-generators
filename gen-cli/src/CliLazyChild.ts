import type { ParamsProjectionConstructorArgs } from '@skmtc/core/toParamsProjectionBase'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'
import { TsDynamicImport } from '@skmtc/lang-typescript'
import { CliLazyChildBase } from './base.ts'

/** A top-level child of the program: a group, or a command that is in no group. */
export type LazyChildParams = {
  /** The child's name on the command line. */
  cliName: string
  /** The child's identifier in its own file. */
  identifier: string
  /** The child's own file. */
  exportPath: WorkspacePath
  /** Whether the root's help leaves the child out. It stays callable. */
  hidden: boolean
  /** The child's line in the root's help: what commander lists for it before it is loaded. */
  summary: string
}

/**
 * A top-level child's `.addLazyChild({...})` in the program (spec R42): its
 * name, its help line, and a loader that imports its file on demand.
 *
 * It has no file of its own: the entry inserts it into the program, which
 * writes it in place. So the program's file gets no header import of the
 * child, and the child's module, with everything under it, loads only when
 * the child is called.
 */
export class CliLazyChild extends CliLazyChildBase {
  cliName: string
  /** The child's line in the root's help. */
  summary: string
  /** Whether the root's help leaves the child out. */
  hidden: boolean
  /** `import('@/cli/d1/index.generated.ts')`. */
  module: TsDynamicImport
  /** The child's identifier in its own file. */
  identifier: string

  constructor(args: ParamsProjectionConstructorArgs<LazyChildParams>) {
    super(args)

    const { context, params, settings } = args

    this.cliName = params.cliName
    this.summary = params.summary
    this.hidden = params.hidden
    // The file of a definition with no file of its own is the one of its Index: the program's.
    this.module = new TsDynamicImport({ context, module: params.exportPath, destinationPath: settings.exportPath })
    this.identifier = params.identifier
  }

  override toString(): string {
    const name = JSON.stringify(this.cliName)
    const summary = JSON.stringify(this.summary)
    const load = `async () => (await ${this.module}).${this.identifier}`

    return `.addLazyChild({ name: ${name}, summary: ${summary}, hidden: ${this.hidden}, load: ${load} })`
  }
}
