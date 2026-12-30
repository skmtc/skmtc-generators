import { normalizeWorkspacePath } from '@skmtc/core/normalizeWorkspacePath'
import { assertEquals } from '@std/assert'
import { ArktypeString } from '@skmtc/gen-arktype'
import { OasString } from '@skmtc/core/OasString'
import { toGenerateContext } from '../helpers/toGenerateContext.ts'
import { toGeneratorOnlyKey } from '@skmtc/core/GeneratorKeys'
import arktypeEntry from '@skmtc/gen-arktype'
import type { Modifiers } from '@skmtc/core/Modifiers'
import { Present, nothing } from '@skmtc/core/Nothing'
import { formatKeywords } from '../../src/formats.ts'
import { fillers } from '@skmtc/core/testing'

Deno.test('ArktypeString - basic string type', () => {
  const arktypeString = new ArktypeString({
    context: toGenerateContext(),
    stringSchema: new OasString({ ...fillers.OasString, enums: nothing, format: nothing }),
    modifiers: { required: true, nullable: false },
    generatorKey: toGeneratorOnlyKey({ generatorId: arktypeEntry.id }),
    destinationPath: normalizeWorkspacePath('/test')
  })

  assertEquals(arktypeString.toString(), '"string"')
})

Deno.test('ArktypeString - single enum value', () => {
  const arktypeString = new ArktypeString({
    context: toGenerateContext(),
    stringSchema: new OasString({ ...fillers.OasString, enums: new Present(['active']), format: nothing }),
    modifiers: { required: true, nullable: false },
    generatorKey: toGeneratorOnlyKey({ generatorId: arktypeEntry.id }),
    destinationPath: normalizeWorkspacePath('/test')
  })

  assertEquals(arktypeString.toString(), '"\'active\'"')
})

Deno.test('ArktypeString - multiple enum values', () => {
  const arktypeString = new ArktypeString({
    context: toGenerateContext(),
    stringSchema: new OasString({ ...fillers.OasString, enums: new Present(['active', 'inactive', 'pending']), format: nothing }),
    modifiers: { required: true, nullable: false },
    generatorKey: toGeneratorOnlyKey({ generatorId: arktypeEntry.id }),
    destinationPath: normalizeWorkspacePath('/test')
  })

  assertEquals(arktypeString.toString(), "\"'active' | 'inactive' | 'pending'\"")
})

Deno.test('ArktypeString - nullable string', () => {
  const arktypeString = new ArktypeString({
    context: toGenerateContext(),
    stringSchema: new OasString({ ...fillers.OasString, enums: nothing, format: nothing }),
    modifiers: { required: true, nullable: true },
    generatorKey: toGeneratorOnlyKey({ generatorId: arktypeEntry.id }),
    destinationPath: normalizeWorkspacePath('/test')
  })

  assertEquals(arktypeString.toString(), '"string | null"')
})

Deno.test('ArktypeString - optional string', () => {
  const arktypeString = new ArktypeString({
    context: toGenerateContext(),
    stringSchema: new OasString({ ...fillers.OasString, enums: nothing, format: nothing }),
    modifiers: { required: false, nullable: false },
    generatorKey: toGeneratorOnlyKey({ generatorId: arktypeEntry.id }),
    destinationPath: normalizeWorkspacePath('/test')
  })

  assertEquals(arktypeString.toString(), '"string | undefined"')
})

Deno.test('ArktypeString - optional and nullable string', () => {
  const arktypeString = new ArktypeString({
    context: toGenerateContext(),
    stringSchema: new OasString({ ...fillers.OasString, enums: nothing, format: nothing }),
    modifiers: { required: false, nullable: true },
    generatorKey: toGeneratorOnlyKey({ generatorId: arktypeEntry.id }),
    destinationPath: normalizeWorkspacePath('/test')
  })

  assertEquals(arktypeString.toString(), '"string | null | undefined"')
})

Deno.test('ArktypeString - format date-time stays string (string.date.iso takes any ISO 8601 form)', () => {
  const arktypeString = new ArktypeString({
    context: toGenerateContext(),
    stringSchema: new OasString({ ...fillers.OasString, enums: nothing, format: new Present('date-time') }),
    modifiers: { required: true, nullable: false },
    generatorKey: toGeneratorOnlyKey({ generatorId: arktypeEntry.id }),
    destinationPath: normalizeWorkspacePath('/test')
  })

  assertEquals(arktypeString.toString(), '"string"')
})

