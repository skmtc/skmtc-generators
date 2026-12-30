import { normalizeWorkspacePath } from '@skmtc/core/normalizeWorkspacePath'
import { assert, assertEquals, assertExists, assertThrows } from '@std/assert'
import { OasArray } from '@skmtc/core/OasArray'
import { OasIntersection } from '@skmtc/core/OasIntersection'
import { OasNumber } from '@skmtc/core/OasNumber'
import { OasObject } from '@skmtc/core/OasObject'
import { OasString } from '@skmtc/core/OasString'
import { OasUnion } from '@skmtc/core/OasUnion'
import { Schema, toSiteTypeInfo } from '../../src/snippets/Schema.ts'
import { DocumentSchema } from '../../src/snippets/DocumentSchema.ts'
import { Placement } from '../../src/Placement.ts'
import { MdFile } from '../../src/lang/MdFile.ts'
import { toGenerateContext } from '../helpers/toGenerateContext.ts'
import { toParsedDocument } from '../helpers/toParsedDocument.ts'
import { docsSystem } from '../helpers/docsSystem.ts'
import { nothing, Present } from '@skmtc/core/Nothing'
import type { OpenAPIV3 } from 'openapi-types'
import { fillers } from '@skmtc/core/testing'

/** The document the snippets are written in, suffixed as the engine names a projection's file. */
const DOC = normalizeWorkspacePath('@/docs/test.generated.md')

Deno.test('Schema - renders a named scalar with its description', () => {
  const snippet = new Schema({
    context: toGenerateContext(),
    name: new Present('id'),
    schema: new OasString({ ...fillers.OasString, description: new Present('The pet identifier') }),
    required: true,
    description: nothing,
    note: nothing
  })

  assertEquals(snippet.toString(), '**id** `string` required — The pet identifier')
})

Deno.test('Schema - renders the format modifier from the schema', () => {
  const snippet = new Schema({
    context: toGenerateContext(),
    name: new Present('createdAt'),
    schema: new OasString({ ...fillers.OasString, format: new Present('date-time') }),
    required: true,
    description: nothing,
    note: nothing
  })

  assertEquals(snippet.toString(), '**createdAt** `string` date-time required')
})

Deno.test('Schema - renders enum values and omits required when optional', () => {
  const snippet = new Schema({
    context: toGenerateContext(),
    name: new Present('status'),
    schema: new OasString({ ...fillers.OasString, enums: new Present(['active', 'inactive']) }),
    required: false,
    description: nothing,
    note: nothing
  })

  assertEquals(snippet.toString(), '**status** `string` (`active`, `inactive`)')
})

Deno.test('Schema - drops the bold name for a root schema', () => {
  const snippet = new Schema({
    context: toGenerateContext(),
    name: nothing,
    schema: new OasString(fillers.OasString),
    required: true,
    description: nothing,
    note: nothing
  })

  assertEquals(snippet.toString(), '`string` required')
})

Deno.test('Schema - renders object properties as a nested bullet list', () => {
  const snippet = new Schema({
    context: toGenerateContext(),
    name: nothing,
    schema: new OasObject({
      ...fillers.OasObject, properties: { id: new OasString(fillers.OasString), name: new OasString(fillers.OasString) },
      required: ['id']
    }),
    required: false,
    description: nothing,
    note: nothing
  })

  assertEquals(snippet.toString(), '`object`\n- **id** `string` required\n- **name** `string`')
})

/** Writes the `$ref` body of `POST /pets` in a document and returns the sections of its types. */
const toPetSections = (pet: OpenAPIV3.SchemaObject) => {
  const parsed = toParsedDocument({
    openapi: '3.0.0',
    info: { title: 'Test', version: '1.0.0' },
    paths: {
      '/pets': {
        post: {
          requestBody: { content: { 'application/json': { schema: { $ref: '#/components/schemas/Pet' } } } },
          responses: { '200': { description: 'ok' } }
        }
      }
    },
    components: { schemas: { Pet: pet } }
  })

  assert(parsed.type === 'oas')

  const bodyRef = parsed.value.operations[0].toRequestBody(({ schema }) => schema)
  assert(Present.is(bodyRef))

  const context = toGenerateContext({ oasDocument: parsed })
  const body = new Schema({ context, name: nothing, schema: bodyRef.inner, required: false, description: nothing, note: nothing })

  new DocumentSchema({ context, schema: body, documentPath: DOC })
  const file = context.getFile(DOC)
  assert(file instanceof MdFile)

  return file.index.sections
}

