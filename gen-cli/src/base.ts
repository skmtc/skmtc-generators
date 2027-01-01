import type { ContentSettings } from '@skmtc/core/ContentSettings'
import type { Maybe } from '@skmtc/core/Nothing'
import type { GeneratedValue } from '@skmtc/core/GeneratedValue'
import type { Method } from '@skmtc/core/Method'
import type { OasOperation } from '@skmtc/core/OasOperation'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'
import { BodyMediaTypes } from '@skmtc/gen-sdk'
import {
  sanitizeIdentifier,
  toTsIndexBase,
  toTsOasOperationProjectionBase,
  toTsParamsProjectionBase,
} from '@skmtc/lang-typescript'
import denoJson from '../deno.json' with { type: 'json' }
import { CliWords } from './CliWords.ts'
import { CommandPlace, type ParentPath } from './CommandPlace.ts'
import type { DocsSetting, EnrichmentSchema } from './enrichments.ts'
import {
  CLI_ROOT,
  DEFAULT_PLACES_FILE,
  DEFAULT_PLACES_IDENTIFIER,
  DOCS_FILE,
  DOCS_IDENTIFIER,
  PROGRAM_FILE,
  PROGRAM_IDENTIFIER,
} from './paths.ts'

/** The methods a command can be named for (spec §5.2). */
const commandMethods: readonly Method[] = ['get', 'post', 'put', 'patch', 'delete', 'head']

/**
 * Whether an operation can have a command, by its structure only. Which of
 * them to generate is the consumer's choice, in `skmtc.config.json`
 * `include` or `skip`.
 */
export const hasCommand = (operation: OasOperation): boolean =>
  commandMethods.includes(operation.method) &&
  // Spec R19: an operation whose body has no media type the CLI can build has no command.
  new BodyMediaTypes({ operation }).supported

/** Arguments for {@link toDottedName}. */
type ToDottedNameArgs = {
  /** The dotted name of what the name is in. */
  parent: string
  name: string
}

/**
 * `location.lat`: a name inside another, as a key of `skmtc.config.json`
 * has it. A body property has its path so, and a group the names of its
 * levels.
 */
export const toDottedName = ({ parent, name }: ToDottedNameArgs): string => `${parent}.${name}`

/** Arguments for {@link toNameByParameter}. */
type ToNameByParameterArgs = {
  /** The name that two commands have. */
  name: string
  /** A path parameter that only one of them has, as words. */
  parameter: string
}

/** `get-by-code`: the default name of a command whose own name another command keeps (spec §4.1). */
export const toNameByParameter = ({ name, parameter }: ToNameByParameterArgs): string => `${name}-by-${parameter}`

/** Arguments for {@link toFieldWords}. */
type ToFieldWordsArgs = {
  /** The name on the wire: a parameter's name, or a body property's own name. */
  wire: string
  /** The name an override gives. */
  rename: Maybe<string>
  /** The flag words of the object a nested body property is in: `location`. `nothing` for a parameter and a top-level property. */
  prefix: Maybe<CliWords>
}

/**
 * The name of a field's option: the rename, or else the wire name. A nested
 * body property adds its words to the object's: `--location-lat`.
 */
export const toFieldWords = ({ wire, rename, prefix }: ToFieldWordsArgs): CliWords => {
  const own = rename.valueOr(wire)

  // A `-` is between two words, as a space is.
  return new CliWords({ text: prefix.map(({ kebab }) => `${kebab}-${own}`).valueOr(own) })
}

/** `<database-id>`: the name of a positional, as the help of a command and a message about it have it. */
export const toPlaceholder = (name: string): string => `<${name}>`

/**
 * What a parent holds: a command or a subgroup. It is what a parent reads of
 * a child, and not the two classes: they extend the bases below, which this
 * type is an argument of.
 */
export type CliChild = GeneratedValue & {
  /** The child's name on the command line. */
  cliName: string
  /** Whether the parent's help leaves the child out. It stays callable. */
  hidden: boolean
  /** The child's line in the root's help, which the program lists before the child is loaded (spec R42). */
  listed: string
  /** The child's identifier and file. */
  settings: ContentSettings<unknown>
}

/**
 * The base of the program and of each group: an Index, a command that holds
 * other commands. The params of a group are its place in the tree, which
 * give its identifier and its index file. The program has no params: a run
 * has one. The entry inserts a parent for each command under it: the first
 * insert builds it, and each later one finds it.
 */
