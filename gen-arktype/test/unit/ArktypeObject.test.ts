import { normalizeWorkspacePath } from '@skmtc/core/normalizeWorkspacePath'
import { assertEquals } from '@std/assert'
import { ArktypeObject } from '@skmtc/gen-arktype'
import { OasObject } from '@skmtc/core/OasObject'
import { OasString } from '@skmtc/core/OasString'
import { OasNumber } from '@skmtc/core/OasNumber'
import { toGenerateContext } from '../helpers/toGenerateContext.ts'
import { toGeneratorOnlyKey } from '@skmtc/core/GeneratorKeys'
import { nothing, Present } from '@skmtc/core/Nothing'
import arktypeEntry from '@skmtc/gen-arktype'
import { fillers } from '@skmtc/core/testing'

Deno.test('ArktypeObject - simple object with required properties', () => {
  const arktypeObject = new ArktypeObject({
    context: toGenerateContext(),
    objectSchema: new OasObject({
      ...fillers.OasObject,
      properties: {
        name: new OasString({ ...fillers.OasString, enums: nothing, format: nothing }),
        age: new OasNumber(fillers.OasNumber)
      },
      required: ['name', 'age'],
      additionalProperties: nothing
    }),
    modifiers: { required: true, nullable: false },
    generatorKey: toGeneratorOnlyKey({ generatorId: arktypeEntry.id }),
    destinationPath: normalizeWorkspacePath('/test')
  })

  assertEquals(arktypeObject.toString(), '{ name: "string", age: "number" }')
})

Deno.test('ArktypeObject - object with optional properties', () => {
  const arktypeObject = new ArktypeObject({
    context: toGenerateContext(),
    objectSchema: new OasObject({
      ...fillers.OasObject,
      properties: {
        name: new OasString({ ...fillers.OasString, enums: nothing, format: nothing }),
        age: new OasNumber(fillers.OasNumber)
      },
      required: ['name'],
      additionalProperties: nothing
    }),
    modifiers: { required: true, nullable: false },
    generatorKey: toGeneratorOnlyKey({ generatorId: arktypeEntry.id }),
    destinationPath: normalizeWorkspacePath('/test')
  })

  assertEquals(arktypeObject.toString(), '{ name: "string", "age?": "number" }')
})

Deno.test('ArktypeObject - empty object', () => {
  const arktypeObject = new ArktypeObject({
    context: toGenerateContext(),
    objectSchema: new OasObject({
      ...fillers.OasObject,
      properties: {},
      required: [],
      additionalProperties: nothing
    }),
    modifiers: { required: true, nullable: false },
    generatorKey: toGeneratorOnlyKey({ generatorId: arktypeEntry.id }),
    destinationPath: normalizeWorkspacePath('/test')
  })

  assertEquals(arktypeObject.toString(), '{}')
})

Deno.test('ArktypeObject - object with additionalProperties', () => {
  const arktypeObject = new ArktypeObject({
    context: toGenerateContext(),
    objectSchema: new OasObject({
      ...fillers.OasObject,
      properties: {},
      required: [],
      additionalProperties: new Present(new OasString({ ...fillers.OasString, enums: nothing, format: nothing }))
    }),
    modifiers: { required: true, nullable: false },
    generatorKey: toGeneratorOnlyKey({ generatorId: arktypeEntry.id }),
    destinationPath: normalizeWorkspacePath('/test')
  })

  assertEquals(arktypeObject.toString(), '{ "[string]": "string" }')
})

Deno.test('ArktypeObject - object with properties and additionalProperties', () => {
  const arktypeObject = new ArktypeObject({
    context: toGenerateContext(),
    objectSchema: new OasObject({
      ...fillers.OasObject,
      properties: {
        name: new OasString({ ...fillers.OasString, enums: nothing, format: nothing })
      },
      required: ['name'],
      additionalProperties: new Present(new OasNumber(fillers.OasNumber))
    }),
    modifiers: { required: true, nullable: false },
    generatorKey: toGeneratorOnlyKey({ generatorId: arktypeEntry.id }),
    destinationPath: normalizeWorkspacePath('/test')
  })

  assertEquals(arktypeObject.toString(), '{ name: "string", "[/^(?!(?:name)$)/]": "number" }')
})

Deno.test('ArktypeObject - nullable object', () => {
  const arktypeObject = new ArktypeObject({
    context: toGenerateContext(),
    objectSchema: new OasObject({
      ...fillers.OasObject,
      properties: {
        name: new OasString({ ...fillers.OasString, enums: nothing, format: nothing })
      },
      required: ['name'],
      additionalProperties: nothing
    }),
    modifiers: { required: true, nullable: true },
    generatorKey: toGeneratorOnlyKey({ generatorId: arktypeEntry.id }),
    destinationPath: normalizeWorkspacePath('/test')
  })

  assertEquals(arktypeObject.toString(), '[{ name: "string" }, "|", "null"]')
})

Deno.test('ArktypeObject - optional object', () => {
  const arktypeObject = new ArktypeObject({
    context: toGenerateContext(),
    objectSchema: new OasObject({
      ...fillers.OasObject,
      properties: {
        name: new OasString({ ...fillers.OasString, enums: nothing, format: nothing })
      },
      required: ['name'],
      additionalProperties: nothing
    }),
    modifiers: { required: false, nullable: false },
    generatorKey: toGeneratorOnlyKey({ generatorId: arktypeEntry.id }),
    destinationPath: normalizeWorkspacePath('/test')
  })

  assertEquals(arktypeObject.toString(), '[{ name: "string" }, "|", "undefined"]')
})