Deno.test('Schema - an inline nested object has its rows below its property, and no section', () => {
  // The parser makes the inline object a component, so the property has a $ref to an extracted schema.
  const sections = toPetSections({
    type: 'object',
    properties: { owner: { type: 'object', properties: { name: { type: 'string' } } } }
  })

  assertEquals([...sections.keys()], ['Pet'])
  assertEquals(
    `${sections.get('Pet')}`,
    '### <a id="type-Pet"></a>Pet\n\n`object`\n- **owner** `object`\n  - **name** `string`'
  )
})

Deno.test('Schema - renders an array of scalars as a leaf', () => {
  const snippet = new Schema({
    context: toGenerateContext(),
    name: new Present('tags'),
    schema: new OasArray({ ...fillers.OasArray, items: new OasString(fillers.OasString) }),
    required: false,
    description: nothing,
    note: nothing
  })

  assertEquals(snippet.toString(), '**tags** `string[]`')
})

Deno.test('Schema - an array of inline objects has the rows of its items below it, and no section', () => {
  // The parser makes the inline item object a component, so the items are a $ref to an extracted schema.
  const sections = toPetSections({
    type: 'object',
    properties: { addresses: { type: 'array', items: { type: 'object', properties: { city: { type: 'string' } } } } }
  })

  assertEquals([...sections.keys()], ['Pet'])
  assertEquals(
    `${sections.get('Pet')}`,
    '### <a id="type-Pet"></a>Pet\n\n`object`\n- **addresses** `object[]`\n  - **city** `string`'
  )
})

Deno.test('Schema - the later paragraphs of a description stay in the bullet of their row, so the nested rows keep their parent', () => {
  const sections = toPetSections({
    type: 'object',
    description: 'A pet.\n\nOf the shop.',
    properties: {
      owner: {
        type: 'object',
        description: 'Who owns it.\n\nOne person.',
        properties: { city: { type: 'string', description: 'Where.\n\nIn capitals.' } }
      }
    }
  })

  assertEquals(
    `${sections.get('Pet')}`,
    [
      '### <a id="type-Pet"></a>Pet\n',
      '`object` — A pet.\n\nOf the shop.',
      '- **owner** `object` — Who owns it.\n\n  One person.',
      '  - **city** `string` — Where.\n\n    In capitals.'
    ].join('\n')
  )
})

Deno.test('Schema - an array of inline enums, at any depth, has a row for the allowed values of its items', () => {
  const sections = toPetSections({
    type: 'object',
    properties: {
      grid: { type: 'array', minItems: 1, items: { type: 'array', items: { type: 'string', enum: ['x', 'o'], description: 'A mark' } } }
    }
  })

  assertEquals(
    `${sections.get('Pet')}`,
    '### <a id="type-Pet"></a>Pet\n\n`object`\n- **grid** `string[][]` (min items: 1)\n  - `string` (`x`, `o`) — A mark'
  )
})

/** The values `c01`, `c02` and so on. */
const toValues = (length: number): string[] =>
  Array.from({ length }, (_, index) => `c${String(index + 1).padStart(2, '0')}`)

