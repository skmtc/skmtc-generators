import { assertEquals } from '@std/assert'
import { TsNumber } from '../../src/TsNumber.ts'
import { toGenerateContext } from '../helpers/toGenerateContext.ts'
import { OasNumber } from '@skmtc/core/OasNumber'
import { fillers } from '@skmtc/core/testing'
import { toGeneratorOnlyKey } from '@skmtc/core/GeneratorKeys'

Deno.test('TsNumber - basic number type', () => {
  const tsNumber = new TsNumber({
    context: toGenerateContext(),
    schema: new OasNumber(fillers.OasNumber),
    modifiers: { required: true, nullable: false },
    generatorKey: toGeneratorOnlyKey({ generatorId: '@skmtc/gen-cli-typescript' })
  })

  assertEquals(tsNumber.toString(), 'number')
})

Deno.test('TsNumber - nullable number', () => {
  const tsNumber = new TsNumber({
    context: toGenerateContext(),
    schema: new OasNumber(fillers.OasNumber),
    modifiers: { required: true, nullable: true },
    generatorKey: toGeneratorOnlyKey({ generatorId: '@skmtc/gen-cli-typescript' })
  })

  assertEquals(tsNumber.toString(), 'number | null')
})

Deno.test('TsNumber - optional number', () => {
  const tsNumber = new TsNumber({
    context: toGenerateContext(),
    schema: new OasNumber(fillers.OasNumber),
    modifiers: { required: false, nullable: false },
    generatorKey: toGeneratorOnlyKey({ generatorId: '@skmtc/gen-cli-typescript' })
  })

  assertEquals(tsNumber.toString(), 'number | undefined')
})

Deno.test('TsNumber - optional and nullable number', () => {
  const tsNumber = new TsNumber({
    context: toGenerateContext(),
    schema: new OasNumber(fillers.OasNumber),
    modifiers: { required: false, nullable: true },
    generatorKey: toGeneratorOnlyKey({ generatorId: '@skmtc/gen-cli-typescript' })
  })

  assertEquals(tsNumber.toString(), '(number | null) | undefined')
})
