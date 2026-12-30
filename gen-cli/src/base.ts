import { withVariant } from '@skmtc/core'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'
import { sanitizeIdentifier, toTsOasOperationProjectionBase, toTsParamsProjectionBase } from '@skmtc/lang-typescript'
import denoJson from '../deno.json' with { type: 'json' }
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
 * The base of the program and of each group: a command that holds other
 * commands. Its params are its place in the tree, which give its identifier
 * and its index file. The first child inserts it, and each later child finds it.
 */
export const CliParentBase = toTsParamsProjectionBase<ParentPath>({
  id: denoJson.name,

  toIdentifierName: ({ params }) => params.identifier,

  toIdentifierType: () => ({ type: 'variable' }),

  toExportPath: ({ params, toWorkspacePath }) => toWorkspacePath(params.indexFile),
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
