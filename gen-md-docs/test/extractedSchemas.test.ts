/**
 * Schemas that the parser extracted from the place where the document's author
 * wrote them inline. A document writes each one in that place, with no
 * definition and no link, unless it is a long enum or a cycle comes back to it.
 */
import { assert, assertEquals, assertStringIncludes } from '@std/assert'
import { StackTrail } from '@skmtc/core/StackTrail'
import { toArtifacts } from '@skmtc/core/toArtifacts'
import type { OpenAPIV3 } from 'openapi-types'
import { mdDocsEntry } from '../src/mod.ts'
import { mdTypesEntry } from '@skmtc/gen-md-types'
import { docsSystem } from './helpers/docsSystem.ts'
import { checkAll, checkAnchorLinks } from './helpers/invariants.ts'

type Schema = OpenAPIV3.SchemaObject | OpenAPIV3.ReferenceObject
type Schemas = Record<string, Schema>

const ref = (name: string): OpenAPIV3.ReferenceObject => ({ $ref: `#/components/schemas/${name}` })
const json = (schema: Schema) => ({ 'application/json': { schema } })

const run = (document: Pick<OpenAPIV3.Document, 'paths' | 'components'>) =>
  toArtifacts({
    traceId: 'gen-md-docs-extracted-schemas',
    spanId: 'run',
    startAt: Date.now(),
    document: {
      type: 'oas',
      // The fixture holds the `x-` extension the parser's input type has no field for.
      value: JSON.parse(JSON.stringify({ openapi: '3.0.3', info: { title: 'Extracted', version: '1' }, ...document }))
    },
    settings: { basePath: './src', generatedSuffix: '', parse: docsSystem },
    stackTrail: new StackTrail([]),
    silent: true,
    toGeneratorConfigMap: () => ({
      // @ts-expect-error - factory-emitted transform is monomorphic over Acc
      '@skmtc/gen-md-docs': mdDocsEntry,
      // @ts-expect-error - factory-emitted transform is monomorphic over Acc
      '@skmtc/gen-md-types': mdTypesEntry
    })
  })

/** Puts a schema of the deep closure in its place: the schema, or a `$ref` to it under a name of its own. */
type Place = (name: string, schema: OpenAPIV3.SchemaObject) => Schema

/** `POST /orders` with four levels of nested objects, an enum and a union, and `GET /products`, which reaches `Product` too. */
const toDeepClosure = (place: Place, schemas: Schemas): Pick<OpenAPIV3.Document, 'paths' | 'components'> => {
  const street = place('Street', {
    type: 'object',
    required: ['line1'],
    properties: { line1: { type: 'string', maxLength: 80 }, floor: { type: 'integer' } }
  })
  const address = place('Address', {
    type: 'object',
    description: 'Where the customer lives',
    properties: { city: { type: 'string' }, street }
  })
  const customer = place('Customer', { type: 'object', properties: { email: { type: 'string' }, address } })
  const priority = place('PriorityLevel', { type: 'string', enum: ['low', 'high'], description: 'How soon' })
  const tag = place('Tag', { type: 'string', enum: ['gift', 'fragile'], description: 'One mark' })
  const payment = place('Payment', {
    oneOf: [
      place('Card', { type: 'object', properties: { cardNumber: { type: 'string' } } }),
      place('Transfer', { type: 'object', properties: { iban: { type: 'string' } } })
    ]
  })
  const line = place('Line', { type: 'object', properties: { quantity: { type: 'integer' }, product: ref('Product') } })
  const order = place('Order', {
    type: 'object',
    required: ['customer', 'priority'],
    properties: { customer, priority, payment, tags: { type: 'array', items: tag }, lines: { type: 'array', items: line } }
  })
  const receipt = place('Receipt', { type: 'object', properties: { receiptId: { type: 'string' }, product: ref('Product') } })
  const failure = place('Failure', { type: 'object', properties: { reason: { type: 'string' } } })

  return {
    paths: {
      '/orders': {
        post: {
          requestBody: { content: json(order) },
          responses: {
            '201': { description: 'Placed', content: json(receipt) },
            '400': { description: 'Refused', content: json(failure) }
          }
        }
      },
      '/products': { get: { responses: { '200': { description: 'ok', content: json(ref('Product')) } } } }
    },
    components: {
      schemas: { ...schemas, Product: { type: 'object', properties: { sku: { type: 'string' } } } }
    }
  }
}

