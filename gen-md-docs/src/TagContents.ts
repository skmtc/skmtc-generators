import type { IndexConstructorArgs } from '@skmtc/core/toIndexBase'
import { toMdIndexBase } from '@skmtc/gen-md-types'
import type { TagEntry } from './ContentsEntry.ts'
import { TagHeader } from './snippets/DocsContents.ts'
import { type TagParams, toTagName } from './toContentsEntry.ts'
import denoJson from '../deno.json' with { type: 'json' }

const TagContentsBase = toMdIndexBase<TagEntry, TagParams>({
  id: denoJson.name,
  // Named by the folder, as its file is, so two tags that share a folder
  // (`Pets` and `pets`) share one page.
  toIdentifierName: ({ params }) => params.folder,
  toIdentifierType: () => ({ type: 'document' }),
  toExportPath: ({ params, toWorkspacePath }) => toWorkspacePath(`@/docs/${params.folder}/index.md`)
})

/**
 * A tag's contents page (`docs/<tag>/index.md`) — its description and its
 * operations, linked within the folder.
 *
 * An Index: each operation of the tag adds a `TagEntry`, which renders its
 * link.
 */
export class TagContents extends TagContentsBase {
  header: TagHeader

  constructor(args: IndexConstructorArgs<TagParams>) {
    super(args)

    const { context } = this
    // The first tag of the document in the folder names the page.
    const tagName = toTagName(context, args.params.folder)
    const tag = context.document.value.toTag(tagName)

    this.header = new TagHeader({
      context,
      tag: tagName,
      description: tag.map(({ description }) => description),
      externalDocs: tag.map(({ externalDocs }) => externalDocs)
    })
  }

  override toString(): string {
    return `${this.header}\n\n${this.definitions.join('\n')}`
  }
}
