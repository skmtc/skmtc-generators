import { assertEquals } from '@std/assert'
import { ValibotArray } from '../../src/ValibotArray.ts'
import { OasString } from '@skmtc/core/OasString'
import { toGenerateContext } from '../helpers/toGenerateContext.ts'
import { toGeneratorOnlyKey } from '@skmtc/core/GeneratorKeys'
import { nothing } from '@skmtc/core/Nothing'
import { fillers } from '@skmtc/core/testing'

Deno.test('ValibotArray - array of strings', () => {
  const valibotArray = new ValibotArray({
    context: toGenerateContext(),
    items: new OasString({ ...fillers.OasString, enums: nothing, format: nothing }),
    modifiers: { required: true },
    generatorKey: toGeneratorOnlyKey({ generatorId: '@skmtc/gen-valibot' }),
    destinationPath: '/test'
  })

  assertEquals(valibotArray.toString(), 'v.array(v.string())')
})

Deno.test('ValibotArray - nullable array', () => {
  const valibotArray = new ValibotArray({
    context: toGenerateContext(),
    items: new OasString({ ...fillers.OasString, enums: nothing, format: nothing }),
    modifiers: { required: true, nullable: true },
    generatorKey: toGeneratorOnlyKey({ generatorId: '@skmtc/gen-valibot' }),
    destinationPath: '/test'
  })

  assertEquals(valibotArray.toString(), 'v.nullable(v.array(v.string()))')
})

Deno.test('ValibotArray - optional array', () => {
  const valibotArray = new ValibotArray({
    context: toGenerateContext(),
    items: new OasString({ ...fillers.OasString, enums: nothing, format: nothing }),
    modifiers: { required: false },
    generatorKey: toGeneratorOnlyKey({ generatorId: '@skmtc/gen-valibot' }),
    destinationPath: '/test'
  })

  assertEquals(valibotArray.toString(), 'v.optional(v.array(v.string()))')
})
