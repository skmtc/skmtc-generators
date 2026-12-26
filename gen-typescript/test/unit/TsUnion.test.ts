import { assertEquals } from '@std/assert'
import { TsUnion } from '../../src/TsUnion.ts'
import { toGeneratorOnlyKey } from '@skmtc/core/GeneratorKeys'
import { OasString } from '@skmtc/core/OasString'
import { OasNumber } from '@skmtc/core/OasNumber'
import { OasBoolean } from '@skmtc/core/OasBoolean'
import { OasDiscriminator } from '@skmtc/core/OasDiscriminator'
import { toGenerateContext } from '../helpers/toGenerateContext.ts'
import { fillers } from '@skmtc/core/testing'

Deno.test('TsUnion - simple union with two types', () => {
  const tsUnion = new TsUnion({
    context: toGenerateContext(),
    destinationPath: '/test',
    members: [new OasString(fillers.OasString), new OasNumber(fillers.OasNumber)],
    modifiers: { required: true },
    generatorKey: toGeneratorOnlyKey({ generatorId: '@skmtc/gen-typescript' })
  })

  assertEquals(tsUnion.toString(), 'string | number')
})

Deno.test('TsUnion - union with three types', () => {
  const tsUnion = new TsUnion({
    context: toGenerateContext(),
    destinationPath: '/test',
    members: [new OasString(fillers.OasString), new OasNumber(fillers.OasNumber), new OasBoolean(fillers.OasBoolean)],
    modifiers: { required: true },
    generatorKey: toGeneratorOnlyKey({ generatorId: '@skmtc/gen-typescript' })
  })

  assertEquals(tsUnion.toString(), 'string | number | boolean')
})

Deno.test('TsUnion - nullable union', () => {
  const tsUnion = new TsUnion({
    context: toGenerateContext(),
    destinationPath: '/test',
    members: [new OasString(fillers.OasString), new OasNumber(fillers.OasNumber)],
    modifiers: { required: true, nullable: true },
    generatorKey: toGeneratorOnlyKey({ generatorId: '@skmtc/gen-typescript' })
  })

  assertEquals(tsUnion.toString(), 'string | number | null')
})

Deno.test('TsUnion - optional union', () => {
  const tsUnion = new TsUnion({
    context: toGenerateContext(),
    destinationPath: '/test',
    members: [new OasString(fillers.OasString), new OasNumber(fillers.OasNumber)],
    modifiers: { required: false },
    generatorKey: toGeneratorOnlyKey({ generatorId: '@skmtc/gen-typescript' })
  })

  assertEquals(tsUnion.toString(), '(string | number) | undefined')
})

Deno.test('TsUnion - union with discriminator', () => {
  const tsUnion = new TsUnion({
    context: toGenerateContext(),
    destinationPath: '/test',
    members: [new OasString(fillers.OasString), new OasNumber(fillers.OasNumber)],
    discriminator: new OasDiscriminator({ propertyName: 'type' }),
    modifiers: { required: true },
    generatorKey: toGeneratorOnlyKey({ generatorId: '@skmtc/gen-typescript' })
  })

  // The discriminator is stored but doesn't affect string output in this implementation
  assertEquals(tsUnion.toString(), 'string | number')
  assertEquals(tsUnion.discriminator, 'type')
})