const inline = run(toDeepClosure((_name, schema) => schema, {})).artifacts
const orders = inline['src/docs/orders-POST.md']

/** The names and types of the components that the named form of the deep closure has. */
const namedSchemas: Record<string, OpenAPIV3.SchemaObject> = {}
const named = run(
  toDeepClosure((name, schema) => {
    namedSchemas[name] = schema

    return ref(name)
  }, namedSchemas)
).artifacts['src/docs/orders-POST.md']

/** The part of a document from `start` to `end`. */
const toPart = (markdown: string, start: string, end: string): string => {
  const [, after] = markdown.split(start)

  assert(after !== undefined, `the document has no '${start}'`)

  return after.split(end)[0].trim()
}

Deno.test('extracted schemas - only the named component has a definition, in each document that reaches it', () => {
  const definition = '### <a id="type-Product"></a>Product\n\n`object`\n- **sku** `string`'

  assertEquals(orders.split('## Referenced types\n\n')[1], definition)
  assertEquals(inline['src/docs/products-GET.md'].split('## Referenced types\n\n')[1], definition)
  assertEquals(checkAll(inline), [])
})

Deno.test('extracted schemas - the request body has its fields in its own section, four levels deep', () => {
  assertEquals(
    toPart(orders, '## Request body\n\n', '\n## '),
    [
      '`object`',
      '- **customer** `object` required',
      '  - **email** `string`',
      '  - **address** `object` — Where the customer lives',
      '    - **city** `string`',
      '    - **street** `object`',
      '      - **line1** `string` required (max length: 80)',
      '      - **floor** `integer`',
      '- **priority** `string` required (`low`, `high`) — How soon',
      '- **payment** `union`',
      '  - `object`',
      '    - **cardNumber** `string`',
      '  - `object`',
      '    - **iban** `string`',
      '- **tags** `string[]`',
      '  - `string` (`gift`, `fragile`) — One mark',
      '- **lines** `object[]`',
      '  - **quantity** `integer`',
      '  - **product** [`Product`](#type-Product)'
    ].join('\n')
  )
})

Deno.test('extracted schemas - each response has its fields under its status code', () => {
  assertEquals(
    toPart(orders, '### `201` — Placed\n\n', '\n### '),
    '`object`\n- **receiptId** `string`\n- **product** [`Product`](#type-Product)'
  )
  assertEquals(toPart(orders, '### `400` — Refused\n\n', '\n## '), '`object`\n- **reason** `string`')
})

Deno.test('extracted schemas - the field rows are those of the same schemas as named components, without the links to them', () => {
  const toFieldRows = (markdown: string): string[] =>
    [...markdown.matchAll(/^ *(- \*\*.+)$/gm)].map(match => match[1]).toSorted()
  const withoutLinks = named.replaceAll(/\[`(\w+)((?:\[\])*)`\]\(#type-\w+\)/g, (link, name, arrays) => {
    const schema = namedSchemas[name]

    return schema === undefined ? link : `\`${schema.oneOf ? 'union' : schema.type}${arrays}\``
  })

  // The named form does link to them, so the comparison is between two different documents.
  assertStringIncludes(named, '[`Street`](#type-Street)')
  assertEquals(toFieldRows(orders).length, 19)
  assertEquals(toFieldRows(orders), toFieldRows(withoutLinks))
})

Deno.test('extracted schemas - an extracted object that a field can expand to gets no page', () => {
  const key = 'CreateApiChargesBody_properties_customer'
  const { artifacts } = run({
    paths: {
      '/charges': {
        post: {
          requestBody: {
            content: json({
              type: 'object',
              properties: { customer: { type: 'object', properties: { email: { type: 'string' } } } }
            })
          },
          responses: { '200': { description: 'ok', content: json(ref('Charge')) } }
        }
      }
    },
    components: {
      schemas: {
        Charge: {
          type: 'object',
          properties: { id: { type: 'string', ...{ 'x-expansionResources': { oneOf: [ref(key)] } } } }
        }
      }
    }
  })

  assertStringIncludes(artifacts['src/docs/charges-POST.md'], '- **customer** `object`\n  - **email** `string`')
  assertEquals(Object.keys(artifacts).filter(path => path.includes('/_types/')), [])
})

