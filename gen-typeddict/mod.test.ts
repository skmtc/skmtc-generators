/**
 * Engine gate: the fixture runs through the real pipeline.
 *
 * Fixture coverage: an enum, an array of a ref, a shared ref (Address
 * twice, one definition), optional and nullable, an inline object, a
 * record, a union, a string format, a key that is not a Python name, a
 * key that is a keyword, a key named as a type, readOnly and writeOnly,
 * a nullable component, self-recursion (Category), a cycle of two models
 * (Employee and Team), and an allOf that keeps a reference (in its own
 * fixture).
 */
import { OasString, StackTrail, toArtifacts } from '@skmtc/core'
import type { GenerateContextType } from '@skmtc/core'
import { assertEquals, assertStringIncludes, assertThrows } from '@std/assert'
import typedDictEntry from './mod.ts'
import { toTypedDictType } from './src/TypedDict.ts'

const fixture = {
  openapi: '3.0.3',
  info: { title: 'TypedDict fixture', version: '0.0.1' },
  paths: {},
  components: {
    schemas: {
      Order: {
        type: 'object',
        description: 'An order.',
        required: ['id', 'status', 'items', 'reference'],
        properties: {
          id: { type: 'string' },
          status: { $ref: '#/components/schemas/OrderStatus' },
          items: {
            type: 'array',
            items: { $ref: '#/components/schemas/OrderItem' },
          },
          reference: { type: 'string', nullable: true },
          shippingAddress: { $ref: '#/components/schemas/Address' },
          billingAddress: { $ref: '#/components/schemas/Address' },
          notes: { type: 'string', nullable: true },
          placedAt: { type: 'string', format: 'date-time' },
          gift: {
            type: 'object',
            required: ['wrap'],
            properties: { wrap: { type: 'boolean' } },
          },
        },
      },
      OrderItem: {
        type: 'object',
        required: ['sku', 'quantity'],
        properties: {
          sku: { type: 'string' },
          quantity: { type: 'integer' },
          unitPrice: { type: 'number' },
        },
        additionalProperties: { type: 'integer' },
      },
      OrderStatus: {
        type: 'string',
        enum: ['pending', 'shipped', 'delivered'],
      },
      Address: {
        type: 'object',
        required: ['line1', 'city'],
        properties: {
          line1: { type: 'string' },
          city: { type: 'string' },
        },
      },
      Reactions: {
        type: 'object',
        required: ['+1'],
        properties: {
          '+1': { type: 'integer' },
          'first-name': { type: 'string' },
          total: { type: 'integer' },
        },
      },
      Keyworded: {
        type: 'object',
        properties: { class: { type: 'string' } },
      },
      Typed: {
        type: 'object',
        properties: { list: { type: 'array', items: { type: 'string' } } },
      },
      User: {
        type: 'object',
        required: ['id', 'name', 'password'],
        properties: {
          id: { type: 'string', readOnly: true },
          name: { type: 'string' },
          password: { type: 'string', writeOnly: true },
        },
      },
      Owner: {
        type: 'object',
        nullable: true,
        properties: { name: { type: 'string' } },
      },
      Pet: {
        type: 'object',
        required: ['owner'],
        properties: { owner: { $ref: '#/components/schemas/Owner' } },
      },
      Category: {
        type: 'object',
        required: ['name'],
        properties: {
          name: { type: 'string' },
          children: {
            type: 'array',
            items: { $ref: '#/components/schemas/Category' },
          },
        },
      },
      Metadata: { type: 'object', additionalProperties: { type: 'string' } },
      Employee: {
        type: 'object',
        required: ['name'],
        properties: {
          name: { type: 'string' },
          team: { $ref: '#/components/schemas/Team' },
        },
      },
      Team: {
        type: 'object',
        required: ['members'],
        properties: {
          members: {
            type: 'array',
            items: { $ref: '#/components/schemas/Employee' },
          },
        },
      },
      Shape: {
        oneOf: [
          { $ref: '#/components/schemas/Address' },
          { $ref: '#/components/schemas/Metadata' },
        ],
      },
    },
  },
}

const intersectionFixture = {
  openapi: '3.0.3',
  info: { title: 'Intersection fixture', version: '0.0.1' },
  paths: {},
  components: {
    schemas: {
      Version: {
        type: 'object',
        properties: {
          previous: {
            allOf: [
              { $ref: '#/components/schemas/Version' },
              { type: 'object', properties: { note: { type: 'string' } } },
            ],
          },
        },
      },
    },
  },
}