Deno.test('ArktypeString - a null enum member is the null keyword', () => {
  const arktypeString = new ArktypeString({
    context: toGenerateContext(),
    stringSchema: new OasString({ ...fillers.OasString, enums: new Present(['active', null]), format: nothing }),
    modifiers: { required: true, nullable: false },
    generatorKey: toGeneratorOnlyKey({ generatorId: arktypeEntry.id }),
    destinationPath: normalizeWorkspacePath('/test')
  })

  // Not `'null'` — that is the four-character string, not the null type.
  assertEquals(arktypeString.toString(), '"\'active\' | null"')
})

Deno.test('ArktypeString - quotes and backslashes in enum values are escaped', () => {
  const arktypeString = new ArktypeString({
    context: toGenerateContext(),
    stringSchema: new OasString({ ...fillers.OasString, enums: new Present(["it's", 'a\\b']), format: nothing }),
    modifiers: { required: true, nullable: false },
    generatorKey: toGeneratorOnlyKey({ generatorId: arktypeEntry.id }),
    destinationPath: normalizeWorkspacePath('/test')
  })

  // An unescaped quote would end the literal early and leave arktype a
  // definition it cannot parse. Two layers: arktype's `\'` and `\\`, then
  // the TypeScript string around them, which doubles each backslash.
  assertEquals(arktypeString.toString(), String.raw`"'it\\'s' | 'a\\\\b'"`)
})

Deno.test('ArktypeString - an empty enum accepts nothing', () => {
  const arktypeString = new ArktypeString({
    context: toGenerateContext(),
    stringSchema: new OasString({ ...fillers.OasString, enums: new Present([]), format: nothing }),
    modifiers: { required: true, nullable: false },
    generatorKey: toGeneratorOnlyKey({ generatorId: arktypeEntry.id }),
    destinationPath: normalizeWorkspacePath('/test')
  })

  // The trap: the members joined to `""`, which arktype cannot parse.
  assertEquals(arktypeString.toString(), '"never"')
})

const toArktypeString = (stringSchema: OasString, modifiers: Modifiers = { required: true, nullable: false }) =>
  new ArktypeString({
    context: toGenerateContext(),
    stringSchema,
    modifiers,
    generatorKey: toGeneratorOnlyKey({ generatorId: arktypeEntry.id }),
    destinationPath: normalizeWorkspacePath('/test')
  })

// Written out, not read from `formatKeywords`, so a wrong entry there fails.
const mappedFormats: Array<[string, string]> = [
  ['email', '"string.email"'],
  ['uri', '"string.url"'],
  ['ipv4', '"string.ip.v4"'],
  ['ipv6', '"string.ip.v6"']
]

for (const [format, expected] of mappedFormats) {
  Deno.test(`ArktypeString - format ${format} renders ${expected}`, () => {
    assertEquals(toArktypeString(new OasString({ ...fillers.OasString, format: new Present(format) })).toString(), expected)
  })
}

Deno.test('ArktypeString - every format in formatKeywords has a test', () => {
  assertEquals([...formatKeywords.keys()].sort(), mappedFormats.map(([format]) => format).sort())
})

// The trap: `string.date.iso` takes a date alone for a date-time, and
// `string.uuid` refuses a valid uuid whose version digit is 0.
Deno.test('ArktypeString - a format arktype has no exact keyword for stays string', () => {
  for (const format of ['date-time', 'date', 'uuid', 'duration', 'uri-template']) {
    assertEquals(toArktypeString(new OasString({ ...fillers.OasString, format: new Present(format) })).toString(), '"string"')
  }
})

// The trap: a format name such as `constructor` is a key of every object.
Deno.test('ArktypeString - a format named after an Object.prototype key stays string', () => {
  assertEquals(toArktypeString(new OasString({ ...fillers.OasString, format: new Present('constructor') })).toString(), '"string"')
})

Deno.test('ArktypeString - with minLength', () => {
  assertEquals(toArktypeString(new OasString({ ...fillers.OasString, minLength: new Present(3) })).toString(), '"string >= 3"')
})

Deno.test('ArktypeString - with maxLength', () => {
  assertEquals(toArktypeString(new OasString({ ...fillers.OasString, maxLength: new Present(20) })).toString(), '"string <= 20"')
})

