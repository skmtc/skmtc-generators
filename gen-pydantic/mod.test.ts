/**
 * Engine gate: the fixture runs through the real pipeline.
 *
 * Fixture coverage: an enum, an array of a ref, a shared ref (Address
 * twice, one definition), optional and nullable, a key that needs an
 * alias, an inline object, additionalProperties alone and beside
 * properties, a discriminated union, a string format, self-recursion
 * (Category), a cycle of two models (Employee and Team), and an allOf
 * that keeps a reference (in its own fixture). The enums that are not of
 * strings are in `toEnumDocument` of `@skmtc/test-support`.
 */
import { OasString } from '@skmtc/core'
import type { GenerateContextType } from '@skmtc/core'
import { assertEquals, assertStringIncludes, assertThrows } from '@std/assert'
import { snakeCase } from '@skmtc/lang-python'
import { enumCases, toEnumDocument, unionCases } from '@skmtc/test-support'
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

/** A type of `enumCases` or `unionCases`, with the check that each `Literal` of booleans or integers has. */
const withCheck = (python: string): string =>
  python.replace(
    /Literal\[[^\]]*\]/,
    (literal) => `Annotated[${literal}, ${/True|False/.test(literal) ? 'OnlyBool' : 'NotBool'}]`,
  )

for (const openapi of ['3.0.3', '3.1.0', '3.2.0']) {
  Deno.test(`a boolean, integer or number enum has its type in each place (OpenAPI ${openapi})`, () => {
    const { artifacts, manifest } = generate(pydanticEntry, toEnumDocument(openapi))

    assertEquals(JSON.stringify(manifest.results).includes('error'), false)

    const toModule = (name: string) => artifacts[`types/${snakeCase(name)}.py`]

    for (const [name, enumCase] of Object.entries(enumCases)) {
      const python = withCheck(enumCase.python)
      const modules = [
        { module: toModule(name), line: `type ${name} = ${python}\n` },
        { module: toModule(`${name}Field`), line: `    value: ${python}\n` },
        { module: toModule(`${name}Keyed`), line: `    x_value: ${python} = Field(` },
        { module: toModule(`${name}Items`), line: `type ${name}Items = list[${python}]\n` },
        { module: toModule(`${name}Union`), line: `type ${name}Union = ${python} | str\n` },
      ]

      for (const { module, line } of modules) {
        assertStringIncludes(module, line)
      }
    }

    // The members keep the order of the document. The check of a `Literal`
    // does not depend on the other member.
    for (const [name, { python }] of Object.entries(unionCases)) {
      const [first, second] = python.map(withCheck)

      assertStringIncludes(toModule(name), `type ${name} = ${first} | ${second}\n`)
      assertStringIncludes(toModule(`${name}Reversed`), `type ${name}Reversed = ${second} | ${first}\n`)
    }

    // The trap: each place is in another file. Each file imports a name
    // exactly when it uses it.
    for (const text of Object.values(artifacts)) {
      const importsFrom = (module: string) =>
        text.match(new RegExp(`^from ${module} import (.*)$`, 'm'))?.[1].split(', ') ?? []

      assertEquals(importsFrom('typing').includes('Literal'), /\bLiteral\[/.test(text), text)
      assertEquals(importsFrom('typing').includes('Annotated'), /\bAnnotated\[/.test(text), text)
      assertEquals(importsFrom('\\.\\._models').includes('OnlyBool'), text.includes(', OnlyBool]'), text)
      assertEquals(importsFrom('\\.\\._models').includes('NotBool'), text.includes(', NotBool]'), text)
    }

    // A model that has the name of one of these imports does not take its place.
    for (const name of ['Annotated', 'Literal', 'NotBool', 'OnlyBool']) {
      assertStringIncludes(toModule(name), `class ${name}_(BaseModel):\n    flag: ${withCheck('Literal[True]')}\n`)
      assertStringIncludes(toModule('NamedAsImports'), `: ${name}_\n`)
    }

    assertStringIncludes(toModule('TimeOrZero'), `type TimeOrZero = datetime | ${withCheck('Literal[0]')}\n`)
    assertStringIncludes(toModule('Untyped'), 'type Untyped = object\n')
    assertStringIncludes(toModule('TrueByDefault'), `type TrueByDefault = ${withCheck('Literal[True]')}\n`)
    assertStringIncludes(toModule('FalseByExample'), `type FalseByExample = ${withCheck('Literal[False]')}\n`)
    // `TrueByDefault` and `FalseByExample`.
    assertEquals(manifest.parseIssues.filter(({ type }) => type === 'MISSING_BOOLEAN_TYPE').length, 2)
    // `BadFlag`, `BadLevel` and `NullNotAllowed`, each in five places.
    assertEquals(manifest.parseIssues.filter(({ type }) => type === 'INVALID_ENUM').length, 15)

    // An enum of only `null` has the check of its type. A string enum has none.
    assertStringIncludes(toModule('OnlyNullFlag'), 'type OnlyNullFlag = Annotated[Literal[None], OnlyBool] | None\n')
    assertStringIncludes(toModule('OnlyNullLevel'), 'type OnlyNullLevel = Annotated[Literal[None], NotBool] | None\n')
    assertStringIncludes(toModule('OnlyNullText'), 'type OnlyNullText = Literal[None] | None\n')
  })
}

Deno.test('an enum of booleans or integers pins the full render', () => {
  const { artifacts } = generate(pydanticEntry, toEnumDocument('3.1.0'))

  assertEquals(
    artifacts['types/deleted.py'],
    `from __future__ import annotations

from typing import Annotated, Literal

from .._models import OnlyBool


type Deleted = Annotated[Literal[True], OnlyBool]
`,
  )
})

for (const openapi of ['3.1.0', '3.2.0']) {
  Deno.test(`a const is an enum of one value (OpenAPI ${openapi})`, () => {
    // The parser of OpenAPI 3.1 and 3.2 gives a `const` as an enum.
    const { artifacts } = generate(pydanticEntry, {
      ...toDocument({
        Always: { type: 'boolean', const: true },
        Never: { type: 'boolean', const: false },
        Zero: { type: 'integer', const: 0 },
        Ratio: { type: 'number', const: 1.5 },
      }),
      openapi,
    })

    assertStringIncludes(artifacts['types/always.py'], `type Always = ${withCheck('Literal[True]')}\n`)
    assertStringIncludes(artifacts['types/never.py'], `type Never = ${withCheck('Literal[False]')}\n`)
    assertStringIncludes(artifacts['types/zero.py'], `type Zero = ${withCheck('Literal[0]')}\n`)
    assertStringIncludes(artifacts['types/ratio.py'], 'type Ratio = float\n')
  })
}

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
      { '+1': alpha, '-1': beta },
      ["'Order1'", '#/components/schemas/Order/properties/+1', '#/components/schemas/Order/properties/-1'],
    ],
    [
      // Each key has a digit, so each adds `2` and no code points.
      { '名前2': alpha, '住所2': beta },
      ["'Order2'", '#/components/schemas/Order/properties/名前2', '#/components/schemas/Order/properties/住所2'],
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

Deno.test('one key that gives a short name is a class with its own fields', () => {
  const { artifacts } = generate(pydanticEntry, toDocument({ Order: object({ '名前2': alpha }, ['名前2']) }))

  const order = artifacts['types/order.py']

  assertStringIncludes(order, 'class Order2(BaseModel):\n    alpha: str\n')
  assertStringIncludes(order, 'class Order(BaseModel):\n    field_2: Order2 = Field(')
})

Deno.test('a key with no letter and no digit fails the run, in a component and in an inline parent', () => {
  // `🚚` adds nothing to the name, so the inline class has the name of its
  // parent. The trap: the parent found the class of the child and lost its
  // own fields, with no error.
  const truck = { '🚚': beta }

  const inComponent = generate(pydanticEntry, toDocument({ Order: object({ id: { type: 'string' }, ...truck }, ['id', '🚚']) }))

  assertEquals(Object.keys(inComponent.artifacts), [])
  assertStringIncludes(
    JSON.stringify(inComponent.manifest),
    "Registered definition mismatch: 'Order' in file '@/types/order.py'",
  )

  const inInlineParent = generate(
    pydanticEntry,
    toDocument({ Order: object({ ship: object({ parentField: { type: 'string' }, ...truck }, ['parentField', '🚚']) }, ['ship']) }),
  )

  assertEquals(Object.keys(inInlineParent.artifacts), [])
  ;[
    "has two schemas for the class 'OrderShip'",
    '#/components/schemas/Order/properties/ship/properties/🚚',
    "the inline schema at '#/components/schemas/Order/properties/ship'",
  ].forEach((part) => assertStringIncludes(JSON.stringify(inInlineParent.manifest), part))
})

Deno.test('an inline class named as a library import does not take its place', () => {
  // `Base.model` gives `BaseModel`, the class that each model extends.
  const { artifacts } = generate(pydanticEntry, toDocument({ Base: object({ model: alpha }, ['model']) }))

  const base = artifacts['types/base.py']

  assertStringIncludes(base, 'class BaseModel_(BaseModel):\n    alpha: str\n')
  assertStringIncludes(base, 'class Base(BaseModel):\n    model: BaseModel_\n')
})

Deno.test('the parts of two places can join into one class name, and the run fails', () => {
  // `Report` + `GeneratedItem`, and `Report` + `Generated` + `Item`. The
  // name does not keep where each part ends.
  const { artifacts, manifest } = generate(
    pydanticEntry,
    toDocument({ Report: object({ generatedItem: alpha, generated: object({ item: beta }, ['item']) }) }),
  )

  assertEquals(Object.keys(artifacts), [])
  ;[
    "has two schemas for the class 'ReportGeneratedItem'",
    '#/components/schemas/Report/properties/generatedItem',
    '#/components/schemas/Report/properties/generated/properties/item',
  ].forEach((part) => assertStringIncludes(JSON.stringify(manifest), part))
})

Deno.test('a key with no ASCII letter is in the name of the classes below it', () => {
  // Changed in 0.2.0: this was `OrderItem`, the name that `Order.item` gives too.
  const { artifacts } = generate(
    pydanticEntry,
    toDocument({ Order: object({ '名前': { type: 'array', items: alpha } }) }),
  )

  assertStringIncludes(artifacts['types/order.py'], 'class OrderU540DU524DItem(BaseModel):\n    alpha: str\n')
  assertStringIncludes(artifacts['types/order.py'], 'field_: list[OrderU540DU524DItem] | None = Field(')
})
