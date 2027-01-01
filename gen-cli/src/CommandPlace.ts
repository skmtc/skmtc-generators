import { Maybe } from '@skmtc/core/Nothing'
import type { OasOperation } from '@skmtc/core/OasOperation'
import { sanitizeIdentifier } from '@skmtc/lang-typescript'
import { match } from 'ts-pattern'
import { CliWords } from './CliWords.ts'
import { CLI_ROOT } from './paths.ts'

/** Arguments for {@link GroupPath}. */
type GroupPathArgs = {
  /** The group that this one is in. `nothing` for a group of the program. */
  parent: Maybe<GroupPath>
  /** The group's own name. */
  name: CliWords
}

/**
 * A group's place in the command tree, and where the group is written.
 * Pure: the names and the file follow from the group's own name and the
 * group above it, so the entry can insert a group before any of its
 * commands is built.
 */
export class GroupPath {
  readonly kind = 'group'
  /** The group's own name. */
  name: CliWords
  /**
   * `databases/time-travel`: the group's folder below the CLI's, with one
   * folder for each level. It is also the key of the group's help in the
   * `GroupCatalog`.
   */
  key: string
  /** `databasesTimeTravel`: the names of each level as one identifier. */
  camel: string
  /** `databasesTimeTravelGroup`: the group's identifier in its index file. */
  identifier: string
  /** `@/cli/databases/time-travel/index.generated.ts`. */
  indexFile: string

  constructor({ parent, name }: GroupPathArgs) {
    this.name = name
    this.key = parent.map((group) => `${group.key}/${name.kebab}`).valueOr(name.kebab)
    this.camel = parent.map((group) => `${group.camel}${name.pascal}`).valueOr(name.camel)
    this.identifier = sanitizeIdentifier(`${this.camel}Group`)
    this.indexFile = `${CLI_ROOT}/${this.key}/index.generated.ts`
  }
}

/** Arguments for {@link GroupChain}. */
type GroupChainArgs = {
  /** One name for each level, top level first. An empty name is no level. */
  names: string[]
}

/**
 * The groups from the program down to one group: `workflows`, then
 * `workflows instances`. Group names match by their words, so
 * `time_travel` and `time-travel` are the same group.
 */
export class GroupChain {
  /** Each group, top level first. None for no names. */
  paths: GroupPath[]
  /** The last group: the one that the names lead to. `nothing` for no names. */
  group: Maybe<GroupPath>

  constructor({ names }: GroupChainArgs) {
    this.paths = names
      .filter((name) => name !== '')
      .map((text) => new CliWords({ text }))
      .reduce<GroupPath[]>(
        (paths, name) => [...paths, new GroupPath({ parent: Maybe.fromUndefined(paths.at(-1)), name })],
        [],
      )
    this.group = Maybe.fromUndefined(this.paths.at(-1))
  }
}

/**
 * What a command or a group is added to: a group, by its path, or the
 * program. There is one program in a run, so it has no path.
 */
export type ParentPath = GroupPath | undefined

/** The names a method gives a command when they differ from the method's own: any other method names itself (`delete`, `head`). */
const METHOD_NAMES: Readonly<Record<string, string>> = { post: 'create', put: 'update', patch: 'edit' }

/** Arguments for {@link PathNaming}. */
type PathNamingArgs = {
  operation: OasOperation
}

/**
 * The groups and the name that method and path give a command (spec §5.2),
 * when the enrichment does not name them. The groups are the
 * path's static segments, and the name comes from the HTTP method: `get` for
 * one item, `list` for many. An action, a POST whose last segment is static
 * and follows a parameter (`/databases/{id}/query`), is named by that
 * segment, which is then not a group.
 */
class PathNaming {
  group: string[]
  name: string
  /** Whether the command is an action. */
  action: boolean

  constructor({ operation }: PathNamingArgs) {
    const segments = operation.path.split('/').filter((segment) => segment !== '')
    const statics = segments.filter((segment) => !segment.startsWith('{'))
    const last = segments.at(-1) ?? ''
    const endsWithParameter = last.startsWith('{')
    const isAction = operation.method === 'post' && last !== '' && !endsWithParameter &&
      (segments.at(-2) ?? '').startsWith('{')

    this.action = isAction
    this.group = isAction ? statics.slice(0, -1) : statics
    this.name = match({ isAction, method: operation.method, endsWithParameter })
      .with({ isAction: true }, () => last)
      .with({ method: 'get', endsWithParameter: true }, () => 'get')
      .with({ method: 'get' }, () => 'list')
      .otherwise(({ method }) => METHOD_NAMES[method] ?? method)
  }
}

/** The two settings of a command that place it (spec R3). */
type PlaceSettings = {
  /** The groups, with a dot between them. */
  group: Maybe<string>
  name: Maybe<string>
}

/** Arguments for {@link CommandPlace}. */
type CommandPlaceArgs = {
  /** The operation the command calls. */
  operation: OasOperation
  /** What `skmtc.config.json` sets for the command: the subject enrichment of its variant. */
  enrichment: Maybe<PlaceSettings>
}

/**
 * Where a command sits in the tree (spec R3): the groups it is in, and its
 * own name. `workflows instances pause` is in the groups `workflows` and
 * `instances`, and its name is `pause`.
 *
 * It follows from the operation and the enrichment of the variant alone. The
 * base writes the command's identifier and file from it, and the entry
 * inserts each of its groups from it.
 */
export class CommandPlace {
  /** The command's own name: `pause`. */
  name: CliWords
  /** Each group the command is in, top level first: `workflows`, then `workflows instances`. None for a root command. */
  groups: GroupPath[]
  /** `workflows/instances/pause`: the command's file below the CLI's folder, with one folder for each group. */
  path: string
  /** `workflows instances pause`: the names of its groups, then its own, as the command line has them. */
  command: string
  /** `workflowsInstancesPause`: the same names as one identifier. */
  camel: string
  /** Whether method and path make the command an action (spec §5.2). A `name` setting does not change it. */
  action: boolean

  constructor({ operation, enrichment }: CommandPlaceArgs) {
    const path = new PathNaming({ operation })
    // `workflows.instances`, as the enrichment writes groups. No groups means not set.
    const written = enrichment
      .map(({ group }) => group)
      .map((text) => text.split('.').filter((name) => name !== ''))
      .valueOr([])

    // The enrichment names the groups and the command, else the path does (spec R0, §5.2).
    const groups = written.length > 0 ? written : path.group
    const name = enrichment.map(({ name }) => name).valueOr(path.name)

    const chain = new GroupChain({ names: groups })
    const parent = chain.group

    this.action = path.action
    this.name = new CliWords({ text: name })
    this.groups = chain.paths
    this.path = parent.map((group) => `${group.key}/${this.name.kebab}`).valueOr(this.name.kebab)
    this.command = this.path.replaceAll('/', ' ')
    this.camel = parent.map((group) => `${group.camel}${this.name.pascal}`).valueOr(this.name.camel)
  }
}
