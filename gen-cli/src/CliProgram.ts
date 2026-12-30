import { List } from '@skmtc/core/List'
import { Maybe } from '@skmtc/core/Nothing'
import type { DefinitionBase } from '@skmtc/core/Definition'
import type { IndexConstructorArgs } from '@skmtc/core/toIndexBase'
import { CliDescription, CliExitOverride, CliGlobalOption } from './CliCalls.ts'
import { CliLazyChild } from './CliLazyChild.ts'
import type { CliChild } from './base.ts'
import { CliParent } from './CliParent.ts'
import type { ProgramPath } from './CommandPlace.ts'
import { GroupCatalog } from './GroupCatalog.ts'
import { LIB_LAZY } from './paths.ts'
import { ProgramSettings } from './ProgramSettings.ts'

/**
 * The root command, `cli`, in `@/cli/index.generated.ts`. The entry inserts
 * it for each command. It builds the `GroupCatalog` that every group reads
 * its help from.
 *
 * Spec R42: the program is a `LazyProgram`, a commander `Command` from the
 * base file `lazy.ts`. Each child is one `.addLazyChild({...})` call in the
 * chain, as a group's child is one `.addCommand(...)`. The call loads the
 * file of the child on demand, so this Index does not import its members. `bin.ts` calls
 * `cli.loadCalled(args)`, which loads only the child that the arguments call.
 */
export class CliProgram extends CliParent<ProgramPath> {
  /** The name of the program's binary. */
  cliName: string
  // Spec R42: no import of a child in the program's file.
  override importsMembers = false
  version: string
  /** The `description` setting, else the document's `info.description`. `nothing` when there is none. */
  // Not `description`: that field of a projection is the comment above its declaration.
  about: Maybe<CliDescription>
  exitOverride: CliExitOverride
  /** Spec R26: the base URL, before its environment variable and `servers[0]`. */
  baseUrl: CliGlobalOption
  /** Spec R8: one global option for each context parameter. */
  contextOptions: List<CliGlobalOption>

  constructor(args: IndexConstructorArgs<ProgramPath>) {
    const { context } = args
    const settings = new ProgramSettings({ context })
    const destinationPath = args.settings.exportPath
    const catalog = new GroupCatalog({ extensionFields: settings.extensionFields, groups: settings.groups })

    // A document value of the wrong type was left out: a warning, as on a command.
    catalog.problems.forEach((problem) => context.logger.warn(problem))

    super({ ...args, catalog })

    this.cliName = settings.bin
    this.version = settings.version
    this.about = settings.description.map((text) => new CliDescription({ context, text }))
    this.exitOverride = new CliExitOverride({ context, destinationPath })
    this.baseUrl = new CliGlobalOption({
      context,
      cliName: 'base-url',
      short: undefined,
      description: `The API's base URL (else ${settings.envPrefix}_BASE_URL, else the document's first server)`,
    })
    this.contextOptions = new List(
      Object.values(settings.contextParameters).map(({ option, short, env, description }) =>
        new CliGlobalOption({
          context,
          cliName: option,
          short,
          description: `${new List([Maybe.fromUndefined(description), `(else ${env})`], ' ')}`,
        })
      ),
      '\n  ',
    )

    this.register({ imports: { [LIB_LAZY]: ['LazyProgram'] } })
  }

  override toChildCall({ identifier, value }: DefinitionBase<CliChild>): CliLazyChild {
    return new CliLazyChild({
      context: this.context,
      cliName: value.cliName,
      identifier: identifier.name,
      exportPath: value.settings.exportPath,
      destinationPath: this.settings.exportPath,
      hidden: value.hidden,
      summary: value.listed,
    })
  }

  override toString(): string {
    // Spec R40: the help text tells agents how to see a request. Spec R37:
    // help lists the children by name.
    return `new LazyProgram('${this.cliName}')
  .version(${JSON.stringify(this.version)})
  ${this.about}
  .addHelpText('after', "To see the request a command sends, without sending it, run the command with --schema.")
  .configureHelp({ sortSubcommands: true })
  ${this.exitOverride}
  ${this.baseUrl}
  ${this.contextOptions}
  ${this.children}`
  }
}
