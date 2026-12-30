import type { DefinitionBase } from '@skmtc/core/Definition'
import { List } from '@skmtc/core/List'
import type { Stringable } from '@skmtc/core/Stringable'
import type { IndexConstructorArgs } from '@skmtc/core/toIndexBase'
import { type CliChild, CliParentBase } from './base.ts'
import type { ParentPath } from './CommandPlace.ts'
import type { GroupCatalog } from './GroupCatalog.ts'

/** Arguments for {@link CliParent}. */
type CliParentArgs<Path extends ParentPath> = IndexConstructorArgs<Path> & {
  /** Every group's help text, built once by the program. */
  catalog: GroupCatalog
}

/**
 * A command that holds other commands: the program, or a group. It is an
 * Index: the entry inserts each child into it, and the engine writes the
 * import of a child that has a file. The subclass renders its own calls,
 * then one call for each child.
 */
export abstract class CliParent<Path extends ParentPath = ParentPath> extends CliParentBase {
  /** The path of this parent: a subclass says which of the two it takes. */
  declare params: Path
  catalog: GroupCatalog
  /** The identifier of each child, by its name on the command line. */
  names: Map<string, string>
  /** One call for each child, in the order the children came. `addDefinition` puts each one in. */
  calls: Stringable[]
  /** The calls, one on each line. It reads `calls` when the file is written. */
  children: List<Stringable>

  constructor({ catalog, ...args }: CliParentArgs<Path>) {
    super(args)

    this.catalog = catalog
    this.names = new Map()
    this.calls = []
    this.children = new List(this.calls, '\n  ')
  }

  /** The call that adds one child: `.addCommand(...)` in a group, `.addLazyChild({...})` in the program. */
  abstract toChildCall(definition: DefinitionBase<CliChild>): Stringable

  /**
   * Adds a child, unless the parent has it. A name on the command line that
   * another child has is an error (spec R5, R6), which fails the run: the
   * consumer renames one of the two.
   */
  override addDefinition(definition: DefinitionBase<CliChild>): void {
    const { cliName } = definition.value
    const identifier = definition.identifier.name
    const holder = this.names.get(cliName)

    if (holder === identifier) {
      return
    }

    if (holder !== undefined) {
      throw new Error(
        `'${cliName}' is already a command or group here. Rename one of the two with a 'name' or 'group' enrichment, or an x-forge-method-name or x-forge-group-name extension.`,
      )
    }

    super.addDefinition(definition)

    this.names.set(cliName, identifier)
    this.calls.push(this.toChildCall(definition))
  }
}