/** Values as a row or a definition shows them. */
const toShown = (values: unknown[]): string => `(${values.map(value => `\`${value}\``).join(', ')})`

Deno.test('Schema - a long enum under an array that two properties use has two links and two definitions, and no values in the rows', () => {
  const items: OpenAPIV3.SchemaObject = { type: 'string', enum: toValues(13), description: 'One colour' }
  const sections = toPetSections({
    type: 'object',
    properties: {
      allowed: { type: 'array', minItems: 1, items, description: 'Colours to allow' },
      blocked: { type: 'array', items, description: 'Colours to block' }
    }
  })

  assertEquals([...sections.keys()].toSorted(), ['Pet', 'Pet_properties_allowed_items', 'Pet_properties_blocked_items'])
  assertEquals(
    `${sections.get('Pet')}`,
    [
      '### <a id="type-Pet"></a>Pet\n\n`object`',
      '- **allowed** [`PetPropertiesAllowedItems[]`](#type-Pet_properties_allowed_items) (min items: 1) — Colours to allow',
      '- **blocked** [`PetPropertiesBlockedItems[]`](#type-Pet_properties_blocked_items) — Colours to block'
    ].join('\n')
  )
  assertEquals(
    `${sections.get('Pet_properties_allowed_items')}`,
    `### <a id="type-Pet_properties_allowed_items"></a>PetPropertiesAllowedItems\n\n\`string\` ${toShown(toValues(13))} — One colour`
  )
  assertEquals(
    `${sections.get('Pet_properties_blocked_items')}`,
    `### <a id="type-Pet_properties_blocked_items"></a>PetPropertiesBlockedItems\n\n\`string\` ${toShown(toValues(13))} — One colour`
  )
})

Deno.test('Schema - a long enum property, of each type that has one, is a link to a definition with its values', () => {
  const numbers = Array.from({ length: 13 }, (_, index) => index)
  const sections = toPetSections({
    type: 'object',
    required: ['colour'],
    properties: {
      colour: { type: 'string', enum: toValues(13), description: 'The main colour' },
      size: { type: 'integer', enum: numbers },
      weight: { type: 'number', enum: numbers }
    }
  })

  assertEquals(
    `${sections.get('Pet')}`,
    [
      '### <a id="type-Pet"></a>Pet\n\n`object`',
      '- **colour** [`PetPropertiesColour`](#type-Pet_properties_colour) required — The main colour',
      '- **size** [`PetPropertiesSize`](#type-Pet_properties_size)',
      '- **weight** [`PetPropertiesWeight`](#type-Pet_properties_weight)'
    ].join('\n')
  )
  assertEquals(
    ['colour', 'size', 'weight'].map(name => `${sections.get(`Pet_properties_${name}`)}`.split('\n\n')[1]),
    [`\`string\` ${toShown(toValues(13))} — The main colour`, `\`integer\` ${toShown(numbers)}`, `\`number\` ${toShown(numbers)}`]
  )
})

Deno.test('Schema - an enum with 12 values is written in place, under an array and as a property', () => {
  const values = toValues(12)
  const sections = toPetSections({
    type: 'object',
    properties: {
      allowed: { type: 'array', items: { type: 'string', enum: values, description: 'One colour' } },
      colour: { type: 'string', enum: values, description: 'The main colour' }
    }
  })

  assertEquals([...sections.keys()], ['Pet'])
  assertEquals(
    `${sections.get('Pet')}`,
    [
      '### <a id="type-Pet"></a>Pet\n\n`object`',
      '- **allowed** `string[]`',
      `  - \`string\` ${toShown(values)} — One colour`,
      `- **colour** \`string\` ${toShown(values)} — The main colour`
    ].join('\n')
  )
})

/** The row of a property that is a `$ref` to the component `Colour`, and the content of the definition of `Colour`. */
const toColourRow = (colour: OpenAPIV3.SchemaObject, siblings: { enum?: string[] } = {}) => {
  const parsed = toParsedDocument({
    openapi: '3.1.0',
    info: { title: 'Test', version: '1.0.0' },
    paths: {},
    components: {
      schemas: {
        Colour: colour,
        Pet: { type: 'object', properties: { colour: { $ref: '#/components/schemas/Colour', ...siblings } } }
      }
    }
  })

  assert(parsed.type === 'oas')

  const [, pet] = Object.entries(parsed.value.components.schemas).find(([name]) => name === 'Pet') ?? []
  assertExists(pet)

  const context = toGenerateContext({ oasDocument: parsed })
  const schema = new Schema({ context, name: nothing, schema: pet, required: false, description: nothing, note: nothing })

  new DocumentSchema({ context, schema, documentPath: DOC })
  const file = context.getFile(DOC)
  assert(file instanceof MdFile)

  return {
    row: `${schema}`.split('\n')[1],
    definition: `${file.index.sections.get('Colour')}`.split('\n\n')[1]
  }
}

