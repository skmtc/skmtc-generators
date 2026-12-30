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
 * its own fixture.
 */
import { normalizeWorkspacePath } from '@skmtc/core/normalizeWorkspacePath'
import { OasString } from '@skmtc/core/OasString'
import type { GenerateContextType } from '@skmtc/core/generate'
import { assertEquals, assertMatch, assertStringIncludes, assertThrows } from '@std/assert'
import { toSchemaComponentRef } from '@skmtc/core/refFns'
import type { RefName } from '@skmtc/core/RefName'
import typedDictEntry from './mod.ts'
import { toTypedDictType } from './src/TypedDict.ts'
import { snakeCase } from '@skmtc/lang-python'
import { fixture, intersectionFixture } from '@skmtc/test-support/documents/fixtures.typeddict'
import { generate } from './test/generate.ts'
import { fillers } from '@skmtc/core/testing'

Deno.test('every model renders to its own module', () => {
  const { artifacts, manifest } = generate()

  assertEquals(JSON.stringify(manifest.results).includes('error'), false)

  // The parser makes each inline object and enum a component of its own.
  const extracted = [
    'Node_properties_meta',
    'Node_properties_x-kinditfrm8',
    'Order_properties_gift',
    'Typed_properties_object',
  ]

  assertEquals(
    Object.keys(artifacts).toSorted(),
    [...Object.keys(fixture.components.schemas), ...extracted]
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
from .order_properties_gift_typed_dict import OrderPropertiesGiftTypedDict
from .order_status_typed_dict import OrderStatusTypedDict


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

    gift: NotRequired[OrderPropertiesGiftTypedDict]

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

    object: NotRequired[TypedPropertiesObjectTypedDict]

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
    artifacts['typed_dicts/node_properties_meta_typed_dict.py'],
    'NodePropertiesMetaTypedDict = TypedDict("NodePropertiesMetaTypedDict", {"x-y": "int", "owner": NotRequired["NodeTypedDict"]})\n',
  )
  assertStringIncludes(
    artifacts['typed_dicts/node_typed_dict.py'],
    `NodeTypedDict = TypedDict("NodeTypedDict", {"x-kind": "NodePropertiesXKinditfrm8TypedDict", "parent": NotRequired["NodeTypedDict"], "children": NotRequired["list[NodeTypedDict]"], "meta": NotRequired["NodePropertiesMetaTypedDict"]})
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
  const schema = Object.assign(new OasString(fillers.OasString), { type: 'tuple' })

  assertThrows(
    () =>
      toTypedDictType({
        context,
        destinationPath: normalizeWorkspacePath('@/typed_dicts/tuple.py'),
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

Deno.test('two keys with no ASCII letter are two TypedDicts', () => {
  // The trap: neither key added anything to the name, so both took the
  // name of their parent.
  const { artifacts } = generate(
    typedDictEntry,
    toOrderDocument({ '名前': inlineObject('alpha', 'string'), '住所': inlineObject('beta', 'integer') }),
  )

  assertStringIncludes(
    artifacts['typed_dicts/order_properties1cadmz3_typed_dict.py'],
    'class OrderProperties1cadmz3TypedDict(TypedDict):\n    alpha: str\n',
  )
  assertStringIncludes(
    artifacts['typed_dicts/order_properties4w4zmi_typed_dict.py'],
    'class OrderProperties4w4zmiTypedDict(TypedDict):\n    beta: int\n',
  )
  assertStringIncludes(
    artifacts['typed_dicts/order_typed_dict.py'],
    '{"名前": NotRequired["OrderProperties1cadmz3TypedDict"], "住所": NotRequired["OrderProperties4w4zmiTypedDict"]}',
  )
})

Deno.test('an object with properties where a type is written fails and names its place', () => {
  const contexts: GenerateContextType[] = []

  generate({
    ...typedDictEntry,
    transform: ({ context }) => {
      contexts.push(context)
    },
  })

  const [context] = contexts

  // The parser gives no such schema: as if another generator had built it.
  const schema = context.resolveSchemaRefOnce(toSchemaComponentRef('Address' as RefName))

  assertThrows(
    () => toTypedDictType({ context, destinationPath: normalizeWorkspacePath('@/typed_dicts/address_typed_dict.py'), schema, required: true }),
    Error,
    '#/components/schemas/Address is an object with properties where a type is written',
  )
})

Deno.test('a map and an empty object that another generator gives with no $ref are a dict', () => {
  const contexts: GenerateContextType[] = []

  generate(
    {
      ...typedDictEntry,
      transform: ({ context }) => {
        contexts.push(context)
      },
    },
    {
      openapi: '3.0.3',
      info: { title: 'Maps', version: '1.0.0' },
      paths: {},
      components: {
        schemas: { Tags: { type: 'object', additionalProperties: { type: 'string' } }, Extra: { type: 'object' } },
      },
    },
  )

  const [context] = contexts

  // The parser gives a `$ref` to such a component: as if another generator
  // had passed its schema.
  const toType = (name: string) =>
    `${
      toTypedDictType({
        context,
        destinationPath: normalizeWorkspacePath('@/typed_dicts/holder_typed_dict.py'),
        schema: context.resolveSchemaRefOnce(toSchemaComponentRef(name as RefName)),
        required: true,
      })
    }`

  assertEquals([toType('Tags'), toType('Extra')], ['dict[str, str]', 'dict[str, object]'])
})

// The trap: the text next to a `$ref` is the raw text of the document, so an
// empty one gave an empty docstring, and a YAML block scalar its trailing line
// break.
Deno.test('the description next to a reference is prose: an empty one gives no docstring, and the text is trimmed', () => {
  const owner = { type: 'object', required: ['name'], properties: { name: { type: 'string' } } }
  const { artifacts } = generate(typedDictEntry, {
    openapi: '3.1.0',
    info: { title: 'Ref descriptions', version: '1.0.0' },
    paths: {},
    components: {
      schemas: {
        Owner: owner,
        Pet: {
          type: 'object',
          required: ['blank', 'owner'],
          properties: {
            blank: { $ref: '#/components/schemas/Owner', description: '' },
            owner: { $ref: '#/components/schemas/Owner', description: 'Override\n' },
          },
        },
      },
    },
  })

  const pet = artifacts['typed_dicts/pet_typed_dict.py']

  assertEquals(pet.includes('""""""'), false)
  assertStringIncludes(pet, '    blank: OwnerTypedDict\n\n    owner: OwnerTypedDict\n    """Override"""\n')
})

Deno.test('additionalProperties of `true` and of `{}` give the same output, alone and beside properties', () => {
  const toOpen = (additionalProperties: true | Record<string, never>) => {
    const { artifacts } = generate(typedDictEntry, {
      openapi: '3.1.0',
      info: { title: 'Open objects', version: '0.0.1' },
      paths: {},
      components: {
        schemas: {
          Labels: { type: 'object', additionalProperties },
          Cake: { type: 'object', properties: { id: { type: 'string' } }, additionalProperties },
          Holder: { type: 'object', properties: { labels: { $ref: '#/components/schemas/Labels' } } },
        },
      },
    })

    return artifacts
  }

  const open = toOpen(true)

  assertStringIncludes(open['typed_dicts/labels_typed_dict.py'], 'type LabelsTypedDict = dict[str, object]')
  assertStringIncludes(open['typed_dicts/cake_typed_dict.py'], 'class CakeTypedDict(TypedDict):')
  assertEquals(toOpen({}), open)
})

const toContent = (schema: unknown) => ({ 'application/json': { schema } })

Deno.test('a response or a body that is a scalar or an array gets no module of its own', () => {
  const { artifacts } = generate(typedDictEntry, {
    openapi: '3.0.3',
    info: { title: 'Names', version: '1.0.0' },
    paths: {
      '/names': {
        get: {
          responses: { '200': { description: 'ok', content: toContent({ type: 'string' }) } },
        },
        post: {
          requestBody: { content: toContent({ type: 'array', items: { $ref: '#/components/schemas/Name' } }) },
          responses: {
            '200': {
              description: 'ok',
              content: toContent({ type: 'object', properties: { id: { type: 'string' } } }),
            },
          },
        },
      },
    },
    components: { schemas: { Name: { type: 'string' } } },
  })

  // A component of the document has a module, and so does an object.
  assertEquals(
    Object.keys(artifacts).map((path) => path.split('/').at(-1)).toSorted(),
    ['create_api_names_response_typed_dict.py', 'name_typed_dict.py'],
  )
})
