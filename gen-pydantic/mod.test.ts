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
import { OasString } from '@skmtc/core/OasString'
import { toRefParts } from '@skmtc/core/refFns'
import type { GenerateContextType } from '@skmtc/core/generate'
import { assertEquals, assertStringIncludes, assertThrows } from '@std/assert'
import pydanticEntry from './mod.ts'
import { toPydanticType } from './src/Pydantic.ts'
import { edgeFixture } from '@skmtc/test-support/documents/fixtures.pydantic'
import { generate } from './test/generate.ts'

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
    'types/order_properties_gift.py',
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
from .order_properties_gift import OrderPropertiesGift
from .order_status import OrderStatus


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

    gift: OrderPropertiesGift | None = None

`,
  )
})

Deno.test('an inline object is a class in a module of its own', () => {
  const { artifacts } = generate()

  // The parser gives the property `gift` of `Order` as the component
  // `Order_properties_gift`.
  assertEquals(
    artifacts['types/order_properties_gift.py'],
    `from __future__ import annotations

from .._models import BaseModel


class OrderPropertiesGift(BaseModel):
    wrap: bool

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
  const schema = Object.assign(new OasString(OasString.filler), { type: 'tuple' })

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
  const { artifacts } = generate(pydanticEntry, edgeFixture)

  // The trap: `content` is also a keyword of the document. Read by its
  // text, the property adds nothing and the class takes the name `Message`.
  assertStringIncludes(artifacts['types/message_properties_content.py'], 'class MessagePropertiesContent(BaseModel):')
  assertStringIncludes(artifacts['types/message.py'], 'content: MessagePropertiesContent | None = None')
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

// Inline objects. The parser makes each one a component, and names it from
// its place. Each test reads the fields, not only the names.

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

Deno.test('two keys with no ASCII letter are two classes', () => {
  // The trap: neither key added anything to the name, so both classes took
  // the name of their parent, `Order`.
  const { artifacts } = generate(
    pydanticEntry,
    toDocument({ Order: object({ '名前': alpha, '住所': beta }, ['名前', '住所']) }),
  )

  const order = artifacts['types/order.py']

  assertStringIncludes(artifacts['types/order_properties1cadmz3.py'], 'class OrderProperties1cadmz3(BaseModel):\n    alpha: str\n')
  assertStringIncludes(artifacts['types/order_properties4w4zmi.py'], 'class OrderProperties4w4zmi(BaseModel):\n    beta: int\n')
  assertStringIncludes(order, 'field_: OrderProperties1cadmz3 = Field(')
  assertStringIncludes(order, 'field__2: OrderProperties4w4zmi = Field(')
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

  const ship = artifacts['types/order_properties_ship.py']

  assertStringIncludes(
    artifacts['types/order_properties_ship_properties1cadmz3.py'],
    'class OrderPropertiesShipProperties1cadmz3(BaseModel):\n    child_field: int = Field(',
  )
  assertStringIncludes(ship, 'class OrderPropertiesShip(BaseModel):\n    parent_field: str = Field(')
  assertStringIncludes(ship, '    field_: OrderPropertiesShipProperties1cadmz3 = Field(')
  assertStringIncludes(artifacts['types/order.py'], 'class Order(BaseModel):\n    ship: OrderPropertiesShip\n')
})

Deno.test('a schema that the parser merges, or that is a member of a union, has one class of its own', () => {
  // Each schema that the parser makes must have a place of its own, and so
  // a name of its own.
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

  assertStringIncludes(
    artifacts['types/combined_all_of_properties_a.py'],
    'class CombinedAllOfPropertiesA(BaseModel):\n    alpha: str\n',
  )
  assertStringIncludes(
    artifacts['types/combined_all_of_properties_b.py'],
    'class CombinedAllOfPropertiesB(BaseModel):\n    beta: int\n',
  )
  assertStringIncludes(
    artifacts['types/both_all_of_properties_meta.py'],
    'class BothAllOfPropertiesMeta(BaseModel):\n    alpha: str\n\n    beta: int\n',
  )
  assertStringIncludes(artifacts['types/shape_one_of0.py'], 'class ShapeOneOf0(BaseModel):\n    alpha: str\n')
  assertStringIncludes(artifacts['types/shape_one_of1.py'], 'class ShapeOneOf1(BaseModel):\n    beta: int\n')
  assertStringIncludes(artifacts['types/shape.py'], 'type Shape = ShapeOneOf0 | ShapeOneOf1\n')
  assertStringIncludes(
    artifacts['types/holder_properties_shape.py'],
    'type HolderPropertiesShape = HolderPropertiesShapeAnyOf0 | HolderPropertiesShapeAnyOf1\n',
  )
  assertStringIncludes(artifacts['types/holder.py'], '    shape: HolderPropertiesShape\n')
  assertStringIncludes(artifacts['types/address_properties_geo.py'], 'class AddressPropertiesGeo(BaseModel):\n    alpha: str\n')
  assertEquals(artifacts['types/order.py'].includes('class Address'), false)
})