Deno.test('ArktypeString - with minLength and maxLength', () => {
  assertEquals(toArktypeString(new OasString({ ...fillers.OasString, minLength: new Present(3), maxLength: new Present(20) })).toString(), '"3 <= string <= 20"')
})

Deno.test('ArktypeString - a length of 0 keeps its check', () => {
  assertEquals(toArktypeString(new OasString({ ...fillers.OasString, minLength: new Present(0), maxLength: new Present(0) })).toString(), '"0 <= string <= 0"')
})

Deno.test('ArktypeString - a format keeps its length checks and modifiers', () => {
  const arktypeString = toArktypeString(new OasString({ ...fillers.OasString, format: new Present('email'), minLength: new Present(3), maxLength: new Present(20) }), {
    required: false,
    nullable: true
  })

  assertEquals(arktypeString.toString(), '"3 <= string.email <= 20 | null | undefined"')
})

Deno.test('ArktypeString - a pattern is a RegExp beside the string syntax, with the u flag', () => {
  const arktypeString = toArktypeString(new OasString({ ...fillers.OasString, pattern: new Present('^\\p{L}+$') }))

  assertEquals(arktypeString.toString(), '["string", "&", /^\\p{L}+$/u]')
  // A parent takes the value form, not string syntax, of the pattern.
  assertEquals(arktypeString.syntax, nothing)
})

Deno.test('ArktypeString - a pattern valid only without the u flag renders without it', () => {
  assertEquals(toArktypeString(new OasString({ ...fillers.OasString, pattern: new Present('^a\\-b$') })).toString(), '["string", "&", /^a\\-b$/]')
})

Deno.test('ArktypeString - a pattern sits beside the format and the lengths, inside the modifiers', () => {
  const arktypeString = toArktypeString(
    new OasString({ ...fillers.OasString, format: new Present('email'), maxLength: new Present(20), pattern: new Present('@example\\.com$') }),
    { required: true, nullable: true }
  )

  assertEquals(arktypeString.toString(), '[["string.email <= 20", "&", /@example\\.com$/u], "|", "null"]')
})

Deno.test('ArktypeString - a pattern JavaScript rejects is left out, with a comment', () => {
  assertEquals(
    toArktypeString(new OasString({ ...fillers.OasString, pattern: new Present('(?i)abc') })).toString(),
    "/**\n * pattern '(?i)abc' is not a JavaScript regex, so it is not checked\n */\n\"string\""
  )
})

// The trap: an array or a union reads the string syntax and never calls
// `toString()`, so the comment was lost there.
Deno.test('ArktypeString - a pattern JavaScript rejects takes the value form, so a parent keeps its comment', () => {
  const arktypeString = toArktypeString(new OasString({ ...fillers.OasString, pattern: new Present('(?i)abc') }), { required: true, nullable: true })

  assertEquals(arktypeString.syntax, nothing)
  assertEquals(
    arktypeString.toString(),
    "/**\n * pattern '(?i)abc' is not a JavaScript regex, so it is not checked\n */\n[\"string\", \"|\", \"null\"]"
  )
})

Deno.test('ArktypeString - an empty pattern checks nothing, so the string keeps its string syntax', () => {
  const arktypeString = toArktypeString(new OasString({ ...fillers.OasString, pattern: new Present('') }))

  assertEquals(arktypeString.pattern, nothing)
  assertEquals(arktypeString.skippedPattern, nothing)
  assertEquals(arktypeString.syntax.map(({ text }) => text), new Present('string'))
  assertEquals(arktypeString.toString(), '"string"')
})

Deno.test('ArktypeString - an enum beside a pattern JavaScript rejects does not skip or warn', () => {
  const arktypeString = toArktypeString(new OasString({ ...fillers.OasString, enums: new Present(['a', 'b']), pattern: new Present('(?i)abc') }))

  assertEquals(arktypeString.skippedPattern, nothing)
  assertEquals(arktypeString.toString(), `"'a' | 'b'"`)
})

Deno.test('ArktypeString - an enum drops its format, length and pattern checks', () => {
  assertEquals(
    toArktypeString(
      new OasString({ ...fillers.OasString, enums: new Present(['a@example.com', 'b@example.com']), format: new Present('email'), maxLength: new Present(20), pattern: new Present('^x') })
    ).toString(),
    `"'a@example.com' | 'b@example.com'"`
  )
})
