/**
 * Engine gate: the fixture runs through the real pipeline.
 *
 * Fixture coverage: an enum, an array of a ref, a shared ref (Address
 * twice, one definition), optional and nullable, an inline object, a
 * record, a union, a string format, descriptions, readOnly and writeOnly,
 * a nullable component, an enum with `null`, and an object with no
 * properties. For each form of a model: self-recursion and a cycle of two
 * models (Category, Employee and Team in the class form; Node, Left and
 * Right in the functional form). For the choice of form: a key that is
 * not a Python name, a keyword, a key that Python changes in a class
 * body, and keys named as types. An allOf that keeps a reference is in
 * its own fixture. The enums that are not of strings are in
 * `toEnumDocument` of `@skmtc/test-support`.
 */
import { OasString } from '@skmtc/core'
import type { GenerateContextType } from '@skmtc/core'
import { assertEquals, assertMatch, assertStringIncludes, assertThrows } from '@std/assert'
import { toSchemaComponentRef } from '@skmtc/core'
import type { RefName } from '@skmtc/core'
import typedDictEntry from './mod.ts'
import { toTypedDictType } from './src/TypedDict.ts'
import { snakeCase } from '@skmtc/lang-python'
import { enumCases, toEnumDocument, unionCases } from '@skmtc/test-support'
import { fixture, intersectionFixture } from './test/fixtures.ts'
import { generate } from './test/generate.ts'

Deno.test('every model renders to its own module', () => {
  const { artifacts, manifest } = generate()

  assertEquals(JSON.stringify(manifest.results).includes('error'), false)

  assertEquals(
    Object.keys(artifacts).toSorted(),
    Object.keys(fixture.components.schemas)
      .map((name) => `typed_dicts/${snakeCase(name)}_typed_dict.py`)
      .toSorted(),
  )
})

Deno.test('order model pins the full render', () => {
  const { artifacts } = generate()

  // The header is the first thing to check: a missing import means a
  // string swallowed a snippet. Address is used twice and imported once.
  // The keys are the keys of the wire: a TypedDict has no alias. A key has
  // its description below it, and a key with none leaves the line empty.
  assertEquals(
    artifacts['typed_dicts/order_typed_dict.py'],
    `from __future__ import annotations

from typing import NotRequired, TypedDict

from .address_typed_dict import AddressTypedDict
from .order_item_typed_dict import OrderItemTypedDict
from .order_status_typed_dict import OrderStatusTypedDict


class OrderGiftTypedDict(TypedDict):
    wrap: bool



class OrderTypedDict(TypedDict):
    """An order."""
    id: str
    """The id of the order."""
    status: OrderStatusTypedDict

    items: list[OrderItemTypedDict]

    reference: str | None

    shippingAddress: NotRequired[AddressTypedDict]

    billingAddress: NotRequired[AddressTypedDict]

    notes: NotRequired[str | None]

    placedAt: NotRequired[str]

    gift: NotRequired[OrderGiftTypedDict]

`,
  )
})

Deno.test('a model with a key that is not a Python name uses the functional form, with each type as a string', () => {
  const { artifacts } = generate()

  // The trap: the class form writes a key as a name, and `+1: int` is not
  // Python. The definition is then an assignment, not a class. Python
  // reads the values of a call when the module loads, so each type is a
  // string, and `NotRequired` is outside it.
  assertStringIncludes(
    artifacts['typed_dicts/reactions_typed_dict.py'],
    'ReactionsTypedDict = TypedDict("ReactionsTypedDict", {"+1": "int", "first-name": NotRequired["str"], "total": NotRequired["int"]})\n',
  )
  assertEquals(artifacts['typed_dicts/reactions_typed_dict.py'].includes('class '), false)
})

Deno.test('a key that is a keyword, or that Python changes in a class body, uses the functional form', () => {
  const { artifacts } = generate()

  assertStringIncludes(
    artifacts['typed_dicts/keyworded_typed_dict.py'],
    'KeywordedTypedDict = TypedDict("KeywordedTypedDict", {"class": NotRequired["str"]})',
  )
  // The trap: in a class body `__v` becomes `_MongoTypedDict__v`, and the
  // dict then has a key that the document does not have.
  assertStringIncludes(
    artifacts['typed_dicts/mongo_typed_dict.py'],
    'MongoTypedDict = TypedDict("MongoTypedDict", {"__v": "int", "__typename": NotRequired["str"]})',
  )
})

