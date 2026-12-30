/**
 * Engine gate: each document runs through the real pipeline.
 *
 * The plain parts of OpenAPI come from Cake Shop Main, and a part that Main
 * does not have comes from one pattern of Cake Shop Names (both in
 * `@skmtc/cake-shop`). What only this generator must handle is in
 * `fixtures.pydantic` of the test documents.
 */
import { normalizeWorkspacePath } from '@skmtc/core/normalizeWorkspacePath'
import { OasString } from '@skmtc/core/OasString'
import { toRefParts } from '@skmtc/core/refFns'
import type { GenerateContextType } from '@skmtc/core/generate'
import { assertEquals, assertStringIncludes, assertThrows } from '@std/assert'
import pydanticEntry from './mod.ts'
import { toPydanticType } from './src/Pydantic.ts'
import { edgeFixture } from '@skmtc/test-support/documents/fixtures.pydantic'
import { assertNoResultErrors, toModelPatternDocument } from '@skmtc/test-support'
import { generate } from './test/generate.ts'
import { fillers } from '@skmtc/core/testing'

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

// `test/cakeShop.test.ts` pins each module of the output for Cake Shop Main.
// The tests here name what one part of that output must show.

Deno.test('an inline object is a class in a module of its own', () => {
  const { artifacts, manifest } = generate()

  assertNoResultErrors(manifest)

  // The parser gives the property `address` of `Shipping` as the component
  // `Shipping_properties_address`.
  assertStringIncludes(
    artifacts['types/shipping_properties_address.py'],
    `class ShippingPropertiesAddress(BaseModel):
    line1: str

    line2: str | None = None
`,
  )
})

Deno.test('a keyword key gets a valid name and its alias', () => {
  const { artifacts } = generate(pydanticEntry, toModelPatternDocument('property-named-as-keyword'))

  assertStringIncludes(
    artifacts['types/keywords.py'],
    'class_: str = Field(validation_alias="class", serialization_alias="class")',
  )
})

Deno.test('a required property that can be null has no default', () => {
  const { artifacts } = generate(pydanticEntry, toModelPatternDocument('required-nullable-property'))

  // The trap: `| None` comes from two facts, absent and null. Only the
  // absent one gives the field a default.
  assertStringIncludes(artifacts['types/batch.py'], '    note: str | None\n')
})

Deno.test('an enum is a type alias of a Literal', () => {
  const { artifacts } = generate()

  assertStringIncludes(
    artifacts['types/order_status.py'],
    'type OrderStatus = Literal["placed", "baking", "ready", "delivered", "cancelled"]\n',
  )
})

Deno.test('additionalProperties alone is a dict, and beside properties the type of the extra fields', () => {
  const { artifacts } = generate()

  assertStringIncludes(
    artifacts['types/cake_properties_nutrition.py'],
    'type CakePropertiesNutrition = dict[str, float]',
  )

  const beside = generate(pydanticEntry, toModelPatternDocument('properties-and-additional-properties')).artifacts

  assertStringIncludes(
    beside['types/toppings.py'],
    '__pydantic_extra__: dict[str, int] = Field(init=False)  # pyright: ignore[reportIncompatibleVariableOverride]',
  )
})

Deno.test('a union is its members, with one import for each', () => {
  const { artifacts } = generate()

  assertStringIncludes(artifacts['types/decoration.py'], 'type Decoration = Topper | Inscription\n')
  assertStringIncludes(artifacts['types/decoration.py'], 'from .topper import Topper')
})

Deno.test('self-recursion needs no import', () => {
  const { artifacts } = generate()

  const category = artifacts['types/category.py']

  assertStringIncludes(category, 'children: list[Category] | None = None')
  assertEquals(category.includes('import Category'), false)
})

