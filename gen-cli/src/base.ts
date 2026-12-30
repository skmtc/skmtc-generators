import { withVariant } from '@skmtc/core'
import type { GeneratedValue } from '@skmtc/core/GeneratedValue'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'
import {
  sanitizeIdentifier,
  toTsIndexBase,
  toTsOasOperationProjectionBase,
  toTsParamsProjectionBase,
} from '@skmtc/lang-typescript'
import denoJson from '../deno.json' with { type: 'json' }
import type { LazyChildParams } from './CliLazyChild.ts'
import { CliWords } from './CliWords.ts'
import { toCommandDefaults } from './CommandDefaults.ts'
import { CommandDocument } from './CommandDocument.ts'
import type { CommandPlace, ParentPath } from './CommandPlace.ts'
import type { CommandSettings } from './CommandSettings.ts'
import type { EnrichmentSchema } from './enrichments.ts'
import { CLI_ROOT } from './paths.ts'

/** What the entry gives each command it inserts. */
export type CommandOptions = {
  /** Where the command sits in the tree: its groups and its name. */
  place: CommandPlace
  /** How the command behaves: the settings of the operation, or of the alias (spec R3a) it is built for. */
  settings: CommandSettings
}

/**
 * What a parent holds: a command or a subgroup in a group, or a lazy child in
 * the program. It is what a parent reads of a child, and not the three
 * classes: they extend the bases below, which this type is an argument of.
 */
export type CliChild = GeneratedValue & {
  /** The child's name on the command line. */
  cliName: string
  /** Whether the parent's help leaves the child out. It stays callable. */
  hidden: boolean
}

/**
 * The base of the program and of each group: an Index, a command that holds
 * other commands. Its params are its place in the tree, which give its
 * identifier and its index file. The entry inserts it for each command
 * under it: the first insert builds it, and each later one finds it.
 */
export const CliParentBase = toTsIndexBase<CliChild, ParentPath>({
  id: denoJson.name,

  toIdentifierName: ({ params }) => params.identifier,

  toIdentifierType: () => ({ type: 'variable' }),

  toExportPath: ({ params, toWorkspacePath }) => toWorkspacePath(params.indexFile),
})

/**
 * The base of a top-level child as the program holds it (spec R42). It has
 * no file: the program writes it in place. Its name is the identifier of the
 * child, so a group and a command with one name on the command line are two
 * members, and the program reports the clash (spec R6).
 */
export const CliLazyChildBase = toTsParamsProjectionBase<LazyChildParams>({
  id: denoJson.name,

  toIdentifierName: ({ params }) => params.identifier,

  toIdentifierType: () => ({ type: 'variable' }),
})

/**
 * The base of a command. A command's identifier and file come
 * from its full name: the names of its groups, then its own. Those come from
 * its settings or from method and path, never from `operationId`.
 */
export const CliCommandBase = toTsOasOperationProjectionBase<EnrichmentSchema, CommandOptions>({
  id: denoJson.name,

  // `databasesTablesListCommand`. An alias (spec R3a) has its own full name, so its own identifier and file.
  toIdentifierName({ variant, options: { place } }): string {
    const words = new CliWords({
      text: place.fullName.flatMap(name => name.words).join(' ')
    })

    return withVariant(sanitizeIdentifier(`${words.camel}Command`), variant)
  },

  toIdentifierType: () => ({ type: 'variable' }),

  // `@/cli/databases/tables/list.ts`: one folder for each group. The engine
  // adds the project's `settings.generatedSuffix`: `list.generated.ts`.
  toExportPath({ options: { place }, toWorkspacePath }): WorkspacePath {
    return toWorkspacePath(`${CLI_ROOT}/${place.fullName.map(name => name.kebab).join('/')}.ts`)
  },

  // What the document says about the command, as an enrichment (spec §4.1).
  toEnrichmentDefaults({ operation }): EnrichmentSchema {
    const document = new CommandDocument({ operation, extensionFields: operation.extensionFields })
    const subject = toCommandDefaults({ operation, document })

    return { subject, generator: undefined, stack: undefined }
  }
})
