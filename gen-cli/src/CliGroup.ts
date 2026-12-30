import type { DefinitionBase } from '@skmtc/core/Definition'
import { Maybe } from '@skmtc/core/Nothing'
import type { IndexConstructorArgs } from '@skmtc/core/toIndexBase'
import invariant from 'tiny-invariant'
import { CliDescription, CliExitOverride, CliHelpAfter } from './CliCalls.ts'
import { CliChildRef } from './CliChildRef.ts'
import type { CliChild } from './base.ts'
import { CliParent } from './CliParent.ts'
import { CliProgram } from './CliProgram.ts'
import { type ParentPath, ProgramPath } from './CommandPlace.ts'
import type { GroupHelp } from './enrichments.ts'

/**
 * One group: a commander `Command` that holds its own commands and its
 * subgroups, one `.addCommand(...)` each. It is an Index, with its place in
 * the command tree as its params: the entry inserts each child into it, and
 * the engine writes the import of each child into its file.
 */
export class CliGroup extends CliParent {
  /** The group's name on the command line. */
  cliName: string
  /** A group is never left out of help. */
  hidden: boolean
  /** The group's line in the root's help, for a top-level group (spec R42). `''` when it has no description. */
  listed: string
  /** The group's help, from the `GroupCatalog`. `nothing` when it has none. */
  // Not `description`: that field of a projection is the comment above its declaration.
  about: Maybe<CliDescription>
  epilogue: Maybe<CliHelpAfter>
  exitOverride: CliExitOverride

  constructor(args: IndexConstructorArgs<ParentPath>) {
    const { context, params: path, settings } = args

    invariant(path.kind === 'group', 'a group is inserted with the path of a group')

    // The program builds the catalog of every group's help, one time.
    const { catalog } = context.insert<CliProgram, ParentPath>({ projection: CliProgram, params: new ProgramPath() }).toValue()
    // The group's help from the catalog. A group with none has no texts.
    const help: Partial<GroupHelp> = catalog.byKey.get(path.key) ?? {}
    const description = Maybe.fromUndefined(help.description)

    super({ ...args, catalog })

    this.cliName = path.name.kebab
    this.hidden = false
    this.listed = `${description}`
    this.about = description.map((text) => new CliDescription({ context, text }))
    this.epilogue = Maybe.fromUndefined(help.epilogue).map((text) => new CliHelpAfter({ context, text }))
    this.exitOverride = new CliExitOverride({ context, destinationPath: settings.exportPath })

    this.register({ imports: { commander: ['Command'] } })
  }

  override toChildCall({ identifier, value }: DefinitionBase<CliChild>): CliChildRef {
    return new CliChildRef({ context: this.context, identifier: identifier.name, hidden: value.hidden })
  }

  override toString(): string {
    // Spec R37: help lists the children by name.
    return `new Command('${this.cliName}')
  ${this.about}
  ${this.epilogue}
  .configureHelp({ sortSubcommands: true })
  ${this.exitOverride}
  ${this.children}`
  }
}
