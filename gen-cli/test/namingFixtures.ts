/**
 * Body models with awkward refNames, for the names that gen-zod and
 * gen-typescript give them. Each model is a union that holds a list
 * of itself, with no object property on the way, so it renders `z.lazy` and
 * gets both a zod schema and gen-typescript's type for the `z.ZodType<…>`
 * annotation.
 */
import type { OpenAPIV3 } from 'openapi-types'
import { toDocumentObject } from './support.ts'

/** A JSON pointer to the component schema `refName`. */
const pointer = (refName: string): string =>
  `#/components/schemas/${refName.replaceAll('~', '~0').replaceAll('/', '~1')}`

const toNamingDocument = (refNames: string[], name: string): OpenAPIV3.Document =>
  toDocumentObject({
    openapi: '3.0.3',
    info: { title: 'Naming', version: '1' },
    paths: Object.fromEntries(refNames.map((refName, index) => [`/models/m${index}`, {
      post: {
        summary: `Create ${refName}`,
        requestBody: { required: true, content: { 'application/json': { schema: { $ref: pointer(refName) } } } },
        responses: { '200': { description: 'OK' } },
      },
    }])),
    components: {
      schemas: Object.fromEntries(refNames.map((refName) => [refName, {
        oneOf: [
          { type: 'object', properties: { label: { type: 'string' } } },
          { type: 'array', items: { $ref: pointer(refName) } },
        ],
      }])),
    },
  }, name)

/** The refNames of the document. */
const refNames = [
  // A name cannot start with a digit.
  '2fa',
  '_user',
  // A reserved word.
  'class',
  // Both in Cloudflare's document: camelCase gives them one name, and the engine gives the second a counter.
  'stream_watermarkAtUpload',
  'stream_watermark_at_upload',
  // Outside what OpenAPI allows in a component name, but found in documents.
  'Pet<T>',
  'with:colon',
  'Foo Bar',
  'größe',
]

export const namingDocument = toNamingDocument(refNames, 'namingDocument')