Deno.test('a key named as a type stays in the class form', () => {
  const { artifacts } = generate()

  // A `TypedDict` key has no value, so the class gets no variable `list`
  // that a later `list[str]` could read. Python, pyright and mypy all
  // read `names: list[str]` as a list of strings here. pyright needs the
  // `__future__` import for this, or each type as a string.
  assertStringIncludes(
    artifacts['typed_dicts/typed_typed_dict.py'],
    `class TypedTypedDict(TypedDict):
    list: list[str]

    str: NotRequired[str]

    int: int

    object: NotRequired[dict[str, int]]

    names: NotRequired[list[str]]

    count: NotRequired[int]
`,
  )
})

Deno.test('the functional form can refer to itself, and has the description of the model below it', () => {
  const { artifacts } = generate()

  // The trap: `{"parent": NotRequired[NodeTypedDict]}` is read when the
  // module loads, before `NodeTypedDict` has a value: a NameError. The
  // inline object is in the functional form too, and refers to its parent.
  assertStringIncludes(
    artifacts['typed_dicts/node_typed_dict.py'],
    'NodeMetaTypedDict = TypedDict("NodeMetaTypedDict", {"x-y": "int", "owner": NotRequired["NodeTypedDict"]})\n',
  )
  assertStringIncludes(
    artifacts['typed_dicts/node_typed_dict.py'],
    `NodeTypedDict = TypedDict("NodeTypedDict", {"x-kind": "Literal[\\"leaf\\", \\"branch\\"]", "parent": NotRequired["NodeTypedDict"], "children": NotRequired["list[NodeTypedDict]"], "meta": NotRequired["NodeMetaTypedDict"]})
"""A node of a tree."""
`,
  )
  assertEquals(artifacts['typed_dicts/node_typed_dict.py'].includes('class '), false)
})

Deno.test('a cycle of two models in the functional form imports below the definitions in both modules', () => {
  const { artifacts } = generate()

  // The import is the last statement of the module, below the definition.
  assertMatch(
    artifacts['typed_dicts/left_typed_dict.py'],
    /LeftTypedDict = TypedDict\("LeftTypedDict", \{"right-side": "RightTypedDict"\}\)\n\s*from \.right_typed_dict import RightTypedDict {2}# noqa: E402\n$/,
  )
  assertMatch(
    artifacts['typed_dicts/right_typed_dict.py'],
    /RightTypedDict = TypedDict\("RightTypedDict", \{"left-side": NotRequired\["LeftTypedDict"\], "note": NotRequired\["str \| None"\]\}\)\n\s*from \.left_typed_dict import LeftTypedDict {2}# noqa: E402\n$/,
  )
})

Deno.test('an enum is a type alias of a Literal, and a record is a dict', () => {
  const { artifacts } = generate()

  assertStringIncludes(
    artifacts['typed_dicts/order_status_typed_dict.py'],
    'type OrderStatusTypedDict = Literal["pending", "shipped", "delivered"]\n',
  )
  assertStringIncludes(
    artifacts['typed_dicts/metadata_typed_dict.py'],
    'type MetadataTypedDict = dict[str, str]\n',
  )
  assertStringIncludes(
    artifacts['typed_dicts/order_item_typed_dict.py'],
    '    unitPrice: NotRequired[float]\n',
  )
  assertStringIncludes(
    artifacts['typed_dicts/untyped_typed_dict.py'],
    'type UntypedTypedDict = object\n',
  )
})

Deno.test('a null in an enum is None, and an object with no properties is a dict of any values', () => {
  const { artifacts } = generate()

  // The trap: `"null"` is a string that the document does not allow.
  assertStringIncludes(
    artifacts['typed_dicts/level_typed_dict.py'],
    'type LevelTypedDict = Literal["low", "high", None] | None\n',
  )
  assertStringIncludes(
    artifacts['typed_dicts/anything_typed_dict.py'],
    'type AnythingTypedDict = dict[str, object]\n',
  )
})

