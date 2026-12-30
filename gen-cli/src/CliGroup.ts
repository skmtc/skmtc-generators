import { Maybe } from '@skmtc/core/Nothing'
import type { ParamsProjectionConstructorArgs } from '@skmtc/core/toParamsProjectionBase'
import invariant from 'tiny-invariant'
import { CliDescription, CliExitOverride, CliHelpAfter } from './CliCalls.ts'
import { addChild } from './CliChildRef.ts'
import { CliParent } from './CliParent.ts'
import { CliSlot } from './CliSlot.ts'
import type { ParentPath } from './CommandPlace.ts'
import type { GroupHelp } from './enrichments.ts'

/**
 * One group: a commander `Command` that holds its own commands and its
 * subgroups, one `.addCommand(...)` each. The first child to arrive inserts
 * it, with its place in the command tree as its params. It then adds itself
 * to its parent the same way, so every level up to the program exists.
 */
export class CliGroup extends CliParent {
  /** The group's name on the command line. */
  cliName: string
  /** The group's help, from the `GroupCatalog`. `nothing` when it has none. */
  // Not `description`: that field of a projection is the comment above its declaration.
  about: Maybe<CliDescription>
  epilogue: Maybe<CliHelpAfter>
  exitOverride: CliExitOverride

  constructor(args: ParamsProjectionConstructorArgs<ParentPath>) {
    const { context, params: path, settings } = args

    invariant(path.kind === 'group', 'a group is inserted with the path of a group')

    // First: a name clash fails before this group registers anything. The
    // slot also finds or creates the parent, whose catalog this group shares.
    const slot = new CliSlot({ context, parentPath: path.toParent(), cliName: path.name.kebab })
    // The group's help from the catalog. A group with none has no texts.
    const help: Partial<GroupHelp> = slot.parent.catalog.byKey.get(path.key) ?? {}
    const description = Maybe.fromUndefined(help.description)

    super({ ...args, catalog: slot.parent.catalog })

    this.cliName = path.name.kebab
    this.about = description.map((text) => new CliDescription({ context, text }))
    this.epilogue = Maybe.fromUndefined(help.epilogue).map((text) => new CliHelpAfter({ context, text }))
    this.exitOverride = new CliExitOverride({ context, destinationPath: settings.exportPath })

    this.register({ imports: { commander: ['Command'] } })

    addChild({
      context,
      slot,
      identifier: settings.identifier.name,
      exportPath: settings.exportPath,
      hidden: false,
      summary: `${description}`,
    })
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
