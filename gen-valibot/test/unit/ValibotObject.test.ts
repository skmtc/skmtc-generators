import { normalizeWorkspacePath } from '@skmtc/core/normalizeWorkspacePath'
import { assertEquals } from '@std/assert'
import { ValibotObject } from '../../src/ValibotObject.ts'
import { OasObject } from '@skmtc/core/OasObject'
import { OasString } from '@skmtc/core/OasString'
import { OasNumber } from '@skmtc/core/OasNumber'
import { toGenerateContext } from '../helpers/toGenerateContext.ts'
import { toGeneratorOnlyKey } from '@skmtc/core/GeneratorKeys'
import { nothing, Present } from '@skmtc/core/Nothing'
import { fillers } from '@skmtc/core/testing'

Deno.test('ValibotObject - simple object with required properties', () => {
  const valibotObject = new ValibotObject({
    context: toGenerateContext(),
    objectSchema: new OasObject({
      ...fillers.OasObject,
      properties: {
        id: new OasString({ ...fillers.OasString, enums: nothing, format: nothing }),
        name: new OasString({ ...fillers.OasString, enums: nothing, format: nothing })
      },
      required: ['id', 'name'],
      additionalProperties: nothing
    }),
    modifiers: { required: true, nullable: false },
    generatorKey: toGeneratorOnlyKey({ generatorId: '@skmtc/gen-valibot' }),
    destinationPath: normalizeWorkspacePath('/test')
  })

  assertEquals(valibotObject.toString(), 'v.object({id: v.string(), name: v.string()})')
})

Deno.test('ValibotObject - object with optional properties', () => {
  const valibotObject = new ValibotObject({
    context: toGenerateContext(),
    objectSchema: new OasObject({
      ...fillers.OasObject,
      properties: {
        id: new OasString({ ...fillers.OasString, enums: nothing, format: nothing }),
        description: new OasString({ ...fillers.OasString, enums: nothing, format: nothing })
      },
      required: ['id'],
      additionalProperties: nothing
    }),
    modifiers: { required: true, nullable: false },
    generatorKey: toGeneratorOnlyKey({ generatorId: '@skmtc/gen-valibot' }),
    destinationPath: normalizeWorkspacePath('/test')
  })

  assertEquals(
    valibotObject.toString(),
    'v.object({id: v.string(), description: v.optional(v.string())})'
  )
})

Deno.test('ValibotObject - empty object', () => {
  const valibotObject = new ValibotObject({
    context: toGenerateContext(),
    objectSchema: new OasObject({
      ...fillers.OasObject,
      properties: {},
      required: [],
      additionalProperties: nothing
    }),
    modifiers: { required: true, nullable: false },
    generatorKey: toGeneratorOnlyKey({ generatorId: '@skmtc/gen-valibot' }),
    destinationPath: normalizeWorkspacePath('/test')
  })

  assertEquals(valibotObject.toString(), 'v.object({})')
})

Deno.test('ValibotObject - object with additionalProperties', () => {
  const valibotObject = new ValibotObject({
    context: toGenerateContext(),
    objectSchema: new OasObject({
      ...fillers.OasObject,
      properties: {},
      required: [],
      additionalProperties: new Present(new OasString({ ...fillers.OasString, enums: nothing, format: nothing }))
    }),
    modifiers: { required: true, nullable: false },
    generatorKey: toGeneratorOnlyKey({ generatorId: '@skmtc/gen-valibot' }),
    destinationPath: normalizeWorkspacePath('/test')
  })

  assertEquals(valibotObject.toString(), 'v.record(v.string(), v.string())')
})

Deno.test('ValibotObject - object with properties and additionalProperties', () => {
  const valibotObject = new ValibotObject({
    context: toGenerateContext(),
    objectSchema: new OasObject({
      ...fillers.OasObject,
      properties: {
        id: new OasString({ ...fillers.OasString, enums: nothing, format: nothing })
      },
      required: ['id'],
      additionalProperties: new Present(new OasNumber(fillers.OasNumber))
    }),
    modifiers: { required: true, nullable: false },
    generatorKey: toGeneratorOnlyKey({ generatorId: '@skmtc/gen-valibot' }),
    destinationPath: normalizeWorkspacePath('/test')
  })

  assertEquals(
    valibotObject.toString(),
    'v.objectWithRest({id: v.string()}, v.number())'
  )
})

Deno.test('ValibotObject - nullable object', () => {
  const valibotObject = new ValibotObject({
    context: toGenerateContext(),
    objectSchema: new OasObject({
      ...fillers.OasObject,
      properties: {
        id: new OasString({ ...fillers.OasString, enums: nothing, format: nothing })
      },
      required: ['id'],
      additionalProperties: nothing
    }),
    modifiers: { required: true, nullable: true },
    generatorKey: toGeneratorOnlyKey({ generatorId: '@skmtc/gen-valibot' }),
    destinationPath: normalizeWorkspacePath('/test')
  })

  assertEquals(valibotObject.toString(), 'v.nullable(v.object({id: v.string()}))')
})

Deno.test('ValibotObject - optional object', () => {
  const valibotObject = new ValibotObject({
    context: toGenerateContext(),
    objectSchema: new OasObject({
      ...fillers.OasObject,
      properties: {
        id: new OasString({ ...fillers.OasString, enums: nothing, format: nothing })
      },
      required: ['id'],
      additionalProperties: nothing
    }),
    modifiers: { required: false, nullable: false },
    generatorKey: toGeneratorOnlyKey({ generatorId: '@skmtc/gen-valibot' }),
    destinationPath: normalizeWorkspacePath('/test')
  })

  assertEquals(valibotObject.toString(), 'v.optional(v.object({id: v.string()}))')
})
