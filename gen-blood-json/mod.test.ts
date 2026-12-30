/**
 * Engine gate: Cake Shop runs through the real pipeline. `cakeShop.test.ts`
 * compares the output for the main document, so these tests have what that
 * document does not: one decision of the generator in each.
 */
import { assertEquals, assertStringIncludes } from '@std/assert'
import { assertNoResultErrors } from '@skmtc/test-support'
import { cakeShops } from '@skmtc/test-support/documents/cakeShops'
import { generate } from './test/generate.ts'

/** A document with only these components. */
const toDocument = (schemas: Record<string, unknown>) => ({
  openapi: '3.1.0',
  info: { title: 'Test', version: '1.0.0' },
  paths: {},
  components: { schemas },
})

/** The declarations of one file, with no notice and no namespace. */
const toDeclarations = (schemas: Record<string, unknown>, file: string): string => {
  const { artifacts } = generate(toDocument(schemas))

  return artifacts[`shop/${file}.blood`].split('namespace shop\n\n')[1]
}

Deno.test('every document of Cake Shop runs with no error of the generator', () => {
  for (const document of Object.values(cakeShops)) {
    assertNoResultErrors(generate(document).manifest)
  }
})

Deno.test('a schema of one value is a transparent struct', () => {
  assertEquals(
    toDeclarations({ Tags: { type: ['array', 'null'], items: { type: 'string' } } }, 'tags'),
    `@derive(std.Json, Eq, Show)
@std.Json(transparent)
pub struct Tags {
    pub value: Vec<str>,
}
`,
  )
})

Deno.test('a component that can be null is an Option where it is used', () => {
  const file = toDeclarations({
    Note: { type: ['string', 'null'] },
    Cake: { type: 'object', required: ['note'], properties: { note: { $ref: '#/components/schemas/Note' } } },
  }, 'cake')

  // Required and `null`: it has a value to write, so it has no `omit_empty`.
  assertStringIncludes(file, '{\n    pub note: Option<Note>,\n}')
})

Deno.test('a string enum with an empty value is a string, because Blood has no empty name', () => {
  assertStringIncludes(
    toDeclarations({ Mark: { type: 'string', enum: ['', 'a'] } }, 'mark'),
    'pub value: str,',
  )
})

Deno.test('a property with an empty name has no field', () => {
  const file = toDeclarations({
    Blank: { type: 'object', properties: { '': { type: 'string' }, label: { type: 'string' } } },
  }, 'blank')

  assertStringIncludes(file, '{\n    @std.Json(omit_empty)\n    pub label: Option<str> = .None,\n}')
})

Deno.test('two keys that give one name are two fields, each with its key', () => {
  const file = toDeclarations({
    User: {
      type: 'object',
      required: ['user-id', 'user_id'],
      properties: { 'user-id': { type: 'string' }, user_id: { type: 'string' } },
    },
  }, 'user')

  assertStringIncludes(file, '@std.Json(rename: "user-id")\n    pub user_id: str,')
  assertStringIncludes(file, '@std.Json(rename: "user_id")\n    pub user_id2: str,')
})

Deno.test('two inline enums whose places give one name are two enums', () => {
  const file = toDeclarations({
    Message: {
      type: 'object',
      required: ['kind', 'Kind'],
      properties: { kind: { type: 'string', enum: ['mail'] }, Kind: { type: 'string', enum: ['memo'] } },
    },
  }, 'message')

  // The places differ only in case. The second takes the next name, and keeps its own value.
  assertStringIncludes(file, 'pub kind: MessagePropertiesKind,')
  assertStringIncludes(file, 'pub kind2: MessagePropertiesKind2,')
  assertStringIncludes(file, 'pub enum MessagePropertiesKind2 {\n    @std.Json(rename: "memo")')
})

Deno.test('a property that is read only or write only is never required', () => {
  const file = toDeclarations({
    Cake: { type: 'object', required: ['id'], properties: { id: { type: 'string', readOnly: true } } },
  }, 'cake')

  assertStringIncludes(file, 'pub id: Option<str> = .None,')
})

