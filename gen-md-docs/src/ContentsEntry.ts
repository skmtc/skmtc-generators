import { toOasOperationProjectionBase } from '@skmtc/core/toOasOperationProjectionBase'
import type { IdentifierType } from '@skmtc/core/IdentifierType'
import type { OasOperationProjectionConstructorArgs } from '@skmtc/core/oasOperationTypes'
import { MdSnippet } from '@skmtc/gen-md-types'
import type { EnrichmentSchema } from './enrichments.ts'
import { OperationLink } from './snippets/DocsContents.ts'
import { toContentsEntry } from './toContentsEntry.ts'
import denoJson from '../deno.json' with { type: 'json' }

/** The options an entry is inserted with: its operation document's path, as the engine placed it. */
export type ContentsEntryOptions = {
  documentPath: string
}

const toEntryName = ({ operation }: { operation: { method: string; path: string } }) =>
  `${operation.method.toUpperCase()} ${operation.path}`

const TopEntryBase = toOasOperationProjectionBase<EnrichmentSchema, IdentifierType, ContentsEntryOptions>(
  MdSnippet,
  {
    id: denoJson.name,
    toIdentifierName: toEntryName,
    // It has no file of its own. The entry inserts it into the group of
    // its tag, or into the top contents page when it has no tag.
    toIdentifierType: (): IdentifierType => ({ type: 'entry' })
  }
)

/** One operation in the top contents page, linked from the docs root. */
export class TopEntry extends TopEntryBase {
  link: OperationLink

  constructor(args: OasOperationProjectionConstructorArgs<EnrichmentSchema, ContentsEntryOptions>) {
    super(args)

    const entry = toContentsEntry(this.operation, this.options.documentPath)

    this.link = new OperationLink({ context: this.context, entry, href: entry.link })
  }

  override toString(): string {
    return `${this.link}`
  }
}

const TagEntryBase = toOasOperationProjectionBase<EnrichmentSchema, IdentifierType, ContentsEntryOptions>(
  MdSnippet,
  {
    id: denoJson.name,
    toIdentifierName: toEntryName,
    // It has no file of its own. The entry inserts it into the page of its tag.
    toIdentifierType: (): IdentifierType => ({ type: 'entry' })
  }
)

/** One operation in its tag's contents page, linked within the folder. */
export class TagEntry extends TagEntryBase {
  link: OperationLink

  constructor(args: OasOperationProjectionConstructorArgs<EnrichmentSchema, ContentsEntryOptions>) {
    super(args)

    const entry = toContentsEntry(this.operation, this.options.documentPath)

    this.link = new OperationLink({ context: this.context, entry, href: entry.file })
  }

  override toString(): string {
    return `${this.link}`
  }
}
