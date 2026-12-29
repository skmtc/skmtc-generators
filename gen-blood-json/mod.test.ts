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

/** A member of a union, with these values for its discriminator. */
const toMember = (values: string[]) => ({
  type: 'object',
  required: ['kind'],
  properties: { kind: { type: 'string', enum: values } },
})

Deno.test('a discriminator value that two members allow names neither of them', () => {
  const file = toDeclarations({
    Topper: toMember(['figure', 'edible']),
    Inscription: toMember(['edible', 'text']),
    Decoration: {
      oneOf: [{ $ref: '#/components/schemas/Topper' }, { $ref: '#/components/schemas/Inscription' }],
      discriminator: { propertyName: 'kind' },
    },
  }, 'decoration')

  assertStringIncludes(file, '"figure" => .Topper(')
  assertStringIncludes(file, '"text" => .Inscription(')
})

Deno.test('members that allow the same discriminator values have the names of their schemas', () => {
  const file = toDeclarations({
    Topper: toMember(['a', 'b']),
    Inscription: toMember(['a', 'b']),
    Decoration: {
      oneOf: [{ $ref: '#/components/schemas/Topper' }, { $ref: '#/components/schemas/Inscription' }],
      discriminator: { propertyName: 'kind' },
    },
  }, 'decoration')

  assertStringIncludes(file, '"Topper" => .Topper(')
  assertStringIncludes(file, '"Inscription" => .Inscription(')
})
