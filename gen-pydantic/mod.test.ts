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
import { OasString } from '@skmtc/core'
import type { GenerateContextType } from '@skmtc/core'
import { assertEquals, assertStringIncludes, assertThrows } from '@std/assert'
import pydanticEntry from './mod.ts'
import { toPydanticType } from './src/Pydantic.ts'
import { edgeFixture } from './test/fixtures.ts'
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
