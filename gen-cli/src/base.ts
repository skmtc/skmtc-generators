import type { ContentSettings } from '@skmtc/core/ContentSettings'
import { nothing } from '@skmtc/core/Nothing'
import type { GeneratedValue } from '@skmtc/core/GeneratedValue'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'
import { sanitizeIdentifier, toTsIndexBase, toTsOasOperationProjectionBase } from '@skmtc/lang-typescript'
import denoJson from '../deno.json' with { type: 'json' }
import { CommandDefaults } from './CommandDefaults.ts'
import { CommandDocument } from './CommandDocument.ts'
import { CommandPlace, type ParentPath } from './CommandPlace.ts'
import type { EnrichmentSchema } from './enrichments.ts'
import { CLI_ROOT, PROGRAM_FILE, PROGRAM_IDENTIFIER } from './paths.ts'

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

/** `<database-id>`: the name of a positional, as the help of a command and a message about it have it. */
export const toPlaceholder = (name: string): string => `<${name}>`

/** Arguments for {@link toIgnoredProblem}. */
type ToIgnoredProblemArgs = {
  /** The key of the document. */
  key: string
  /** What is wrong with its value. */
  message: string
}

/** The sentence for a key of the document whose value is left out. The run logs it as a warning. */
export const toIgnoredProblem = ({ key, message }: ToIgnoredProblemArgs): string => `${key} is ignored: ${message}`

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

  // What the document says about the command of a variant, as an enrichment
  // (spec §4.1). It is the one place that reads the keys of an operation: a
  // run reads the config only.
  toEnrichmentDefaults({ operation, context, variant }): EnrichmentSchema | undefined {
    const document = new CommandDocument({ operation, extensionFields: operation.extensionFields }).variants[variant]

    if (document === undefined) {
      return undefined
    }

    const defaults = new CommandDefaults({ operation, document })

    defaults.problems.forEach((problem) => context.logger.warn(problem))

    return { subject: defaults.subject, generator: nothing, stack: undefined }
  }
})
