import { toJsonContent } from '@skmtc/core/jsonMediaType'
import type { OasMediaType } from '@skmtc/core/OasMediaType'
import { Maybe } from '@skmtc/core/Nothing'
import type { OasRef } from '@skmtc/core/OasRef'

type Content = {
  /** The media types worth listing: none for no content, or for the plain single `application/json`. */
  listedMediaTypes: string[]
  schema: Maybe<OasRef<'schema'>>
}

/**
 * The media types a request body, response or parameter offers, plus a
 * representative schema — the one `toJsonContent` picks (`application/json`,
 * else the first JSON-like type, else a JSON-shaped `*\/*`), else the first
 * media type's. Surfacing the media type tells an agent what to send or accept
 * (form uploads, binary, custom types); the schema still renders once (rare
 * per-media-type schema divergence is not expanded).
 */
export const toContent = (content: Readonly<Record<string, OasMediaType>>): Content => {
  const mediaTypes = Object.keys(content)
  const [first] = mediaTypes
  const jsonSchema = toJsonContent(content).map(({ schema }) => schema)
  const firstSchema = Maybe.fromUndefined(Object.values(content)[0]).map(({ schema }) => schema)
  const plainJson = mediaTypes.length === 1 && first === 'application/json'

  return { listedMediaTypes: plainJson ? [] : mediaTypes, schema: jsonSchema.or(firstSchema) }
}
