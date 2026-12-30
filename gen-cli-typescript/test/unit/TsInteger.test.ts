import { assertEquals } from '@std/assert'
import { TsInteger } from '../../src/TsInteger.ts'
import { toGeneratorOnlyKey } from '@skmtc/core/GeneratorKeys'
import { Present } from '@skmtc/core/Nothing'
import { OasInteger } from '@skmtc/core/OasInteger'
import { toGenerateContext } from '../helpers/toGenerateContext.ts'
import { fillers } from '@skmtc/core/testing'

const context = toGenerateContext()

const generatorKey = toGeneratorOnlyKey({ generatorId: '@skmtc/gen-cli-typescript' })

Deno.test('TsInteger - basic integer type', () => {
  const tsInteger = new TsInteger({
    context,
    integerSchema: new OasInteger(fillers.OasInteger),
    modifiers: { required: true, nullable: false },
    generatorKey
  })

  assertEquals(tsInteger.toString(), 'number')
})

Deno.test('TsInteger - with format', () => {
  const tsInteger = new TsInteger({
    context,
    integerSchema: new OasInteger({ ...fillers.OasInteger, format: new Present('int32') }),
    modifiers: { required: true, nullable: false },
    generatorKey
  })

  assertEquals(tsInteger.toString(), 'number')
})

Deno.test('TsInteger - nullable integer', () => {
  const tsInteger = new TsInteger({
    context,
    integerSchema: new OasInteger(fillers.OasInteger),
    modifiers: { required: true, nullable: true },
    generatorKey
  })

  assertEquals(tsInteger.toString(), 'number | null')
})

Deno.test('TsInteger - optional integer', () => {
  const tsInteger = new TsInteger({
    context,
    integerSchema: new OasInteger(fillers.OasInteger),
    modifiers: { required: false, nullable: false },
    generatorKey
  })

  assertEquals(tsInteger.toString(), 'number | undefined')
})