const generate = (entry = typedDictEntry, document: unknown = fixture) => {
  return toArtifacts({
    traceId: 'typeddict-test',
    spanId: 'typeddict-test',
    // The fixture is a plain literal; the OpenAPI document type is only
    // asserted here, in test code.
    document: { type: 'oas', value: document as never },
    // Python reads a dot in a file name as a package, so the suffix is off.
    settings: { generatedSuffix: '' },
    stackTrail: new StackTrail(['typeddict', 'test']),
    // The same shape the CLI's generated server uses. The cast bridges
    // the config map's caller-chosen EnrichmentType generic — test-only.
    toGeneratorConfigMap: (() => ({
      [entry.id]: entry,
    })) as Parameters<typeof toArtifacts>[0]['toGeneratorConfigMap'],
    startAt: Date.now(),
    silent: true,
  })
}

Deno.test('every model renders to its own module', () => {
  const { artifacts, manifest } = generate()

  assertEquals(JSON.stringify(manifest.results).includes('error'), false)

  assertEquals(Object.keys(artifacts).toSorted(), [
    'typed_dicts/address_dict.py',
    'typed_dicts/category_dict.py',
    'typed_dicts/employee_dict.py',
    'typed_dicts/keyworded_dict.py',
    'typed_dicts/metadata_dict.py',
    'typed_dicts/order_dict.py',
    'typed_dicts/order_item_dict.py',
    'typed_dicts/order_status_dict.py',
    'typed_dicts/owner_dict.py',
    'typed_dicts/pet_dict.py',
    'typed_dicts/reactions_dict.py',
    'typed_dicts/shape_dict.py',
    'typed_dicts/team_dict.py',
    'typed_dicts/typed_dict.py',
    'typed_dicts/user_dict.py',
  ])
})

Deno.test('order model pins the full render', () => {
  const { artifacts } = generate()

  // The header is the first thing to check: a missing import means a
  // string swallowed a snippet. Address is used twice and imported once.
  // The keys are the keys of the wire: a TypedDict has no alias.
  assertEquals(
    artifacts['typed_dicts/order_dict.py'],
    `from __future__ import annotations

from typing import NotRequired, TypedDict

from .address_dict import AddressDict
from .order_item_dict import OrderItemDict
from .order_status_dict import OrderStatusDict


class OrderGiftDict(TypedDict):
    wrap: bool


class OrderDict(TypedDict):
    """An order."""
    id: str
    status: OrderStatusDict
    items: list[OrderItemDict]
    reference: str | None
    shippingAddress: NotRequired[AddressDict]
    billingAddress: NotRequired[AddressDict]
    notes: NotRequired[str | None]
    placedAt: NotRequired[str]
    gift: NotRequired[OrderGiftDict]
`,
  )
})

Deno.test('a model with a key that is not a Python name uses the functional form', () => {
  const { artifacts } = generate()

  // The trap: the class form writes a key as a name, and `+1: int` is not
  // Python. The definition is then an assignment, not a class.
  assertStringIncludes(
    artifacts['typed_dicts/reactions_dict.py'],
    'ReactionsDict = TypedDict("ReactionsDict", {"+1": int, "first-name": NotRequired[str], "total": NotRequired[int]})\n',
  )
  assertEquals(
    artifacts['typed_dicts/reactions_dict.py'].includes('class '),
    false,
  )
})

Deno.test('a key that is a keyword, or the name of a type, uses the functional form', () => {
  const { artifacts } = generate()

  assertStringIncludes(
    artifacts['typed_dicts/keyworded_dict.py'],
    'KeywordedDict = TypedDict("KeywordedDict", {"class": NotRequired[str]})',
  )
  // In `list: list[str]` the annotation would be read as the key.
  assertStringIncludes(
    artifacts['typed_dicts/typed_dict.py'],
    'TypedDict_ = TypedDict("TypedDict_", {"list": NotRequired[list[str]]})',
  )
})

Deno.test('an enum is a type alias of a Literal, and a record is a dict', () => {
  const { artifacts } = generate()

  assertStringIncludes(
    artifacts['typed_dicts/order_status_dict.py'],
    'type OrderStatusDict = Literal["pending", "shipped", "delivered"]\n',
  )
  assertStringIncludes(
    artifacts['typed_dicts/metadata_dict.py'],
    'type MetadataDict = dict[str, str]\n',
  )
})