export const CliParentBase = toTsIndexBase<CliChild, ParentPath>({
  id: denoJson.name,

  toIdentifierName: ({ params }) => params?.identifier ?? PROGRAM_IDENTIFIER,

  toIdentifierType: () => ({ type: 'variable' }),

  toExportPath: ({ params, toWorkspacePath }) => toWorkspacePath(params?.indexFile ?? PROGRAM_FILE),
})

/**
 * What the index of the docs pages reads of a command (spec §5.11). It is
 * what `CliCommand` gives, and not the class: that class extends a base of
 * this file.
 */
export type CliDocsMember = GeneratedValue & {
  /** `workflows instances pause`: the command with its groups, as the command line has them. */
  command: string
  /** The operation's summary, else the first line of its description. `''` when it has neither. */
  title: string
  /** Whether a list of commands leaves the command out. Its page can still be read. */
  hidden: boolean
  operation: OasOperation
  /** The command's identifier and file. */
  settings: ContentSettings<unknown>
}

/**
 * The base of the index of the docs pages: an Index of the commands, in
 * `@/cli/docs.generated.ts`. Its params are the `docs` setting, which says
 * where the docs are. A run has one setting, so it has one such Index. Its code
 * loads a command with an `import()` at run time, so its file imports no
 * member.
 */
export const CliDocsBase = toTsIndexBase<CliDocsMember, DocsSetting>({
  id: denoJson.name,

  toIdentifierName: () => DOCS_IDENTIFIER,

  toIdentifierType: () => ({ type: 'variable' }),

  toExportPath: ({ toWorkspacePath }) => toWorkspacePath(DOCS_FILE),

  importsMembers: false,
})

/** Arguments for {@link toDocsPageKey}. */
type ToDocsPageKeyArgs = {
  method: string
  /** The path template: `/cakes/{cakeId}`. */
  path: string
}

/**
 * `cakes/:cakeId/get`: the key of an operation's page on skmtc.dev (spec
 * §5.11). The rule is the hub's `toOperationPathKey`: the path, with each
 * `{name}` as `:name`, then the method in lower case. A parameter with an
 * RFC 6570 operator or a pattern, `{+parent}` or `{name=projects/*}`, keeps
 * its name only. The operation on `/` has the method alone.
 */
export const toDocsPageKey = ({ method, path }: ToDocsPageKeyArgs): string => {
  const named = path.replace(
    /\{([^}]*)\}/g,
    (_match, raw: string) => `:${raw.replace(/^[+#./;?&]/, '').split('=')[0] || 'param'}`,
  )
  // One `/` between two segments, and none at the start or the end.
  const segments = named.replace(/\/+/g, '/').replace(/^\/|\/$/g, '')
  const verb = method.toLowerCase()

  return segments === '' ? verb : `${segments}/${verb}`
}

/**
 * The base of a command. A command's identifier and file come
 * from its full name: the names of its groups, then its own. Those come from
 * its enrichment or from method and path, never from `operationId`.
 */
export const CliCommandBase = toTsOasOperationProjectionBase<EnrichmentSchema>({
  id: denoJson.name,

  // `databasesTablesListCommand`. Each variant (spec R3a) has its own full
  // name, so its own identifier and file: the variant is not in the name.
  toIdentifierName({ operation, enrichments }): string {
    const place = new CommandPlace({ operation, enrichment: enrichments.subject })

    return sanitizeIdentifier(`${place.camel}Command`)
  },

  toIdentifierType: () => ({ type: 'variable' }),

  // `@/cli/databases/tables/list.ts`: one folder for each group. The engine
  // adds the project's `settings.generatedSuffix`: `list.generated.ts`.
  toExportPath({ operation, enrichments, toWorkspacePath }): WorkspacePath {
    const place = new CommandPlace({ operation, enrichment: enrichments.subject })

    return toWorkspacePath(`${CLI_ROOT}/${place.path}.ts`)
  },
})

/**
 * The base of `DefaultPlaces`. It has no subject and no params: the document
 * has one. The engine builds it on the first insert and finds it on each
 * later one, so the enrichment defaults read the operations of the document
 * one time.
 */
export const DefaultPlacesBase = toTsParamsProjectionBase({
  id: denoJson.name,

  toIdentifierName: () => DEFAULT_PLACES_IDENTIFIER,

  toIdentifierType: () => ({ type: 'variable' }),

  toExportPath: ({ toWorkspacePath }) => toWorkspacePath(DEFAULT_PLACES_FILE),
})
