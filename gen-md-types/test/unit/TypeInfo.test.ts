import { assertEquals, assertThrows } from '@std/assert'
import { OasArray } from '@skmtc/core/OasArray'
import { OasBoolean } from '@skmtc/core/OasBoolean'
import { OasInteger } from '@skmtc/core/OasInteger'
import { OasNumber } from '@skmtc/core/OasNumber'
import { OasObject } from '@skmtc/core/OasObject'
import { OasString } from '@skmtc/core/OasString'
import { OasUnion } from '@skmtc/core/OasUnion'
import { OasUnknown } from '@skmtc/core/OasUnknown'
import type { OasSchema } from '@skmtc/core/OasSchema'
import { TypeInfo } from '../../src/snippets/TypeInfo.ts'
import { Placement } from '../../src/Placement.ts'
import { toGenerateContext } from '../helpers/toGenerateContext.ts'
import { Present } from '@skmtc/core/Nothing'
import { fillers } from '@skmtc/core/testing'

/** An inline schema resolves to itself. */
const inline = <S extends OasSchema>(schema: S) => ({ placement: new Placement({ schema, open: new Set() }), resolved: schema })

Deno.test('TypeInfo - renders a bare type as inline code', () => {
  const snippet = new TypeInfo({
    context: toGenerateContext(),
    ...inline(new OasObject(fillers.OasObject)),
    required: false
  })

  assertEquals(snippet.toString(), '`object`')
})

Deno.test('TypeInfo - appends format and required modifiers in order', () => {
  const snippet = new TypeInfo({
    context: toGenerateContext(),
    ...inline(new OasString({ ...fillers.OasString, format: new Present('date-time') })),
    required: true
  })

  assertEquals(snippet.toString(), '`string` date-time required')
})

Deno.test('TypeInfo - renders format, nullable and required in source order', () => {
  const snippet = new TypeInfo({
    context: toGenerateContext(),
    ...inline(new OasString({ ...fillers.OasString, format: new Present('email'), nullable: true })),
    required: true
  })

  assertEquals(snippet.toString(), '`string` email nullable required')
})

Deno.test('TypeInfo - composes the enum list after the modifiers', () => {
  const snippet = new TypeInfo({
    context: toGenerateContext(),
    ...inline(new OasString({ ...fillers.OasString, enums: new Present(['active', 'inactive']) })),
    required: true
  })

  assertEquals(snippet.toString(), '`string` required (`active`, `inactive`)')
})

Deno.test('TypeInfo - writes each enum value through String(), and no group for an empty enum', () => {
  const context = toGenerateContext()
  const numbers = new OasInteger({ ...fillers.OasInteger, enums: new Present([1, 2]) })
  const empty = new OasString({ ...fillers.OasString, enums: new Present([]) })

  assertEquals(new TypeInfo({ context, ...inline(numbers), required: undefined }).toString(), '`integer` (`1`, `2`)')
  // The trap: an empty group would write `()` and a second space.
  assertEquals(new TypeInfo({ context, ...inline(empty), required: true }).toString(), '`string` required')
})

Deno.test('TypeInfo - writes an object enum value and an object default as JSON', () => {
  const snippet = new TypeInfo({
    context: toGenerateContext(),
    ...inline(new OasObject({ ...fillers.OasObject, default: new Present({ a: 1 }), enums: new Present([{ a: 1 }, { b: 2 }]) })),
    required: false
  })

  assertEquals(snippet.toString(), '`object` (`{"a":1}`, `{"b":2}`) (default: `{"a":1}`)')
})

Deno.test('TypeInfo - writes the object default of a union as JSON', () => {
  const snippet = new TypeInfo({
    context: toGenerateContext(),
    ...inline(
      new OasUnion({
        ...fillers.OasUnion,
        members: [new OasString(fillers.OasString), new OasNumber(fillers.OasNumber)],
        default: new Present({ a: [1, 2] })
      })
    ),
    required: false
  })

  assertEquals(snippet.toString(), '`union` (default: `{"a":[1,2]}`)')
})

Deno.test('TypeInfo - renders an array as the item type with []', () => {
  const snippet = new TypeInfo({
    context: toGenerateContext(),
    ...inline(new OasArray({ ...fillers.OasArray, items: new OasString(fillers.OasString) })),
    required: false
  })

  assertEquals(snippet.toString(), '`string[]`')
})

Deno.test('TypeInfo - a boolean shows its default, a nullable union its flag, an unknown only its type', () => {
  const context = toGenerateContext()
  const toInfo = (schema: OasSchema, required: boolean) =>
    `${new TypeInfo({ context, ...inline(schema), required })}`

  assertEquals(toInfo(new OasBoolean({ ...fillers.OasBoolean, default: new Present(true) }), true), '`boolean` required (default: `true`)')
  assertEquals(
    toInfo(new OasUnion({ ...fillers.OasUnion, members: [new OasString(fillers.OasString), new OasInteger(fillers.OasInteger)], nullable: true }), false),
    '`union` nullable'
  )
  assertEquals(toInfo(new OasUnknown(fillers.OasUnknown), false), '`unknown`')
})

Deno.test('TypeInfo - an array shows its item counts and whether its items are unique', () => {
  const snippet = new TypeInfo({
    context: toGenerateContext(),
    ...inline(new OasArray({ ...fillers.OasArray, items: new OasString(fillers.OasString), minItems: new Present(1), uniqueItems: true })),
    required: false
  })

  assertEquals(snippet.toString(), '`string[]` (min items: 1, unique items)')
})

Deno.test('TypeInfo - a schema type it has no case for fails and names the type', () => {
  // As if core had added a type after this snippet was written.
  const schema = Object.assign(new OasString(fillers.OasString), { type: 'tuple' })

  assertThrows(
    () => new TypeInfo({ context: toGenerateContext(), ...inline(schema), required: true }),
    Error,
    'Unhandled schema type: tuple'
  )
})

Deno.test('TypeInfo - writes no empty format and no null default, and shows write-only', () => {
  const snippet = new TypeInfo({
    context: toGenerateContext(),
    ...inline(new OasString({ ...fillers.OasString, format: new Present(''), nullable: true, writeOnly: true, default: new Present(null) })),
    required: false
  })

  assertEquals(snippet.toString(), '`string` nullable write-only')
})

Deno.test('TypeInfo - a number shows its multiple, an array its maximum items, an object its property counts', () => {
  const context = toGenerateContext()
  const toInfo = (schema: OasSchema) => `${new TypeInfo({ context, ...inline(schema), required: false })}`

  assertEquals(toInfo(new OasNumber({ ...fillers.OasNumber, multipleOf: new Present(5) })), '`number` (multiple of: 5)')
  assertEquals(
    toInfo(new OasArray({ ...fillers.OasArray, items: new OasString(fillers.OasString), maxItems: new Present(3) })),
    '`string[]` (max items: 3)'
  )
  assertEquals(
    toInfo(new OasObject({ ...fillers.OasObject, minProperties: new Present(1), maxProperties: new Present(4) })),
    '`object` (min properties: 1, max properties: 4)'
  )
})
