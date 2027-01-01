import { List } from '@skmtc/core/List'
import type { Maybe } from '@skmtc/core/Nothing'
import type { DefinitionBase } from '@skmtc/core/Definition'
import type { IndexConstructorArgs } from '@skmtc/core/toIndexBase'
import { toStringLiteral } from '@skmtc/lang-typescript'
import { CliBaseUrlOption, CliContextOption, CliDescription, CliExitOverride, CliHelpAfter } from './CliCalls.ts'
import { CliDocs } from './CliDocs.ts'
import { CliDocsHint } from './CliHelpLines.ts'
import { CliLazyChild } from './CliLazyChild.ts'
import type { CliChild } from './base.ts'
import { CliParent } from './CliParent.ts'
import { GroupCatalog } from './GroupCatalog.ts'
import { DOCS_NAME, LIB_LAZY } from './paths.ts'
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
export class CliProgram extends CliParent<undefined> {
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
  baseUrl: CliBaseUrlOption
  /** Spec R8: one global option for each context parameter. */
  contextOptions: List<CliContextOption>
  /** The lines after the root's help: how to see a request, and with the `docs` setting, how to read the docs (spec §5.11). */
  helpLines: List<CliHelpAfter | Maybe<CliDocsHint>>
  /** The `docs` command, a lazy child as each other child is. `nothing` with no `docs` setting. */
  docs: Maybe<CliLazyChild>

  constructor(args: IndexConstructorArgs) {
    const { context } = args
    const settings = new ProgramSettings({ context })
    const destinationPath = args.settings.exportPath
    const catalog = new GroupCatalog({ groups: settings.groups })

    super({ ...args, catalog })

    this.cliName = settings.bin
    this.version = settings.version
    this.about = settings.description.map((text) => new CliDescription({ context, text }))
    this.exitOverride = new CliExitOverride({ context, destinationPath })
    this.baseUrl = new CliBaseUrlOption({ context, envPrefix: settings.envPrefix })
    this.contextOptions = new List(
      Object.values(settings.contextParameters).map(({ option, short, env, description }) =>
        new CliContextOption({ context, cliName: option, short, description, env })
      ),
      '\n  ',
    )

    // Spec §5.11: with the `docs` setting, the program has the `docs` command and a line about it in its help.
    const docsIndex = context.toParamsContentSettings({ projection: CliDocs })

    // Spec R40: the help text tells agents how to see a request.
    this.helpLines = new List(
      [
        new CliHelpAfter({
          context,
          text: 'To see the request a command sends, without sending it, run the command with --schema.',
        }),
        settings.docs.map(() => new CliDocsHint({ context, bin: settings.bin })),
      ],
      '\n  ',
    )
    this.docs = settings.docs.map(() =>
      new CliLazyChild({
        context,
        cliName: DOCS_NAME,
        identifier: docsIndex.identifier.name,
        exportPath: docsIndex.exportPath,
        destinationPath,
        hidden: false,
        summary: 'Read the docs of the API',
      })
    )
    // It is a child as each other one is. A command or a group of the API with its name is then an error, as two
    // children with one name are (spec R6).
    this.docs.map((child) => {
      this.names.set(DOCS_NAME, docsIndex.identifier.name)
      this.calls.push(child)
    })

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
    // Spec R37: help lists the children by name.
    return `new LazyProgram('${this.cliName}')
  .version(${toStringLiteral(this.version)})
  ${this.about}
  ${this.helpLines}
  .configureHelp({ sortSubcommands: true })
  ${this.exitOverride}
  ${this.baseUrl}
  ${this.contextOptions}
  ${this.children}`
  }
}
