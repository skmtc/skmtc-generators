import type { OasOperation } from '@skmtc/core'
import { sanitizeIdentifier } from '@skmtc/lang-typescript'
import invariant from 'tiny-invariant'
import { match } from 'ts-pattern'
import { CliWords } from './CliWords.ts'
import type { CommandSources } from './CommandSettings.ts'
import { toGroupKey } from './GroupCatalog.ts'
import { CLI_ROOT } from './paths.ts'

/** Arguments for {@link GroupPath}. */
type GroupPathArgs = {
  /** One name for each level of the group, top level first. */
  levels: CliWords[]
}

/**
 * A group's place in the command tree, and where the group is written.
 * Pure: the name and file follow from the levels alone, so the entry can
 * insert a group before any of its commands is built.
 */
export class GroupPath {
  readonly kind = 'group'
  levels: CliWords[]
  /** The group's own name: its last level. */
  name: CliWords
  /** `databases.tables`: the key of the group's help in the `GroupCatalog`. */
  key: string
  /** `databasesTablesGroup`: the group's identifier in its index file. */
  identifier: string
  /** `@/cli/databases/tables/index.generated.ts`. */
  indexFile: string

  constructor({ levels }: GroupPathArgs) {
    const name = levels.at(-1)

    invariant(name !== undefined, 'a group has at least one level')

    this.levels = levels
    this.name = name
    this.key = toGroupKey(levels.map((level) => level.kebab))
    this.identifier = sanitizeIdentifier(
      `${new CliWords({ text: levels.flatMap((level) => level.words).join(' ') }).camel}Group`,
    )
    this.indexFile = `${CLI_ROOT}/${levels.map((level) => level.kebab).join('/')}/index.generated.ts`
  }
}

/** The root of the command tree: the program, `cli`, in `@/cli/index.generated.ts`. */
export class ProgramPath {
  readonly kind = 'program'
  identifier = 'cli'
  indexFile = `${CLI_ROOT}/index.generated.ts`
}

/** What a command or a group is added to. */
export type ParentPath = GroupPath | ProgramPath

/** The names a method gives a command when they differ from the method's own: any other method names itself (`delete`, `head`). */
const METHOD_NAMES: Readonly<Record<string, string>> = { post: 'create', put: 'update', patch: 'edit' }

/** Arguments for {@link PathNaming}. */
type PathNamingArgs = {
  operation: OasOperation
}

/**
 * The groups and the name that method and path give a command (spec §5.2),
 * when no other source names them. The groups are the
 * path's static segments, and the name comes from the HTTP method: `get` for
 * one item, `list` for many. An action, a POST whose last segment is static
 * and follows a parameter (`/databases/{id}/query`), is named by that
 * segment, which is then not a group.
 */
class PathNaming {
  group: string[]
  name: string

  constructor({ operation }: PathNamingArgs) {
    const segments = operation.path.split('/').filter((segment) => segment !== '')
    const statics = segments.filter((segment) => !segment.startsWith('{'))
    const last = segments.at(-1) ?? ''
    const endsWithParameter = last.startsWith('{')
    const isAction = operation.method === 'post' && last !== '' && !endsWithParameter &&
      (segments.at(-2) ?? '').startsWith('{')

    this.group = isAction ? statics.slice(0, -1) : statics
    this.name = match({ isAction, method: operation.method, endsWithParameter })
      .with({ isAction: true }, () => last)
      .with({ method: 'get', endsWithParameter: true }, () => 'get')
      .with({ method: 'get' }, () => 'list')
      .otherwise(({ method }) => METHOD_NAMES[method] ?? method)
  }
}

/** Arguments for {@link CommandPlace}. */
type CommandPlaceArgs = CommandSources & {
  /** The operation the command calls. */
  operation: OasOperation
}

/**
 * Where a command sits in the tree (spec R3): the groups it is in, and its
 * own name. `workflows instances pause` is in the groups `workflows` and
 * `instances`, and its name is `pause`.
 *
 * The entry builds one for each command and passes it in the options of the
 * insert. The base writes the command's identifier and file from it, and the
 * entry inserts each of its groups from it.
 */
export class CommandPlace {
  /** The command's own name: `pause`. */
  name: CliWords
  /** The names of its groups, top level first, then its own: `workflows instances pause`. */
  fullName: CliWords[]
  /** Each group the command is in, top level first: `workflows`, then `workflows instances`. None for a root command. */
  groups: GroupPath[]

  constructor({ operation, enrichment, document }: CommandPlaceArgs) {
    const path = new PathNaming({ operation })
    // `workflows.instances`, as the enrichment writes groups. No groups means not set.
    const written = enrichment?.group?.split('.').filter((name) => name !== '') ?? []

    // The first source that names the groups wins: the enrichment, the
    // document's keys, then the path (spec R0, §5.2). An alias always has
    // groups and a name, so its command takes neither from the path.
    const groups = written.length > 0 ? written : document?.group ?? path.group
    const name = enrichment?.name ?? document?.name ?? path.name

    const levels = groups.map((text) => new CliWords({ text }))

    this.name = new CliWords({ text: name })
    this.fullName = [...levels, this.name]
    this.groups = levels.map((_, index) => new GroupPath({ levels: levels.slice(0, index + 1) }))
  }
}