/** The body of `POST /nodes` over `schemas`. */
const runNodes = (schemas: Schemas) =>
  run({
    paths: { '/nodes': { post: { requestBody: { content: json(ref('Node')) }, responses: { '204': { description: 'ok' } } } } },
    components: { schemas }
  })

Deno.test('extracted schemas - a cycle through an extracted schema ends in a link to the component that it comes back to', () => {
  const { artifacts, manifest } = runNodes({
    Node: { type: 'object', properties: { edge: { type: 'object', properties: { to: ref('Node') } } } }
  })

  assertEquals(manifest.parseIssues.filter(issue => issue.type === 'RUN_FAILED'), [])
  assertEquals(
    artifacts['src/docs/nodes-POST.md'].split('## Referenced types\n\n')[1],
    '### <a id="type-Node"></a>Node\n\n`object`\n- **edge** `object`\n  - **to** [`Node`](#type-Node)'
  )
  assertEquals(checkAnchorLinks(artifacts), [])
})

Deno.test('extracted schemas - an extracted schema that a cycle comes back to is a link with a definition', () => {
  // The document names `Node_properties_edge`, which is the name the parser gives to the inline `edge`.
  const { artifacts, manifest } = runNodes({
    Node: {
      type: 'object',
      properties: {
        edge: { type: 'object', properties: { weight: { type: 'number' }, next: ref('Node_properties_edge') } }
      }
    }
  })

  assertEquals(manifest.parseIssues.filter(issue => issue.type === 'RUN_FAILED'), [])
  assertEquals(
    artifacts['src/docs/nodes-POST.md'].split('## Referenced types\n\n')[1],
    [
      [
        '### <a id="type-Node"></a>Node\n\n`object`',
        '- **edge** `object`',
        '  - **weight** `number`',
        '  - **next** [`NodePropertiesEdge`](#type-Node_properties_edge)'
      ].join('\n'),
      // The definition is inside the schema from its first row, so `next` links back at once.
      [
        '### <a id="type-Node_properties_edge"></a>NodePropertiesEdge\n\n`object`',
        '- **weight** `number`',
        '- **next** [`NodePropertiesEdge`](#type-Node_properties_edge)'
      ].join('\n')
    ].join('\n\n')
  )
  assertEquals(checkAnchorLinks(artifacts), [])
})

Deno.test('extracted schemas - a long enum of a request body is defined after the fields of the request and of every response', () => {
  const values = Array.from({ length: 13 }, (_, index) => `c${index}`)
  const { artifacts } = run({
    paths: {
      '/pets': {
        post: {
          requestBody: {
            content: json({ type: 'object', properties: { colour: { type: 'string', enum: values }, name: { type: 'string' } } })
          },
          responses: {
            '201': { description: 'Made', content: json({ type: 'object', properties: { petId: { type: 'string' } } }) },
            '400': { description: 'Refused', content: json({ type: 'object', properties: { reason: { type: 'string' } } }) }
          }
        }
      }
    }
  })
  const [fields, definitions] = artifacts['src/docs/pets-POST.md'].split('## Referenced types\n\n')
  const key = 'CreateApiPetsBody_properties_colour'

  assertStringIncludes(fields, `- **colour** [\`CreateApiPetsBodyPropertiesColour\`](#type-${key})\n- **name** \`string\``)
  assertStringIncludes(fields, '- **petId** `string`')
  assertStringIncludes(fields, '- **reason** `string`')
  assertEquals(
    definitions,
    `### <a id="type-${key}"></a>CreateApiPetsBodyPropertiesColour\n\n\`string\` (${values.map(value => `\`${value}\``).join(', ')})`
  )
  assertEquals(checkAll(artifacts), [])
})

Deno.test('extracted schemas - the fields of a response header are below the header, and its deprecated note is on its own row', () => {
  const { artifacts } = run({
    paths: {
      '/limits': {
        get: {
          responses: {
            '200': {
              description: 'ok',
              headers: {
                'X-Limit': {
                  description: 'The limit',
                  deprecated: true,
                  schema: { type: 'object', properties: { left: { type: 'integer' } } }
                },
                'X-Trace': { schema: { type: 'string' } }
              }
            }
          }
        }
      }
    }
  })

  assertStringIncludes(
    artifacts['src/docs/limits-GET.md'],
    '- **X-Limit** `object` — The limit _(deprecated)_\n  - **left** `integer`\n- **X-Trace** `string`'
  )
})
