/**
 * Engine gate: the fixture runs through the real pipeline.
 *
 * Fixture coverage: an enum, an array of a ref, a shared ref (Address
 * twice, one definition), optional and nullable, a key that needs an
 * alias, an inline object, additionalProperties alone and beside
 * properties, a discriminated union, a string format, self-recursion
 * (Category), a cycle of two models (Employee and Team), and an allOf
 * that keeps a reference (in its own fixture).
 */
import { OasString, StackTrail, toArtifacts } from '@skmtc/core'
import type { GenerateContextType } from '@skmtc/core'
import { assertEquals, assertStringIncludes, assertThrows } from '@std/assert'
import pydanticEntry from './mod.ts'
import { toPydanticType } from './src/Pydantic.ts'

const fixture = {
  openapi: '3.0.3',
  info: { title: 'Pydantic fixture', version: '0.0.1' },
  paths: {},
  components: {
    schemas: {
      Order: {
        type: 'object',
        description: 'An order.',
        required: ['id', 'status', 'items'],
        properties: {
          id: { type: 'string', description: 'The id of the order.' },
          status: { $ref: '#/components/schemas/OrderStatus' },
          items: {
            type: 'array',
            items: { $ref: '#/components/schemas/OrderItem' },
          },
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
        required: ['line1', 'line2', 'city'],
        properties: {
          line1: { type: 'string' },
          line2: { type: 'string', nullable: true },
          city: { type: 'string' },
          class: { type: 'string' },
        },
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
      Cat: {
        type: 'object',
        required: ['kind'],
        properties: { kind: { type: 'string', enum: ['cat'] } },
      },
      Dog: {
        type: 'object',
        required: ['kind'],
        properties: { kind: { type: 'string', enum: ['dog'] } },
      },
      Pet: {
        oneOf: [
          { $ref: '#/components/schemas/Cat' },
          { $ref: '#/components/schemas/Dog' },
        ],
        discriminator: { propertyName: 'kind' },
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

// Names and facts that a plain document does not have.
const edgeFixture = {
  openapi: '3.0.3',
  info: { title: 'Edge fixture', version: '0.0.1' },
  paths: {},
  components: {
    schemas: {
      Event: {
        type: 'object',
        properties: {
          date: { type: 'string', format: 'date' },
          object: { type: 'string' },
          '+1': { type: 'integer' },
          '-1': { type: 'integer' },
          _id: { type: 'string' },
          id: { type: 'string' },
        },
      },
      Message: {
        type: 'object',
        properties: {
          content: {
            type: 'object',
            properties: { text: { type: 'string' } },
          },
        },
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
      Field: {
        type: 'object',
        properties: { label: { type: 'string' } },
      },
      Form: {
        type: 'object',
        properties: { firstField: { $ref: '#/components/schemas/Field' } },
      },
    },
  },
}

const generate = (entry = pydanticEntry, document: unknown = fixture) => {
  return toArtifacts({
    traceId: 'pydantic-test',
    spanId: 'pydantic-test',
    // The fixture is a plain literal; the OpenAPI document type is only
    // asserted here, in test code.
    document: { type: 'oas', value: document as never },
    // Python reads a dot in a file name as a package, so the suffix is off.
    settings: { generatedSuffix: '' },
    stackTrail: new StackTrail(['pydantic', 'test']),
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
    'types/address.py',
    'types/cat.py',
    'types/category.py',
    'types/dog.py',
    'types/employee.py',
    'types/metadata.py',
    'types/order.py',
    'types/order_item.py',
    'types/order_status.py',
    'types/pet.py',
    'types/team.py',
  ])
})

Deno.test('order model pins the full render', () => {
  const { artifacts } = generate()

  // The header is the first thing to check: a missing import means a
  // string swallowed a snippet. Address is used twice and imported once.
  assertEquals(
    artifacts['types/order.py'],
    `from __future__ import annotations

from datetime import datetime
from pydantic import Field

from .._models import BaseModel
from .address import Address
from .order_item import OrderItem
from .order_status import OrderStatus


class OrderGift(BaseModel):
    wrap: bool



class Order(BaseModel):
    """An order."""
    id: str
    """The id of the order."""
    status: OrderStatus

    items: list[OrderItem]

    shipping_address: Address | None = Field(default=None, validation_alias="shippingAddress", serialization_alias="shippingAddress")

    billing_address: Address | None = Field(default=None, validation_alias="billingAddress", serialization_alias="billingAddress")

    notes: str | None = None

    placed_at: datetime | None = Field(default=None, validation_alias="placedAt", serialization_alias="placedAt")

    gift: OrderGift | None = None

`,
  )
})

Deno.test('a keyword key gets a valid name and its alias', () => {
  const { artifacts } = generate()

  assertStringIncludes(
    artifacts['types/address.py'],
    'class_: str | None = Field(default=None, validation_alias="class", serialization_alias="class")',
  )
})

Deno.test('a required property that can be null has no default', () => {
  const { artifacts } = generate()

  // The trap: `| None` comes from two facts, absent and null. Only the
  // absent one gives the field a default.
  assertStringIncludes(artifacts['types/address.py'], '    line2: str | None\n')
})

Deno.test('an enum is a type alias of a Literal', () => {
  const { artifacts } = generate()

  assertEquals(
    artifacts['types/order_status.py'],
    `from __future__ import annotations

from typing import Literal


type OrderStatus = Literal["pending", "shipped", "delivered"]
`,
  )
})

Deno.test('additionalProperties alone is a dict, and beside properties the type of the extra fields', () => {
  const { artifacts } = generate()

  assertStringIncludes(artifacts['types/metadata.py'], 'type Metadata = dict[str, str]')
  assertStringIncludes(
    artifacts['types/order_item.py'],
    '__pydantic_extra__: dict[str, int] = Field(init=False)  # pyright: ignore[reportIncompatibleVariableOverride]',
  )
})

Deno.test('a union is its members, with one import for each', () => {
  const { artifacts } = generate()

  assertStringIncludes(
    artifacts['types/pet.py'],
    'type Pet = Cat | Dog\n',
  )
  assertStringIncludes(artifacts['types/pet.py'], 'from .cat import Cat')
})

Deno.test('self-recursion needs no import', () => {
  const { artifacts } = generate()

  const category = artifacts['types/category.py']

  assertStringIncludes(category, 'children: list[Category] | None = None')
  assertEquals(category.includes('import Category'), false)
})

Deno.test('a cycle of two models imports below the definitions in both modules', () => {
  const { artifacts } = generate()

  // The trap: with both imports in the headers, Python cannot load either
  // module. Any model of the cycle can be the first one loaded.
  assertStringIncludes(
    artifacts['types/employee.py'],
    'team: Team | None = None\n\n\n\nfrom .team import Team  # noqa: E402\n',
  )
  assertStringIncludes(
    artifacts['types/team.py'],
    'members: list[Employee]\n\n\n\nfrom .employee import Employee  # noqa: E402\n',
  )
})

Deno.test('an allOf that keeps a reference fails and names the setting', () => {
  const { manifest } = generate(pydanticEntry, intersectionFixture)

  assertStringIncludes(
    JSON.stringify(manifest),
    'Set settings.parse.intersections to \\"merge\\"',
  )
})

Deno.test('a schema type with no case fails and names the type', () => {
  const contexts: GenerateContextType[] = []

  generate({
    ...pydanticEntry,
    transform: ({ context }) => {
      contexts.push(context)
    },
  })

  const [context] = contexts

  // As if core had added a type after this router was written.
  const schema = Object.assign(new OasString({}), { type: 'tuple' })

  assertThrows(
    () =>
      toPydanticType({
        context,
        destinationPath: '@/types/tuple.py',
        schema,
        required: true,
      }),
    Error,
    'Unhandled schema type: tuple',
  )
})

Deno.test('a field named as a type of its own class gets another name', () => {
  const event = generate(pydanticEntry, edgeFixture).artifacts['types/event.py']

  // The trap: in `date: date | None = None` Python reads the annotation
  // `date` as the default of the field, `None`.
  assertStringIncludes(
    event,
    'date_: date | None = Field(default=None, validation_alias="date", serialization_alias="date")',
  )
  assertStringIncludes(
    event,
    'object_: str | None = Field(default=None, validation_alias="object", serialization_alias="object")',
  )
})

Deno.test('two keys that give one name are two fields', () => {
  const event = generate(pydanticEntry, edgeFixture).artifacts['types/event.py']

  // The trap: Python accepts two fields of one name and keeps the last.
  assertStringIncludes(event, 'field_1: int | None = Field(default=None, validation_alias="+1", serialization_alias="+1")')
  assertStringIncludes(event, 'field_1_2: int | None = Field(default=None, validation_alias="-1", serialization_alias="-1")')
  assertStringIncludes(event, 'field_id: str | None = Field(default=None, validation_alias="_id", serialization_alias="_id")')
  assertStringIncludes(event, '    id: str | None = None\n')
})

Deno.test('an inline object under a property named as a keyword keeps its own name', () => {
  const message = generate(pydanticEntry, edgeFixture).artifacts['types/message.py']

  // The trap: `content` is also a keyword of the document. Read by its
  // text, the property adds nothing and the class takes the name `Message`.
  assertStringIncludes(message, 'class MessageContent(BaseModel):')
  assertStringIncludes(message, 'content: MessageContent | None = None')
})

Deno.test('a required property of one direction only is not required in the class', () => {
  const user = generate(pydanticEntry, edgeFixture).artifacts['types/user.py']

  assertStringIncludes(user, '    id: str | None = None\n')
  assertStringIncludes(user, '    name: str\n')
  assertStringIncludes(user, '    password: str | None = None\n')
})

Deno.test('a reference to a class that can be null says so', () => {
  const pet = generate(pydanticEntry, edgeFixture).artifacts['types/pet.py']

  // A class has no place for `nullable`, so the reference carries it.
  assertStringIncludes(pet, '    owner: Owner | None\n')
})

Deno.test('a model named as a library import does not take its place', () => {
  const { artifacts } = generate(pydanticEntry, edgeFixture)

  assertStringIncludes(artifacts['types/field.py'], 'class Field_(BaseModel):')
  assertStringIncludes(artifacts['types/form.py'], 'from .field import Field_')
  assertStringIncludes(
    artifacts['types/form.py'],
    'first_field: Field_ | None = Field(default=None, validation_alias="firstField", serialization_alias="firstField")',
  )
})

// Inline classes. A class name comes from the place of the schema, and two
// places can give one name. Each test reads the fields, not only the names.

const object = (properties: Record<string, unknown>, required: string[] = []) => ({
  type: 'object',
  required,
  properties,
})

const toDocument = (schemas: Record<string, unknown>) => ({
  openapi: '3.0.3',
  info: { title: 'Inline', version: '1.0.0' },
  paths: {},
  components: { schemas },
})

const alpha = object({ alpha: { type: 'string' } }, ['alpha'])
const beta = object({ beta: { type: 'integer' } }, ['beta'])

Deno.test('two keys with no ASCII letter are two inline classes', () => {
  // The trap: neither key added anything to the name, so both classes took
  // the name of their parent, `Order`.
  const { artifacts } = generate(
    pydanticEntry,
    toDocument({ Order: object({ '名前': alpha, '住所': beta }, ['名前', '住所']) }),
  )

  const order = artifacts['types/order.py']

  assertStringIncludes(order, 'class OrderU540DU524D(BaseModel):\n    alpha: str\n')
  assertStringIncludes(order, 'class OrderU4F4FU6240(BaseModel):\n    beta: int\n')
  assertStringIncludes(order, 'field_: OrderU540DU524D = Field(')
  assertStringIncludes(order, 'field__2: OrderU4F4FU6240 = Field(')
})

Deno.test('an inline parent and its inline child each keep their fields', () => {
  // The trap: the child is registered first. With the name of its parent,
  // it was the class that the parent found, and the parent's fields were lost.
  const { artifacts } = generate(
    pydanticEntry,
    toDocument({
      Order: object({
        ship: object({ parentField: { type: 'string' }, '名前': object({ childField: { type: 'integer' } }, ['childField']) }, [
          'parentField',
          '名前',
        ]),
      }, ['ship']),
    }),
  )

  const order = artifacts['types/order.py']

  assertStringIncludes(order, 'class OrderShipU540DU524D(BaseModel):\n    child_field: int = Field(')
  assertStringIncludes(order, 'class OrderShip(BaseModel):\n    parent_field: str = Field(')
  assertStringIncludes(order, '    field_: OrderShipU540DU524D = Field(')
  assertStringIncludes(order, 'class Order(BaseModel):\n    ship: OrderShip\n')
})

Deno.test('two inline schemas that give one class name fail the run and name both', () => {
  // The trap: the second schema got the class of the first without an
  // error: `ship_to_2: OrderShipTo`, with the fields of `ship_to`.
  const clashes: [Record<string, unknown>, string[]][] = [
    [
      { ship_to: alpha, shipTo: beta },
      ["'OrderShipTo'", '#/components/schemas/Order/properties/ship_to', '#/components/schemas/Order/properties/shipTo'],
    ],
    [
      { shipTo: beta, ship_to: alpha },
      ["'OrderShipTo'", '#/components/schemas/Order/properties/ship_to', '#/components/schemas/Order/properties/shipTo'],
    ],
    [
      { a: { ...object({ value: alpha }, ['value']), additionalProperties: beta } },
      ["'OrderAValue'", '#/components/schemas/Order/properties/a/properties/value', '#/components/schemas/Order/properties/a/additionalProperties'],
    ],
  ]

  clashes.forEach(([properties, parts]) => {
    const { artifacts, manifest } = generate(pydanticEntry, toDocument({ Order: object(properties) }))

    const text = JSON.stringify(manifest)

    // A failed model fails the run: no file is written.
    assertEquals(Object.keys(artifacts), [])
    ;['@/types/order.py', 'has two schemas for the class', ...parts].forEach((part) => assertStringIncludes(text, part))
  })
})

Deno.test('an inline class with the name of a component in the same file stops the run', () => {
  // `Order.shipTo` is inline and `Order.billTo` is the component
  // `OrderShipTo`. The file would bind the name twice, and Python keeps the last.
  const { artifacts, manifest } = generate(
    pydanticEntry,
    toDocument({
      Order: object({ shipTo: alpha, billTo: { $ref: '#/components/schemas/OrderShipTo' } }, ['shipTo', 'billTo']),
      OrderShipTo: beta,
    }),
  )

  const text = JSON.stringify(manifest.parseIssues)

  // The render fails, so the run writes no file. The message names the
  // file, the name and both sources.
  assertEquals(Object.keys(artifacts), [])
  ;[
    'RUN_FAILED',
    "'@/types/order.py' binds the name 'OrderShipTo' twice",
    'a definition of this file',
    "the import from '@/types/order_ship_to.py'",
  ].forEach((part) => assertStringIncludes(text, part))
})

Deno.test('a schema that the parser merges, or that is a member of a union, has one class of its own', () => {
  // The place of a schema is what tells two inline schemas apart, so each
  // schema that the parser makes must have a place of its own.
  const { artifacts, manifest } = generate(
    pydanticEntry,
    toDocument({
      // Two parts of an allOf, each with an inline child.
      Combined: { allOf: [object({ a: alpha }, ['a']), object({ b: beta }, ['b'])] },
      // Two parts with the same inline key: the parser merges them into one schema.
      Both: { allOf: [object({ meta: alpha }), object({ meta: beta })] },
      // The members of a union, as a model and under a property.
      Shape: { oneOf: [alpha, beta] },
      Holder: object({ shape: { anyOf: [alpha, beta] } }, ['shape']),
      // One model with an inline child, reached through two references.
      Address: object({ geo: alpha }, ['geo']),
      Order: object({ billing: { $ref: '#/components/schemas/Address' }, shipping: { $ref: '#/components/schemas/Address' } }),
    }),
  )

  assertEquals(JSON.stringify(manifest.results).includes('error'), false)

  assertStringIncludes(artifacts['types/combined.py'], 'class CombinedAllOfA(BaseModel):\n    alpha: str\n')
  assertStringIncludes(artifacts['types/combined.py'], 'class CombinedAllOfB(BaseModel):\n    beta: int\n')
  assertStringIncludes(artifacts['types/both.py'], 'class BothAllOfMeta(BaseModel):\n    alpha: str\n\n    beta: int\n')
  assertStringIncludes(artifacts['types/shape.py'], 'class ShapeOneOf0(BaseModel):\n    alpha: str\n')
  assertStringIncludes(artifacts['types/shape.py'], 'class ShapeOneOf1(BaseModel):\n    beta: int\n')
  assertStringIncludes(artifacts['types/shape.py'], 'type Shape = ShapeOneOf0 | ShapeOneOf1\n')
  assertStringIncludes(artifacts['types/holder.py'], '    shape: HolderShapeAnyOf0 | HolderShapeAnyOf1\n')
  assertEquals(artifacts['types/address.py'].split('class AddressGeo(BaseModel)').length, 2)
  assertEquals(artifacts['types/order.py'].includes('class Address'), false)
})