Deno.test('a key with no letter and no digit is a class with its own fields', () => {
  // `🚚` adds nothing to a name. The trap: the class of the key had the
  // name of its parent, and the parent lost its own fields.
  const { artifacts, manifest } = generate(
    pydanticEntry,
    toDocument({ Order: object({ id: { type: 'string' }, '🚚': beta }, ['id', '🚚']) }),
  )

  assertEquals(JSON.stringify(manifest.results).includes('error'), false)
  assertStringIncludes(artifacts['types/order.py'], 'class Order(BaseModel):\n    id: str\n\n    field_: OrderProperties18hbfyl = Field(')
  assertStringIncludes(artifacts['types/order_properties18hbfyl.py'], 'class OrderProperties18hbfyl(BaseModel):\n    beta: int\n')
})

Deno.test('an inline object in an array is a class, and the field is a list of it', () => {
  const { artifacts } = generate(
    pydanticEntry,
    toDocument({ Order: object({ '名前': { type: 'array', items: alpha } }) }),
  )

  assertStringIncludes(
    artifacts['types/order_properties1cadmz3_items.py'],
    'class OrderProperties1cadmz3Items(BaseModel):\n    alpha: str\n',
  )
  assertStringIncludes(artifacts['types/order.py'], 'field_: list[OrderProperties1cadmz3Items] | None = Field(')
})

Deno.test('an inline map, an empty object and an enum are type aliases of their own', () => {
  const { artifacts } = generate(
    pydanticEntry,
    toDocument({
      Settings: object({
        tags: { type: 'object', additionalProperties: { type: 'string' } },
        extra: { type: 'object' },
        mode: { type: 'string', enum: ['fast', 'slow'] },
      }),
    }),
  )

  assertStringIncludes(artifacts['types/settings.py'], '    tags: SettingsPropertiesTags | None = None\n')
  assertStringIncludes(artifacts['types/settings_properties_tags.py'], 'type SettingsPropertiesTags = dict[str, str]\n')
  assertStringIncludes(artifacts['types/settings_properties_extra.py'], 'type SettingsPropertiesExtra = dict[str, object]\n')
  assertStringIncludes(artifacts['types/settings_properties_mode.py'], 'type SettingsPropertiesMode = Literal["fast", "slow"]\n')
})

Deno.test('an object with properties where a type is written fails and names its place', () => {
  const contexts: GenerateContextType[] = []

  generate({
    ...pydanticEntry,
    transform: ({ context }) => {
      contexts.push(context)
    },
  })

  const [context] = contexts

  // The parser gives no such schema: as if another generator had built it.
  const schema = context.resolveSchemaRefOnce(toRefParts({ $ref: '#/components/schemas/Address' }))

  assertThrows(
    () => toPydanticType({ context, destinationPath: '@/types/address.py', schema, required: true }),
    Error,
    '#/components/schemas/Address is an object with properties where a type is written',
  )
})

Deno.test('a map and an empty object that another generator gives with no $ref are a dict', () => {
  const contexts: GenerateContextType[] = []

  generate(
    {
      ...pydanticEntry,
      transform: ({ context }) => {
        contexts.push(context)
      },
    },
    toDocument({ Tags: { type: 'object', additionalProperties: { type: 'string' } }, Extra: { type: 'object' } }),
  )

  const [context] = contexts

  // The parser gives a `$ref` to such a component: as if another generator
  // had passed its schema.
  const toType = (name: string) =>
    `${
      toPydanticType({
        context,
        destinationPath: '@/types/holder.py',
        schema: context.resolveSchemaRefOnce(toRefParts({ $ref: `#/components/schemas/${name}` })),
        required: true,
      })
    }`

  assertEquals([toType('Tags'), toType('Extra')], ['dict[str, str]', 'dict[str, object]'])
})

// The trap: the text next to a `$ref` is the raw text of the document, so an
// empty one gave an empty docstring, and a YAML block scalar its trailing line
// break.
Deno.test('the description next to a reference is prose: an empty one gives no docstring, and the text is trimmed', () => {
  const { artifacts } = generate(pydanticEntry, {
    openapi: '3.1.0',
    info: { title: 'Ref descriptions', version: '1.0.0' },
    paths: {},
    components: {
      schemas: {
        Owner: object({ name: { type: 'string' } }, ['name']),
        Pet: object({
          blank: { $ref: '#/components/schemas/Owner', description: '' },
          owner: { $ref: '#/components/schemas/Owner', description: 'Override\n' },
        }, ['blank', 'owner']),
      },
    },
  })

  const pet = artifacts['types/pet.py']

  assertEquals(pet.includes('""""""'), false)
  assertStringIncludes(pet, '    blank: Owner\n\n    owner: Owner\n    """Override"""\n')
})