Deno.test('a union is its members, with one import for each', () => {
  const { artifacts } = generate()

  assertStringIncludes(
    artifacts['typed_dicts/shape_dict.py'],
    'type ShapeDict = AddressDict | MetadataDict\n',
  )
  assertStringIncludes(
    artifacts['typed_dicts/shape_dict.py'],
    'from .address_dict import AddressDict',
  )
})

Deno.test('a required key of one direction only is not required', () => {
  const user = generate().artifacts['typed_dicts/user_dict.py']

  assertStringIncludes(user, '    id: NotRequired[str]\n')
  assertStringIncludes(user, '    name: str\n')
  assertStringIncludes(user, '    password: NotRequired[str]\n')
})

Deno.test('a reference to a TypedDict that can be null says so', () => {
  const pet = generate().artifacts['typed_dicts/pet_dict.py']

  assertStringIncludes(pet, '    owner: OwnerDict | None\n')
})

Deno.test('self-recursion needs no import', () => {
  const category = generate().artifacts['typed_dicts/category_dict.py']

  assertStringIncludes(category, 'children: NotRequired[list[CategoryDict]]')
  assertEquals(category.includes('import CategoryDict'), false)
})

Deno.test('a cycle of two models imports below the definitions in both modules', () => {
  const { artifacts } = generate()

  // The trap: with both imports in the headers, Python cannot load either
  // module. Any model of the cycle can be the first one loaded.
  assertStringIncludes(
    artifacts['typed_dicts/employee_dict.py'],
    'team: NotRequired[TeamDict]\n\n\nfrom .team_dict import TeamDict  # noqa: E402\n',
  )
  assertStringIncludes(
    artifacts['typed_dicts/team_dict.py'],
    'members: list[EmployeeDict]\n\n\nfrom .employee_dict import EmployeeDict  # noqa: E402\n',
  )
})

Deno.test('an allOf that keeps a reference fails and names the setting', () => {
  const { manifest } = generate(typedDictEntry, intersectionFixture)

  assertStringIncludes(
    JSON.stringify(manifest),
    'Set settings.parse.intersections to \\"merge\\"',
  )
})

Deno.test('a schema type with no case fails and names the type', () => {
  const contexts: GenerateContextType[] = []

  generate({
    ...typedDictEntry,
    transform: ({ context }) => {
      contexts.push(context)
    },
  })

  const [context] = contexts

  // As if core had added a type after this router was written.
  const schema = Object.assign(new OasString({}), { type: 'tuple' })

  assertThrows(
    () =>
      toTypedDictType({
        context,
        destinationPath: '@/typed_dicts/tuple.py',
        schema,
        required: true,
      }),
    Error,
    'Unhandled schema type: tuple',
  )
})

const inlineObject = (property: string, type: string) => ({
  type: 'object',
  required: [property],
  properties: { [property]: { type } },
})

const toOrderDocument = (properties: Record<string, unknown>) => ({
  openapi: '3.0.3',
  info: { title: 'Inline', version: '1.0.0' },
  paths: {},
  components: { schemas: { Order: { type: 'object', properties } } },
})

Deno.test('two inline schemas that give one name fail the run and name both', () => {
  // The trap: the second schema got the TypedDict of the first without an
  // error, with the keys of the first.
  const { artifacts, manifest } = generate(
    typedDictEntry,
    toOrderDocument({ ship_to: inlineObject('alpha', 'string'), shipTo: inlineObject('beta', 'integer') }),
  )

  const text = JSON.stringify(manifest)

  // A failed model fails the run: no file is written.
  assertEquals(Object.keys(artifacts), [])
  ;[
    "has two schemas for the class 'OrderShipToDict'",
    '#/components/schemas/Order/properties/ship_to',
    '#/components/schemas/Order/properties/shipTo',
  ].forEach((part) => assertStringIncludes(text, part))
})

Deno.test('two keys with no ASCII letter are two inline TypedDicts', () => {
  // The trap: neither key added anything to the name, so both took the
  // name of their parent.
  const { artifacts } = generate(
    typedDictEntry,
    toOrderDocument({ '名前': inlineObject('alpha', 'string'), '住所': inlineObject('beta', 'integer') }),
  )

  const order = artifacts['typed_dicts/order_dict.py']

  assertStringIncludes(order, 'class OrderU540DU524DDict(TypedDict):\n    alpha: str\n')
  assertStringIncludes(order, 'class OrderU4F4FU6240Dict(TypedDict):\n    beta: int\n')
})
