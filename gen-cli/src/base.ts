import type { OasOperation } from '@skmtc/core/OasOperation'
import type { ContentSettings } from '@skmtc/core/ContentSettings'
import type { GeneratedValue } from '@skmtc/core/GeneratedValue'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'
import { sanitizeIdentifier, toTsIndexBase, toTsOasOperationProjectionBase } from '@skmtc/lang-typescript'
import denoJson from '../deno.json' with { type: 'json' }
import { CliWords } from './CliWords.ts'
import { toCommandDefaults } from './CommandDefaults.ts'
import { CommandDocument } from './CommandDocument.ts'
import { CommandPlace, type ParentPath } from './CommandPlace.ts'
import type { CommandSources } from './CommandSettings.ts'
import type { EnrichmentSchema } from './enrichments.ts'
import { CLI_ROOT, PROGRAM_FILE, PROGRAM_IDENTIFIER } from './paths.ts'

/** One command: an operation, and the variant of it that the command is. */
type CommandSubject = {
  operation: OasOperation
  enrichments: EnrichmentSchema
  variant: string
}

/**
 * The two sources of the command of one variant (spec R0, R3a): its subject
 * enrichment, and what the document says about that variant.
 */
export const toCommandSources = ({ operation, enrichments, variant }: CommandSubject): CommandSources => {
  const document = new CommandDocument({ operation, extensionFields: operation.extensionFields })

  return { enrichment: enrichments.subject, document: document.variants[variant] }
}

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
 * its settings or from method and path, never from `operationId`.
 */
export const CliCommandBase = toTsOasOperationProjectionBase<EnrichmentSchema>({
  id: denoJson.name,

  // `databasesTablesListCommand`. Each variant (spec R3a) has its own full
  // name, so its own identifier and file: the variant is not in the name.
  toIdentifierName({ operation, enrichments, variant }): string {
    const place = new CommandPlace({ operation, ...toCommandSources({ operation, enrichments, variant }) })
    const words = new CliWords({
      text: place.fullName.flatMap(name => name.words).join(' ')
    })

    return sanitizeIdentifier(`${words.camel}Command`)
  },

  toIdentifierType: () => ({ type: 'variable' }),

  // `@/cli/databases/tables/list.ts`: one folder for each group. The engine
  // adds the project's `settings.generatedSuffix`: `list.generated.ts`.
  toExportPath({ operation, enrichments, variant, toWorkspacePath }): WorkspacePath {
    const place = new CommandPlace({ operation, ...toCommandSources({ operation, enrichments, variant }) })

    return toWorkspacePath(`${CLI_ROOT}/${place.fullName.map(name => name.kebab).join('/')}.ts`)
  },

  // What the document says about the command of a variant, as an enrichment (spec §4.1).
  toEnrichmentDefaults({ operation, variant }): EnrichmentSchema | undefined {
    const document = new CommandDocument({ operation, extensionFields: operation.extensionFields }).variants[variant]

    return document === undefined
      ? undefined
      : { subject: toCommandDefaults({ operation, document }), generator: undefined, stack: undefined }
  }
})