Deno.test('the values of a member name it when the discriminator has no mapping', () => {
  const file = toDeclarations({
    Candle: { type: 'object', required: ['kind'], properties: { kind: { type: 'string', enum: ['wax', 'led'] } } },
    Ribbon: { type: 'object', required: ['kind'], properties: { kind: { type: 'string' } } },
    Extra: {
      oneOf: [{ $ref: '#/components/schemas/Candle' }, { $ref: '#/components/schemas/Ribbon' }],
      discriminator: { propertyName: 'kind' },
    },
  }, 'extra')

  assertStringIncludes(file, '"wax" | "led" => .Candle(')
  assertStringIncludes(file, '"Ribbon" => .Ribbon(')
})

Deno.test('an allOf that keeps a $ref stops the run and names the setting', () => {
  const { manifest } = generate(
    toDocument({
      Base: { type: 'object', properties: { id: { type: 'string' } } },
      Cake: { allOf: [{ $ref: '#/components/schemas/Base' }, { type: 'object', properties: { name: { type: 'string' } } }] },
    }),
    { intersections: 'all' },
  )

  assertStringIncludes(JSON.stringify(manifest.parseIssues), 'settings.parse.intersections')
})

Deno.test('a member has its mapping, its enum or its name as the discriminator', () => {
  const toMember = (kind: Record<string, unknown>) => ({
    type: 'object',
    required: ['kind'],
    properties: { kind },
  })

  const file = toDeclarations({
    Topper: toMember({ type: 'string' }),
    Sprinkles: toMember({ type: 'string', enum: ['sprinkles'] }),
    Inscription: toMember({ type: 'string' }),
    Decoration: {
      oneOf: ['Topper', 'Sprinkles', 'Inscription'].map((name) => ({
        $ref: `#/components/schemas/${name}`,
      })),
      discriminator: {
        propertyName: 'kind',
        mapping: { figure: '#/components/schemas/Topper' },
      },
    },
  }, 'decoration')

  assertEquals(file.match(/"\w+" => \.\w+/g), [
    '"figure" => .Topper',
    '"sprinkles" => .Sprinkles',
    '"Inscription" => .Inscription',
  ])
})

Deno.test('a mapping can name a schema with no pointer, and a member with no name has no arm', () => {
  const kind = { type: 'string' }

  const file = toDeclarations({
    Topper: { type: 'object', required: ['kind'], properties: { kind } },
    Decoration: {
      oneOf: [{ $ref: '#/components/schemas/Topper' }, { type: 'string' }],
      discriminator: { propertyName: 'kind', mapping: { figure: 'Topper' } },
    },
  }, 'decoration')

  assertEquals(file.match(/"\w+" => \.\w+/g), ['"figure" => .Topper'])
  // The enum still writes the member that it cannot read.
  assertStringIncludes(file, '.String(value) => std.Json.to_json(value, mut out, mut at),')
})

Deno.test('each form of additionalProperties gives its map', () => {
  const toMap = (schema: Record<string, unknown>) => toDeclarations({ Extras: { type: 'object', ...schema } }, 'extras')

  const anyMap = 'pub value: Map<str, std.json.Value>,'

  assertStringIncludes(toMap({}), anyMap)
  assertStringIncludes(toMap({ additionalProperties: false }), anyMap)
  assertStringIncludes(toMap({ additionalProperties: true }), anyMap)
  assertStringIncludes(toMap({ additionalProperties: {} }), anyMap)
  assertStringIncludes(toMap({ additionalProperties: { type: 'integer' } }), 'pub value: Map<str, i64>,')
})

Deno.test('additionalProperties of `true` and of `{}` give the same struct beside properties', () => {
  const toCake = (additionalProperties: true | Record<string, never>) =>
    toDeclarations({ Cake: { type: 'object', properties: { id: { type: 'string' } }, additionalProperties } }, 'cake')

  assertStringIncludes(toCake(true), 'pub struct Cake {')
  assertEquals(toCake({}), toCake(true))
})