for (const openapi of ['3.0.3', '3.1.0', '3.2.0']) {
  Deno.test(`a boolean, integer or number enum has its type in each place (OpenAPI ${openapi})`, () => {
    const { artifacts, manifest } = generate(typedDictEntry, toEnumDocument(openapi))

    assertEquals(JSON.stringify(manifest.results).includes('error'), false)

    const toModule = (name: string) => artifacts[`typed_dicts/${snakeCase(name)}_typed_dict.py`]

    for (const [name, { python }] of Object.entries(enumCases)) {
      const modules = [
        { module: toModule(name), line: `type ${name}TypedDict = ${python}\n` },
        { module: toModule(`${name}Field`), line: `    value: ${python}\n` },
        // The functional form.
        { module: toModule(`${name}Keyed`), line: `{"x-value": "${python}"})\n` },
        { module: toModule(`${name}Items`), line: `type ${name}ItemsTypedDict = list[${python}]\n` },
        { module: toModule(`${name}Union`), line: `type ${name}UnionTypedDict = ${python} | str\n` },
      ]

      for (const { module, line } of modules) {
        assertStringIncludes(module, line)
        // The trap: each place is in another file, and each file that
        // writes a `Literal` needs its import.
        assertEquals(/^from typing import Literal\b/m.test(module), python.includes('Literal'), module)
      }
    }

    // The members keep the order of the document, and no `Literal` has a check.
    for (const [name, { python: [first, second] }] of Object.entries(unionCases)) {
      assertStringIncludes(toModule(name), `type ${name}TypedDict = ${first} | ${second}\n`)
      assertStringIncludes(toModule(`${name}Reversed`), `type ${name}ReversedTypedDict = ${second} | ${first}\n`)
    }

    for (const text of Object.values(artifacts)) {
      assertEquals(/ Annotated\[|_models/.test(text), false, text)
    }

    assertStringIncludes(toModule('Untyped'), 'type UntypedTypedDict = object\n')
    assertStringIncludes(toModule('TrueByDefault'), 'type TrueByDefaultTypedDict = Literal[True]\n')
    assertStringIncludes(toModule('FalseByExample'), 'type FalseByExampleTypedDict = Literal[False]\n')
    // `TrueByDefault` and `FalseByExample`.
    assertEquals(manifest.parseIssues.filter(({ type }) => type === 'MISSING_BOOLEAN_TYPE').length, 2)
    // `BadFlag`, `BadLevel` and `NullNotAllowed`, each in five places.
    assertEquals(manifest.parseIssues.filter(({ type }) => type === 'INVALID_ENUM').length, 15)

    // An enum of only `null` is the same for each type, as it is for a string.
    for (const name of ['OnlyNullFlag', 'OnlyNullLevel', 'OnlyNullText']) {
      assertStringIncludes(toModule(name), `type ${name}TypedDict = Literal[None] | None\n`)
    }
  })
}

for (const openapi of ['3.1.0', '3.2.0']) {
  Deno.test(`a const is an enum of one value (OpenAPI ${openapi})`, () => {
    // The parser of OpenAPI 3.1 and 3.2 gives a `const` as an enum.
    const { artifacts } = generate(typedDictEntry, {
      ...toOrderDocumentWith({
        Always: { type: 'boolean', const: true },
        Never: { type: 'boolean', const: false },
        Zero: { type: 'integer', const: 0 },
        Ratio: { type: 'number', const: 1.5 },
      }),
      openapi,
    })

    assertStringIncludes(artifacts['typed_dicts/always_typed_dict.py'], 'type AlwaysTypedDict = Literal[True]\n')
    assertStringIncludes(artifacts['typed_dicts/never_typed_dict.py'], 'type NeverTypedDict = Literal[False]\n')
    assertStringIncludes(artifacts['typed_dicts/zero_typed_dict.py'], 'type ZeroTypedDict = Literal[0]\n')
    assertStringIncludes(artifacts['typed_dicts/ratio_typed_dict.py'], 'type RatioTypedDict = float\n')
  })
}

Deno.test('a union is its members, with one import for each', () => {
  const { artifacts } = generate()

  assertStringIncludes(
    artifacts['typed_dicts/shape_typed_dict.py'],
    'type ShapeTypedDict = AddressTypedDict | MetadataTypedDict\n',
  )
  assertStringIncludes(
    artifacts['typed_dicts/shape_typed_dict.py'],
    'from .address_typed_dict import AddressTypedDict',
  )
})

Deno.test('a required key of one direction only is not required', () => {
  const user = generate().artifacts['typed_dicts/user_typed_dict.py']

  assertStringIncludes(user, '    id: NotRequired[str]\n')
  assertStringIncludes(user, '    name: str\n')
  assertStringIncludes(user, '    password: NotRequired[str]\n')
})

Deno.test('a reference to a TypedDict that can be null says so', () => {
  const pet = generate().artifacts['typed_dicts/pet_typed_dict.py']

  assertStringIncludes(pet, '    owner: OwnerTypedDict | None\n')
  assertStringIncludes(pet, '    keeper: AddressTypedDict | None\n')
})

Deno.test('self-recursion needs no import', () => {
  const { artifacts } = generate()

  const category = artifacts['typed_dicts/category_typed_dict.py']

  assertStringIncludes(category, '    children: NotRequired[list[CategoryTypedDict]]\n')
  assertEquals(category.includes('import CategoryTypedDict'), false)
})

Deno.test('a cycle of two models imports below the definitions in both modules', () => {
  const { artifacts } = generate()

  // The import is the last statement of the module, below the class.
  assertMatch(
    artifacts['typed_dicts/employee_typed_dict.py'],
    / {4}team: NotRequired\[TeamTypedDict\]\n\s*from \.team_typed_dict import TeamTypedDict {2}# noqa: E402\n$/,
  )
  assertMatch(
    artifacts['typed_dicts/team_typed_dict.py'],
    / {4}members: list\[EmployeeTypedDict\]\n\s*from \.employee_typed_dict import EmployeeTypedDict {2}# noqa: E402\n$/,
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

const toOrderDocumentWith = (schemas: Record<string, unknown>) => ({
  openapi: '3.0.3',
  info: { title: 'Inline', version: '1.0.0' },
  paths: {},
  components: { schemas },
})

const toOrderDocument = (properties: Record<string, unknown>) =>
  toOrderDocumentWith({ Order: { type: 'object', properties } })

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
    "has two schemas for the class 'OrderShipToTypedDict'",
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

  const order = artifacts['typed_dicts/order_typed_dict.py']

  assertStringIncludes(order, 'class OrderU540DU524DTypedDict(TypedDict):\n    alpha: str\n')
  assertStringIncludes(order, 'class OrderU4F4FU6240TypedDict(TypedDict):\n    beta: int\n')
})

Deno.test('two walks of one inline schema give one definition', () => {
  const contexts: GenerateContextType[] = []

  generate({
    ...typedDictEntry,
    transform: ({ context }) => {
      contexts.push(context)
    },
  })

  const [context] = contexts
  const destinationPath = '@/typed_dicts/walks.py'

  // `Order.gift` is an inline object. A generator that writes two
  // annotations for it walks it twice.
  const schema = context.resolveSchemaRefOnce(toSchemaComponentRef('Order' as RefName))
  const gift = schema.type === 'object' ? schema.properties?.gift : undefined

  if (gift === undefined) {
    throw new Error('The fixture has no Order.gift')
  }

  const toType = () => `${toTypedDictType({ context, destinationPath, schema: gift, required: true })}`

  assertEquals([toType(), toType()], ['OrderGiftTypedDict', 'OrderGiftTypedDict'])
  assertEquals(`${context.getFile(destinationPath)}`.split('class OrderGiftTypedDict(TypedDict)').length, 2)
})

Deno.test('an inline object with the name of a model fails the run: one that its file imports, and the model of its own file', () => {
  // `Order.shipTo` is inline, and `Order.billTo` is the component `OrderShipTo`.
  const imported = generate(
    typedDictEntry,
    toOrderDocumentWith({
      Order: {
        type: 'object',
        properties: {
          shipTo: inlineObject('alpha', 'string'),
          billTo: { $ref: '#/components/schemas/OrderShipTo' },
        },
      },
      OrderShipTo: inlineObject('beta', 'integer'),
    }),
  )

  assertEquals(Object.keys(imported.artifacts), [])
  ;[
    'RUN_FAILED',
    "'@/typed_dicts/order_typed_dict.py' binds the name 'OrderShipToTypedDict' twice",
    "the import from '@/typed_dicts/order_ship_to_typed_dict.py'",
  ].forEach((part) => assertStringIncludes(JSON.stringify(imported.manifest.parseIssues), part))

  // The key `*` adds nothing to the name, so the inline object is `OrderTypedDict` too.
  const own = generate(typedDictEntry, toOrderDocument({ '*': inlineObject('alpha', 'string') }))

  assertEquals(Object.keys(own.artifacts), [])
  assertStringIncludes(
    JSON.stringify(own.manifest),
    "Registered definition mismatch: 'OrderTypedDict' in file '@/typed_dicts/order_typed_dict.py'",
  )
})