Deno.test('Schema - a row that links to a named component shows the values of an enum with 12, and leaves 13 to the definition', () => {
  assertEquals(toColourRow({ type: 'string', enum: toValues(12) }), {
    row: `- **colour** [\`Colour\`](#type-Colour) ${toShown(toValues(12))}`,
    definition: `\`string\` ${toShown(toValues(12))}`
  })
  assertEquals(toColourRow({ type: 'string', enum: toValues(13), default: 'c01' }), {
    row: '- **colour** [`Colour`](#type-Colour) (default: `c01`)',
    definition: `\`string\` ${toShown(toValues(13))} (default: \`c01\`)`
  })
})

Deno.test('Schema - a $ref with an enum next to it shows those values, which the definition does not have', () => {
  assertEquals(toColourRow({ type: 'string', enum: toValues(14) }, { enum: toValues(13) }), {
    row: `- **colour** [\`Colour\`](#type-Colour) ${toShown(toValues(13))}`,
    definition: `\`string\` ${toShown(toValues(14))}`
  })
})

Deno.test('Schema - an array with a long enum of its own keeps those values on its row, over items that link to theirs', () => {
  const rows = toValues(13).map(value => [value])
  const sections = toPetSections({
    type: 'object',
    properties: { grid: { type: 'array', enum: rows, items: { type: 'string', enum: toValues(13) } } }
  })

  assertEquals(
    `${sections.get('Pet')}`.split('\n').at(-1),
    `- **grid** [\`PetPropertiesGridItems[]\`](#type-Pet_properties_grid_items) ${toShown(rows.map(row => JSON.stringify(row)))}`
  )
})

Deno.test('Schema - renders union members as bullets', () => {
  const snippet = new Schema({
    context: toGenerateContext(),
    name: nothing,
    schema: new OasUnion({ ...fillers.OasUnion, members: [new OasString(fillers.OasString), new OasNumber(fillers.OasNumber)] }),
    required: false,
    description: nothing,
    note: nothing
  })

  assertEquals(snippet.toString(), '`union`\n- `string`\n- `number`')
})

Deno.test('Schema - renders intersection members as bullets', () => {
  const snippet = new Schema({
    context: toGenerateContext(),
    name: nothing,
    schema: new OasIntersection({
      ...fillers.OasIntersection, members: [
        new OasObject({ ...fillers.OasObject, properties: { kind: new OasString(fillers.OasString) }, required: ['kind'] }),
        new OasObject({ ...fillers.OasObject, properties: { name: new OasString(fillers.OasString) } })
      ],
      nullable: true
    }),
    required: false,
    description: nothing,
    note: nothing
  })

  assertEquals(
    snippet.toString(),
    '`intersection` nullable\n- `object`\n  - **kind** `string` required\n- `object`\n  - **name** `string`'
  )
})

Deno.test('Schema - renders string length, pattern and default constraints', () => {
  const snippet = new Schema({
    context: toGenerateContext(),
    name: new Present('username'),
    schema: new OasString({ ...fillers.OasString, minLength: new Present(3), maxLength: new Present(20), pattern: new Present('^[a-z]+$'), default: new Present('guest') }),
    required: true,
    description: nothing,
    note: nothing
  })

  assertEquals(
    snippet.toString(),
    '**username** `string` required (min length: 3, max length: 20, pattern: `^[a-z]+$`, default: `guest`)'
  )
})

Deno.test('Schema - renders numeric range with read-only and deprecated flags', () => {
  const snippet = new Schema({
    context: toGenerateContext(),
    name: new Present('age'),
    schema: new OasNumber({ ...fillers.OasNumber, minimum: new Present(0), maximum: new Present(120), readOnly: true, deprecated: true }),
    required: false,
    description: nothing,
    note: nothing
  })

  assertEquals(snippet.toString(), '**age** `number` deprecated read-only (minimum: 0, maximum: 120)')
})

