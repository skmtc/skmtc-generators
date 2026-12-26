import { assertEquals } from '@std/assert'
import { TsArray } from '../../src/TsArray.ts'
import { toGeneratorOnlyKey } from '@skmtc/core/GeneratorKeys'
import { OasNumber } from '@skmtc/core/OasNumber'
import { OasString } from '@skmtc/core/OasString'
import { nothing } from '@skmtc/core/Nothing'
import { toGenerateContext } from '../helpers/toGenerateContext.ts'
import { fillers } from '@skmtc/core/testing'

Deno.test('TsArray - array of strings', () => {
  const tsArray = new TsArray({
    context: toGenerateContext(),
    destinationPath: '/test',
    items: new OasString({ ...fillers.OasString, enums: nothing, format: nothing }),
    modifiers: { required: true },
    generatorKey: toGeneratorOnlyKey({ generatorId: '@skmtc/gen-typescript' })
  })

  assertEquals(tsArray.toString(), 'Array<string>')
})

Deno.test('TsArray - nullable array', () => {
  const tsArray = new TsArray({
    context: toGenerateContext(),
    destinationPath: '/test',
    items: new OasNumber(fillers.OasNumber),
    modifiers: { required: true, nullable: true },
    generatorKey: toGeneratorOnlyKey({ generatorId: '@skmtc/gen-typescript' })
  })

  assertEquals(tsArray.toString(), 'Array<number> | null')
})

Deno.test('TsArray - optional array', () => {
  const tsArray = new TsArray({
    context: toGenerateContext(),
    destinationPath: '/test',
    items: new OasString(fillers.OasString),
    modifiers: { required: false },
    generatorKey: toGeneratorOnlyKey({ generatorId: '@skmtc/gen-typescript' })
  })

  assertEquals(tsArray.toString(), 'Array<string> | undefined')
})
