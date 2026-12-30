import type { GenerateContextType } from '@skmtc/core/generate'
import type { OasOperation } from '@skmtc/core/OasOperation'
import type { ContentsEntry } from './snippets/DocsContents.ts'
import { toKebabCase } from './paths.ts'

/** The folder of an operation's primary tag, or '' when it has none. */
export const toTagFolder = (operation: OasOperation): string => {
  const tag = operation.tags[0]

  return tag ? toKebabCase(tag) : ''
}

/** What says which tag page or tag group it is: the folder of the tag. */
export type TagParams = {
  /** The folder of the tag: `pets`. Two tags that share a folder share a page. */
  folder: string
}

/**
 * The tag that names a folder: the tag of the first operation of the
 * document in that folder. Two tags can share a folder (`Pets` and `pets`).
 */
export const toTagName = (context: GenerateContextType, folder: string): string => {
  const { operations } = context.document.value

  return operations.find(operation => toTagFolder(operation) === folder)?.tags[0] ?? folder
}

/** What a contents page and the catalog say about one operation, from its document's path. */
export const toContentsEntry = (operation: OasOperation, documentPath: string): ContentsEntry => {
  const link = documentPath.replace('@/docs/', '')
  const slash = link.lastIndexOf('/')
  const { operationId } = operation

  return {
    tags: operation.tags,
    tagFolder: toTagFolder(operation),
    file: slash >= 0 ? link.slice(slash + 1) : link,
    link,
    title: operation.summary
      .or(operationId)
      .valueOr(`${operation.method.toUpperCase()} ${operation.path}`),
    method: operation.method.toUpperCase(),
    path: operation.path,
    operationId
  }
}
