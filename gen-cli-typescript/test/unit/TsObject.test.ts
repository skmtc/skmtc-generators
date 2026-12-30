import { normalizeWorkspacePath } from '@skmtc/core/normalizeWorkspacePath'
import { assertEquals } from '@std/assert'
import { TsObject } from '../../src/TsObject.ts'
import { toGeneratorOnlyKey } from '@skmtc/core/GeneratorKeys'
import { OasString } from '@skmtc/core/OasString'
import { OasNumber } from '@skmtc/core/OasNumber'
import { OasObject } from '@skmtc/core/OasObject'
import { CustomValue } from '@skmtc/core/CustomValue'
import { Present } from '@skmtc/core/Nothing'
import { toGenerateContext } from '../helpers/toGenerateContext.ts'
import { fillers } from '@skmtc/core/testing'

Deno.test('TsObject - simple object with required properties', () => {
  const oasObject = new OasObject({
    ...fillers.OasObject,
    properties: {
      id: new OasString(fillers.OasString),
      name: new OasString(fillers.OasString)
    },
    required: ['id', 'name']
  })

  const tsObject = new TsObject({
    context: toGenerateContext(),
    destinationPath: normalizeWorkspacePath('/test'),
    value: oasObject,
    modifiers: { required: true, nullable: false },
    generatorKey: toGeneratorOnlyKey({ generatorId: '@skmtc/gen-cli-typescript' })
  })

  assertEquals(tsObject.toString(), '{id: string, name: string}')
})

Deno.test('TsObject - object with optional properties', () => {
  const oasObject = new OasObject({
    ...fillers.OasObject,
    properties: {
      id: new OasString(fillers.OasString),
      name: new OasString(fillers.OasString),
      age: new OasNumber({ ...fillers.OasNumber, nullable: true })
    },
    required: ['id']
  })

  const tsObject = new TsObject({
    context: toGenerateContext(),
    destinationPath: normalizeWorkspacePath('/test'),
    value: oasObject,
    modifiers: { required: true, nullable: false },
    generatorKey: toGeneratorOnlyKey({ generatorId: '@skmtc/gen-cli-typescript' })
  })

  assertEquals(
    tsObject.toString(),
    '{id: string, name?: string | undefined, age?: (number | null) | undefined}'
  )
})

// A `CustomValue` has no modifiers: the object's `required` decides the key.
Deno.test('TsObject - a custom value that is not required has an optional key', () => {
  const context = toGenerateContext()

  const oasObject = new OasObject({
    ...fillers.OasObject,
    properties: {
      onChange: new CustomValue({ context, value: '() => void' }),
      'place-holder': new CustomValue({ context, value: 'string' })
    },
    required: ['onChange']
  })

  const tsObject = new TsObject({
    context,
    destinationPath: normalizeWorkspacePath('/test'),
    value: oasObject,
    modifiers: { required: true, nullable: false },
    generatorKey: toGeneratorOnlyKey({ generatorId: '@skmtc/gen-cli-typescript' })
  })

  assertEquals(tsObject.toString(), `{onChange: () => void, 'place-holder'?: string}`)
})

Deno.test('TsObject - empty object', () => {
  const oasObject = new OasObject(fillers.OasObject)

  const tsObject = new TsObject({
    context: toGenerateContext(),
    destinationPath: normalizeWorkspacePath('/test'),
    value: oasObject,
    modifiers: { required: true, nullable: false },
    generatorKey: toGeneratorOnlyKey({ generatorId: '@skmtc/gen-cli-typescript' })
  })

  assertEquals(tsObject.toString(), 'Record<string, never>')
})

Deno.test('TsObject - object with additionalProperties', () => {
  const oasObject = new OasObject({
    ...fillers.OasObject,
    additionalProperties: new Present(new OasString(fillers.OasString))
  })

  const tsObject = new TsObject({
    context: toGenerateContext(),
    destinationPath: normalizeWorkspacePath('/test'),
    value: oasObject,
    modifiers: { required: true, nullable: false },
    generatorKey: toGeneratorOnlyKey({ generatorId: '@skmtc/gen-cli-typescript' })
  })

  assertEquals(tsObject.toString(), 'Record<string, string>')
})

Deno.test('TsObject - object with properties and additionalProperties', () => {
  const oasObject = new OasObject({
    ...fillers.OasObject,
    properties: {
      id: new OasString(fillers.OasString)
    },
    required: ['id'],
    additionalProperties: new Present(new OasNumber(fillers.OasNumber))
  })

  const tsObject = new TsObject({
    context: toGenerateContext(),
    destinationPath: normalizeWorkspacePath('/test'),
    value: oasObject,
    modifiers: { required: true, nullable: false },
    generatorKey: toGeneratorOnlyKey({ generatorId: '@skmtc/gen-cli-typescript' })
  })

  assertEquals(tsObject.toString(), '{id: string} | Record<string, number>')
})

Deno.test('TsObject - nullable object', () => {
  const oasObject = new OasObject({
    ...fillers.OasObject,
    properties: {
      name: new OasString(fillers.OasString)
    },
    required: ['name']
  })

  const tsObject = new TsObject({
    context: toGenerateContext(),
    destinationPath: normalizeWorkspacePath('/test'),
    value: oasObject,
    modifiers: { required: true, nullable: true },
    generatorKey: toGeneratorOnlyKey({ generatorId: '@skmtc/gen-cli-typescript' })
  })

  assertEquals(tsObject.toString(), '{name: string} | null')
})

Deno.test('TsObject - optional object', () => {
  const oasObject = new OasObject({
    ...fillers.OasObject,
    properties: {
      value: new OasString(fillers.OasString)
    },
    required: ['value']
  })

  const tsObject = new TsObject({
    context: toGenerateContext(),
    destinationPath: normalizeWorkspacePath('/test'),
    value: oasObject,
    modifiers: { required: false, nullable: false },
    generatorKey: toGeneratorOnlyKey({ generatorId: '@skmtc/gen-cli-typescript' })
  })

  assertEquals(tsObject.toString(), '{value: string} | undefined')
})
