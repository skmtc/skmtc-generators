import type { IndexConstructorArgs } from '@skmtc/core/toIndexBase'
import { toMdIndexBase } from '@skmtc/gen-md-types'
import type { TopEntry } from './ContentsEntry.ts'
import { OperationCount } from './snippets/DocsContents.ts'
import { type TagParams, toTagName } from './toContentsEntry.ts'
import { TagContents } from './TagContents.ts'
import denoJson from '../deno.json' with { type: 'json' }

// It has no file of its own: the entry inserts it into the top contents page.
const TagGroupBase = toMdIndexBase<TopEntry, TagParams>({
  id: denoJson.name,
  toIdentifierName: ({ params }) => params.folder,
  toIdentifierType: () => ({ type: 'section' })
})

/**
 * One tag's line in the top contents page:
 * `- [pets](pets/index.md) — 2 operations`.
 *
 * An Index inside {@link TopContents}: each operation of the tag adds an
 * entry, which the line counts and does not render.
 */
export class TagGroup extends TagGroupBase {
  tag: string
  href: string
  count: OperationCount

  constructor(args: IndexConstructorArgs<TagParams>) {
    super(args)

    const { context } = this
    const { params } = args

    this.tag = toTagName(context, params.folder)
    // The tag's contents page as the engine places it, generated suffix included.
    this.href = context
      .toParamsContentSettings({ projection: TagContents, params })
      .exportPath.replace('@/docs/', '')
    this.count = new OperationCount({ context, definitions: this.definitions })
  }

  override toString(): string {
    return `- [${this.tag}](${this.href}) — ${this.count}`
  }
}
