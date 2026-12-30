import { MarkdownFile } from '@skmtc/core/MarkdownFile'
import { toOasOperationEntry } from '@skmtc/core/toOasOperationEntry'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { OasOperation } from '@skmtc/core/OasOperation'
import { OperationDoc } from './snippets/OperationDoc.ts'
import { mdTypesProjections, toMdParamsProjectionBase } from '@skmtc/gen-md-types'
import { toDocumentPath } from './paths.ts'
import { Catalog } from './snippets/DocsContents.ts'
import { TopEntry, TagEntry } from './ContentsEntry.ts'
import { TagContents } from './TagContents.ts'
import { TagGroup } from './TagGroup.ts'
import { TopContents } from './TopContents.ts'
import { toContentsEntry, toTagFolder } from './toContentsEntry.ts'
import { toEnrichmentSchema, type EnrichmentSchema } from './enrichments.ts'
import denoJson from '../deno.json' with { type: 'json' }

// The file of the machine catalog. The catalog is written as the content
// of the file, so this projection is never inserted: it gives the path.
const CatalogFileBase = toMdParamsProjectionBase({
  id: denoJson.name,
  toIdentifierName: () => 'catalog',
  toIdentifierType: () => ({ type: 'document' }),
  toExportPath: ({ toWorkspacePath }) => toWorkspacePath('@/docs/index.json', { suffix: false })
})

class CatalogFile extends CatalogFileBase {}

/**
 * The gen-md-docs operation entry. Every operation is documentable (no
 * `isSupported` gate): the transform renders each operation as a self-contained
 * Markdown document and adds it to the contents pages — the top-level tag
 * directory (`docs/index.md`) and its tag's page (`docs/<tag>/index.md`) — and
 * to the machine catalog (`docs/index.json`).
 *
 * The contents pages are Indexes: the transform inserts a page, and then
 * the entry of the operation into it.
 */
export const mdDocsEntry = toOasOperationEntry<EnrichmentSchema>({
  id: denoJson.name,
  toEnrichmentSchema,
  // Every projection the generator inserts for a subject. A contents entry
  // has no file of its own: its file is the page it is inserted into. The
  // document and its type sections take their path from an option that
  // `transform` passes on the insert. Core cannot ask for either before the
  // run, so those files stay to the end. The type sections and the object
  // pages are projections of `@skmtc/gen-md-types`.
  projections: [OperationDoc, TopEntry, TagEntry, ...mdTypesProjections],
  transform: ({ context, operation, variant }) => {
    const document = context.insert({
      projection: OperationDoc,
      operation,
      variant,
      options: { documentPath: toDocumentPath({ context, operation }) }
    })

    // The engine's path for the document, so the contents links follow the
    // project's `generatedSuffix`.
    const documentPath = document.toExportPath()

    const top = context.insert({ projection: TopContents })
    const folder = toTagFolder(operation)

    // A tagged operation counts in the group of its tag. An untagged one is listed itself.
    if (folder === '') {
      top.toValue().insert({ projection: TopEntry, operation, variant, options: { documentPath } })
    } else {
      top
        .toValue()
        .insert({ projection: TagGroup, params: { folder } })
        .toValue()
        .insert({ projection: TopEntry, operation, variant, options: { documentPath } })
    }

    addToCatalog({ context, operation, documentPath })

    if (folder !== '') {
      context
        .insert({ projection: TagContents, params: { folder } })
        .toValue()
        .insert({ projection: TagEntry, operation, variant, options: { documentPath } })
    }
  }
})

export default mdDocsEntry

type AddToCatalogArgs = {
  context: GenerateContextType
  operation: OasOperation
  documentPath: string
}

/** Add the operation to the JSON catalog. A JSON file holds no Index, so the catalog stays an accumulator. */
const addToCatalog = ({ context, operation, documentPath }: AddToCatalogArgs): void => {
  const catalogPath = context.toParamsContentSettings({ projection: CatalogFile }).exportPath
  const existing = context.getFile(catalogPath)

  if (existing instanceof MarkdownFile && existing.content instanceof Catalog) {
    existing.content.add(toContentsEntry(operation, documentPath))

    return
  }

  const { info, servers } = context.document.value
  const catalog = new Catalog({
    context,
    title: info.title,
    servers: servers.map(({ url, description }) => ({ url, description }))
  })

  catalog.add(toContentsEntry(operation, documentPath))
  context.registerMarkdown({ destinationPath: catalogPath, markdown: catalog })
}
