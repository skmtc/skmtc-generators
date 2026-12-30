import { assertEquals } from '@std/assert'
import { TsObject } from '../../src/TsObject.ts'
import { toGeneratorOnlyKey, OasString, OasNumber, OasObject } from '@skmtc/core'
import { toGenerateContext } from '../helpers/toGenerateContext.ts'

Deno.test('TsObject - simple object with required properties', () => {
  const oasObject = new OasObject({
    ...OasObject.filler,
    properties: {
      id: new OasString(OasString.filler),
      name: new OasString(OasString.filler)
    },
    required: ['id', 'name']
  })

  const tsObject = new TsObject({
    context: toGenerateContext(),
    destinationPath: '/test',
    value: oasObject,
    modifiers: { required: true },
    generatorKey: toGeneratorOnlyKey({ generatorId: '@skmtc/gen-cli-typescript' })
  })

  assertEquals(tsObject.toString(), '{id: string, name: string}')
})

Deno.test('TsObject - object with optional properties', () => {
  const oasObject = new OasObject({
    ...OasObject.filler,
    properties: {
      id: new OasString(OasString.filler),
      name: new OasString(OasString.filler),
      age: new OasNumber({ ...OasNumber.filler, nullable: true })
    },
    required: ['id']
  })

  const tsObject = new TsObject({
    context: toGenerateContext(),
    destinationPath: '/test',
    value: oasObject,
    modifiers: { required: true },
    generatorKey: toGeneratorOnlyKey({ generatorId: '@skmtc/gen-cli-typescript' })
  })

  assertEquals(
    tsObject.toString(),
    '{id: string, name?: string | undefined, age?: (number | null) | undefined}'
  )
})

Deno.test('TsObject - empty object', () => {
  const oasObject = new OasObject(OasObject.filler)

  const tsObject = new TsObject({
    context: toGenerateContext(),
    destinationPath: '/test',
    value: oasObject,
    modifiers: { required: true },
    generatorKey: toGeneratorOnlyKey({ generatorId: '@skmtc/gen-cli-typescript' })
  })

  assertEquals(tsObject.toString(), 'Record<string, never>')
})

Deno.test('TsObject - object with additionalProperties', () => {
  const oasObject = new OasObject({
    ...OasObject.filler,
    additionalProperties: new OasString(OasString.filler)
  })

  const tsObject = new TsObject({
    context: toGenerateContext(),
    destinationPath: '/test',
    value: oasObject,
    modifiers: { required: true },
    generatorKey: toGeneratorOnlyKey({ generatorId: '@skmtc/gen-cli-typescript' })
  })

  assertEquals(tsObject.toString(), 'Record<string, string>')
})

Deno.test('TsObject - object with properties and additionalProperties', () => {
  const oasObject = new OasObject({
    ...OasObject.filler,
    properties: {
      id: new OasString(OasString.filler)
    },
    required: ['id'],
    additionalProperties: new OasNumber(OasNumber.filler)
  })

  const tsObject = new TsObject({
    context: toGenerateContext(),
    destinationPath: '/test',
    value: oasObject,
    modifiers: { required: true },
    generatorKey: toGeneratorOnlyKey({ generatorId: '@skmtc/gen-cli-typescript' })
  })

  assertEquals(tsObject.toString(), '{id: string} | Record<string, number>')
})

Deno.test('TsObject - nullable object', () => {
  const oasObject = new OasObject({
    ...OasObject.filler,
    properties: {
      name: new OasString(OasString.filler)
    },
    required: ['name']
  })

  const tsObject = new TsObject({
    context: toGenerateContext(),
    destinationPath: '/test',
    value: oasObject,
    modifiers: { required: true, nullable: true },
    generatorKey: toGeneratorOnlyKey({ generatorId: '@skmtc/gen-cli-typescript' })
  })

  assertEquals(tsObject.toString(), '{name: string} | null')
})

Deno.test('TsObject - optional object', () => {
  const oasObject = new OasObject({
    ...OasObject.filler,
    properties: {
      value: new OasString(OasString.filler)
    },
    required: ['value']
  })

  const tsObject = new TsObject({
    context: toGenerateContext(),
    destinationPath: '/test',
    value: oasObject,
    modifiers: { required: false },
    generatorKey: toGeneratorOnlyKey({ generatorId: '@skmtc/gen-cli-typescript' })
  })

  assertEquals(tsObject.toString(), '{value: string} | undefined')
})