Deno.test('Schema - a $ref that names nothing renders its name, marked unresolved, with no definition', () => {
  // The docs list every ref kind in `danglingRefs`, so the parser keeps the operation.
  const parsed = toParsedDocument({
    openapi: '3.0.0',
    info: { title: 'Test', version: '1.0.0' },
    paths: {
      '/x': {
        post: {
          requestBody: {
            content: { 'application/json': { schema: { $ref: '#/components/schemas/Missing' } } }
          },
          responses: { '200': { description: 'ok' } }
        }
      }
    }
  }, { system: docsSystem })

  assert(parsed.type === 'oas')

  const bodyRef = parsed.value.operations[0].toRequestBody(({ schema }) => schema)
  assert(Present.is(bodyRef))

  const context = toGenerateContext({ oasDocument: parsed })

  // No crash: the dangling ref renders its name, marked, with no anchor link.
  const body = new Schema({ context, name: nothing, schema: bodyRef.inner, required: false, description: nothing, note: nothing })
  assertEquals(body.toString(), '`Missing` (unresolved $ref)')
  assertEquals(body.links, [])

  // And written in a document, it inserts nothing, so no broken definition is written.
  new DocumentSchema({ context, schema: body, documentPath: DOC })
  assertEquals(context.getFile(DOC), undefined)
})

Deno.test('Schema - renders a $ref by name, linked to its definition in the same document, defined once and cycle-safe', () => {
  const parsed = toParsedDocument({
    openapi: '3.0.0',
    info: { title: 'Test', version: '1.0.0' },
    paths: {
      '/node': {
        post: {
          requestBody: {
            content: { 'application/json': { schema: { $ref: '#/components/schemas/Node' } } }
          },
          responses: { '200': { description: 'ok' } }
        }
      }
    },
    components: {
      schemas: {
        Node: {
          type: 'object',
          properties: { id: { type: 'string' }, next: { $ref: '#/components/schemas/Node' } },
          required: ['id']
        }
      }
    }
  })

  assert(parsed.type === 'oas')

  const bodyRef = parsed.value.operations[0].toRequestBody(({ schema }) => schema)
  assert(Present.is(bodyRef))

  const context = toGenerateContext({ oasDocument: parsed })

  // In the body, the ref is a leaf — its name, linked to its definition.
  const body = new Schema({ context, name: nothing, schema: bodyRef.inner, required: false, description: nothing, note: nothing })
  assertEquals(body.toString(), '[`Node`](#type-Node)')
  assertEquals(body.links.map(ref => ref.refName), ['Node'])

  // Written in a document, its type is defined once there; the recursive `next` links back (no loop).
  new DocumentSchema({ context, schema: body, documentPath: DOC })
  const file = context.getFile(DOC)
  assert(file instanceof MdFile)
  assertEquals([...file.index.sections.keys()], ['Node'])
  assertEquals(
    `${file.index.sections.get('Node')}`,
    '### <a id="type-Node"></a>Node\n\n`object`\n- **id** `string` required\n- **next** [`Node`](#type-Node)'
  )
})

Deno.test('Schema - a schema type it has no case for fails and names the type', () => {
  // As if core had added a type after this snippet was written.
  const schema = Object.assign(new OasString(fillers.OasString), { type: 'tuple' })

  assertThrows(
    () => new Schema({ context: toGenerateContext(), name: new Present('id'), schema, required: true, description: nothing, note: nothing }),
    Error,
    'Unhandled schema type: tuple'
  )
})

Deno.test('toSiteTypeInfo - a site it has no case for fails and names its type', () => {
  // As if `toSiteSchema` had added a kind of site after this was written.
  const site = Object.assign({ type: 'alias' as const }, { type: 'inline' })
  const placement = new Placement({ schema: new OasString(fillers.OasString), open: new Set() })

  assertThrows(
    () => toSiteTypeInfo({ context: toGenerateContext(), placement, required: true, site }),
    Error,
    'Unhandled schema site type: inline'
  )
})

Deno.test('Schema - writes the title in italics before the description', () => {
  const snippet = new Schema({
    context: toGenerateContext(),
    name: new Present('name'),
    schema: new OasString({ ...fillers.OasString, title: new Present('Pet name'), description: new Present('What the pet is called') }),
    required: false,
    description: nothing,
    note: nothing
  })

  assertEquals(snippet.toString(), '**name** `string` _Pet name_ — What the pet is called')
})

