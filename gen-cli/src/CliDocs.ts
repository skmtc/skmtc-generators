import type { DefinitionBase } from '@skmtc/core/Definition'
import { List } from '@skmtc/core/List'
import type { Maybe } from '@skmtc/core/Nothing'
import type { IndexConstructorArgs } from '@skmtc/core/toIndexBase'
import { toStringLiteral, TsSnippet } from '@skmtc/lang-typescript'
import type { GenerateContextType } from '@skmtc/core/generate'
import { CliDocsBase, type CliDocsMember } from './base.ts'
import { CliDocsPage } from './CliDocsPage.ts'
import type { DocsSetting } from './enrichments.ts'
import { DOCS_NAME, LIB_DOCS } from './paths.ts'
import { ProgramSettings } from './ProgramSettings.ts'

/** Arguments for {@link CliDocsRevision}. */
type CliDocsRevisionArgs = {
  context: GenerateContextType
  revision: string
}

/** `revision: 'cd5e8999815d',`: the revision whose pages the command reads. */
class CliDocsRevision extends TsSnippet {
  revision: string

  constructor({ context, revision }: CliDocsRevisionArgs) {
    super({ context })

    this.revision = revision
  }

  override toString(): string {
    return `revision: ${toStringLiteral(this.revision)},`
  }
}

/**
 * The `docs` command, `docsCommand`, in `@/cli/docs.generated.ts` (spec
 * §5.11). It is an Index of the commands: the entry inserts each command
 * into it, and it writes one `.addPage({...})` for each. It is also a
 * member of the program, which is an Index too: the entry inserts it there,
 * and the program adds it as a lazy child (spec R44). The command itself
 * is the base file `docs.ts`: what the document changes is the program's
 * name, where its docs are, and the pages.
 *
 * The entry inserts it only when the program has the `docs` setting.
 */
export class CliDocs extends CliDocsBase {
  /** The name of the program's binary, which a page and a list name in their commands. */
  bin: string
  /** The command's name on the command line. The program holds it as a child, as it holds a group (spec R44). */
  cliName: string
  /** The root's help lists the command. */
  hidden: boolean
  /** The command's line in the root's help. */
  listed: string
  /** `<PREFIX>` of the variables that replace the hosts of the docs. */
  envPrefix: string
  /** `acme/cake-shop`: the account and the API on skmtc.dev. */
  api: string
  /** The revision whose pages the command reads. `nothing` for the latest pages. */
  revision: Maybe<CliDocsRevision>
  /** One page for each command, in the order the commands came. `addDefinition` puts each one in. */
  entries: CliDocsPage[]
  /** The pages, one call each. It reads `entries` when the file is written. */
  pages: List<CliDocsPage>

  constructor(args: IndexConstructorArgs) {
    super(args)

    const { context } = args
    const settings = new ProgramSettings({ context })
    const docs: Maybe<DocsSetting> = settings.docs

    this.bin = settings.bin
    this.cliName = DOCS_NAME
    this.hidden = false
    this.listed = 'Read the docs of the API'
    this.envPrefix = settings.envPrefix
    // The entry inserts this Index only with the setting.
    this.api = docs.map(({ api }) => api).valueOrElse(() => {
      throw new Error('The docs command needs the docs setting of @skmtc/gen-cli')
    })
    this.revision = docs
      .map(({ revision }) => revision)
      .map((revision) => new CliDocsRevision({ context, revision }))
    this.entries = []
    this.pages = new List(this.entries, '\n  ')

    this.register({ imports: { [LIB_DOCS]: ['DocsProgram'] } })
  }

  /** Adds the page of a command, one time for each command. */
  override addDefinition(definition: DefinitionBase<CliDocsMember>): void {
    const held = this.definitions.length

    super.addDefinition(definition)

    // The engine calls this again for each insert of a member with a file of its own.
    if (this.definitions.length === held) {
      return
    }

    const { value, identifier } = definition

    this.entries.push(
      new CliDocsPage({
        context: this.context,
        operation: value.operation,
        command: value.command,
        title: value.title,
        hidden: value.hidden,
        identifier: identifier.name,
        exportPath: value.settings.exportPath,
        destinationPath: this.settings.exportPath,
      }),
    )
  }

  override toString(): string {
    return `new DocsProgram({
  bin: ${toStringLiteral(this.bin)},
  api: ${toStringLiteral(this.api)},
  ${this.revision}
  envPrefix: ${toStringLiteral(this.envPrefix)},
})
  ${this.pages}`
  }
}