Deno.test('a cycle of two models imports below the definitions in both modules', () => {
  const { artifacts } = generate(pydanticEntry, toModelPatternDocument('two-objects-that-hold-each-other'))

  // The trap: with both imports in the headers, Python cannot load either
  // module. Any model of the cycle can be the first one loaded.
  assertStringIncludes(
    artifacts['types/bakery.py'],
    'owner: BakeryOwner | None = None\n\n\n\nfrom .bakery_owner import BakeryOwner  # noqa: E402\n',
  )
  assertStringIncludes(
    artifacts['types/bakery_owner.py'],
    'bakery: Bakery | None = None\n\n\n\nfrom .bakery import Bakery  # noqa: E402\n',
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
  const schema = Object.assign(new OasString(fillers.OasString), { type: 'tuple' })

  assertThrows(
    () =>
      toPydanticType({
        context,
        destinationPath: normalizeWorkspacePath('@/types/tuple.py'),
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

Deno.test('a closed object has no extra fields, and any value is `object` for `true` and an empty schema', () => {
  const properties = { id: { type: 'string' } }
  const { artifacts } = generate(
    pydanticEntry,
    toDocument({
      Closed: { type: 'object', properties, additionalProperties: false },
      Open: { type: 'object', properties, additionalProperties: true },
      Loose: { type: 'object', properties, additionalProperties: {} },
      Map: { type: 'object', additionalProperties: true },
      LooseMap: { type: 'object', additionalProperties: {} },
    }),
  )

  assertEquals(artifacts['types/closed.py'].includes('__pydantic_extra__'), false)
  assertStringIncludes(artifacts['types/open.py'], '__pydantic_extra__: dict[str, object] = ')
  assertStringIncludes(artifacts['types/loose.py'], '__pydantic_extra__: dict[str, object] = ')
  assertStringIncludes(artifacts['types/map.py'], 'type Map = dict[str, object]\n')
  assertStringIncludes(artifacts['types/loose_map.py'], 'type LooseMap = dict[str, object]\n')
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
  const schema = context.resolveSchemaRefOnce(toRefParts({ $ref: '#/components/schemas/Money' }))

  assertThrows(
    () => toPydanticType({ context, destinationPath: normalizeWorkspacePath('@/types/money.py'), schema, required: true }),
    Error,
    '#/components/schemas/Money is an object with properties where a type is written',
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
        destinationPath: normalizeWorkspacePath('@/types/holder.py'),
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

const inlineObject = (key: string) => ({ type: 'object', properties: { [key]: { type: 'string' } } })

Deno.test('two inline objects of one class name: each has its own class, one with a hash', () => {
  const { artifacts, manifest } = generate(pydanticEntry, {
    openapi: '3.0.3',
    info: { title: 'Names', version: '1.0.0' },
    paths: {},
    components: {
      schemas: {
        Order: {
          type: 'object',
          properties: { line_item: inlineObject('a'), lineItem: inlineObject('b') },
        },
      },
    },
  })

  assertEquals(JSON.stringify(manifest.results).includes('error'), false)

  const output = Object.values(artifacts).join('\n')

  assertStringIncludes(output, 'class OrderPropertiesLineItem(BaseModel):')
  assertStringIncludes(output, 'class OrderPropertiesLineItem1f7g95j(BaseModel):')
})

Deno.test('two response components that give one class name: the second has a number', () => {
  const toResponse = (key: string) => ({
    description: 'ok',
    content: { 'application/json': { schema: inlineObject(key) } },
  })
  const toPath = (name: string) => ({
    get: { tags: ['t'], responses: { '200': { $ref: `#/components/responses/${name}` } } },
  })

  const { artifacts, manifest } = generate(pydanticEntry, {
    openapi: '3.0.3',
    info: { title: 'Names', version: '1.0.0' },
    paths: { '/a': toPath('schema'), '/b': toPath('Schema') },
    components: { responses: { schema: toResponse('a'), Schema: toResponse('b') } },
  })

  assertStringIncludes(Object.values(artifacts).join('\n'), 'class SchemaResponse2(BaseModel):')
  assertStringIncludes(JSON.stringify(manifest.parseIssues), 'DUPLICATE_NAME')
})