Deno.test('Schema - a required $ref that names nothing, and an array of one, are marked unresolved after required', () => {
  const parsed = toParsedDocument({
    openapi: '3.0.0',
    info: { title: 'Test', version: '1.0.0' },
    paths: {
      '/one': {
        post: {
          requestBody: { content: { 'application/json': { schema: { $ref: '#/components/schemas/Missing' } } } },
          responses: { '200': { description: 'ok' } }
        }
      },
      '/many': {
        post: {
          requestBody: {
            content: { 'application/json': { schema: { type: 'array', items: { $ref: '#/components/schemas/Missing' } } } }
          },
          responses: { '200': { description: 'ok' } }
        }
      }
    }
  }, { system: docsSystem })

  assert(parsed.type === 'oas')

  const [one, many] = parsed.value.operations.map(operation => operation.toRequestBody(({ schema }) => schema))
  assert(Present.is(one) && Present.is(many))

  const context = toGenerateContext({ oasDocument: parsed })

  assertEquals(`${new Schema({ context, name: nothing, schema: one.inner, required: true, description: nothing, note: nothing })}`, '`Missing` required (unresolved $ref)')
  assertEquals(`${new Schema({ context, name: nothing, schema: many.inner, required: true, description: nothing, note: nothing })}`, '`Missing[]` required (unresolved $ref)')
})

Deno.test('Schema - a $ref to an alias links to the alias, required when it is, and its definition shows the external docs', () => {
  const parsed = toParsedDocument({
    openapi: '3.0.0',
    info: { title: 'Test', version: '1.0.0' },
    paths: {
      '/pets': {
        post: {
          requestBody: { content: { 'application/json': { schema: { $ref: '#/components/schemas/PetAlias' } } } },
          responses: { '200': { description: 'ok' } }
        }
      }
    },
    components: {
      schemas: {
        PetAlias: { $ref: '#/components/schemas/Pet' },
        Pet: {
          type: 'object',
          properties: { name: { type: 'string' } },
          externalDocs: { url: 'https://example.com/pets', description: 'Pet docs' }
        }
      }
    }
  })

  assert(parsed.type === 'oas')

  const bodyRef = parsed.value.operations[0].toRequestBody(({ schema }) => schema)
  assert(Present.is(bodyRef))

  const context = toGenerateContext({ oasDocument: parsed })
  const body = new Schema({ context, name: nothing, schema: bodyRef.inner, required: true, description: nothing, note: nothing })

  assertEquals(body.toString(), '[`PetAlias`](#type-PetAlias) required')
  assertEquals(`${new Schema({ context, name: nothing, schema: bodyRef.inner, required: false, description: nothing, note: nothing })}`, '[`PetAlias`](#type-PetAlias)')

  new DocumentSchema({ context, schema: body, documentPath: DOC })
  const file = context.getFile(DOC)
  assert(file instanceof MdFile)
  assertEquals(
    `${file.index.sections.get('Pet')}`,
    '### <a id="type-Pet"></a>Pet\n\n`object`\n- **name** `string`\n\n**See also:** [Pet docs](https://example.com/pets)'
  )
})

const toLabels = (
  additionalProperties: boolean | OpenAPIV3.SchemaObject,
  properties: OpenAPIV3.SchemaObject['properties'] = { id: { type: 'string' } }
): string => {
  const parsed = toParsedDocument({
    openapi: '3.0.0',
    info: { title: 'Test', version: '1.0.0' },
    paths: {},
    components: {
      schemas: { Labels: { type: 'object', properties, additionalProperties } }
    }
  })

  assert(parsed.type === 'oas')

  const [labels] = Object.values(parsed.value.components.schemas)
  const context = toGenerateContext({ oasDocument: parsed })

  return `${new Schema({ context, name: nothing, schema: labels, required: true, description: nothing, note: nothing })}`
}

// The trap: `{}` gave a row that said only `unknown`, and `true` gave none.
Deno.test('Schema - a map of any value has no row for its values, from `true` and from `{}`', () => {
  assertEquals(toLabels(true), '`object` required\n- **id** `string`')
  assertEquals(toLabels({}), toLabels(true))
  assertEquals(toLabels(true, {}), '`object` required')
  assertEquals(toLabels({}, {}), toLabels(true, {}))
  assert(toLabels({ description: 'Any JSON value' }).includes('«additional properties»'))
  assertEquals(
    toLabels({ type: 'number' }),
    '`object` required\n- **id** `string`\n- **«additional properties»** `number`'
  )
})
