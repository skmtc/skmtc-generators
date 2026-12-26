import { assertEquals } from '@std/assert'
import { ArktypeUnion } from '@skmtc/gen-arktype'
import { OasString } from '@skmtc/core/OasString'
import { OasNumber } from '@skmtc/core/OasNumber'
import { OasBoolean } from '@skmtc/core/OasBoolean'
import { toGenerateContext } from '../helpers/toGenerateContext.ts'
import { toGeneratorOnlyKey } from '@skmtc/core/GeneratorKeys'
import { nothing } from '@skmtc/core/Nothing'
import arktypeEntry from '@skmtc/gen-arktype'
import { fillers } from '@skmtc/core/testing'

Deno.test('ArktypeUnion - simple union with two types', () => {
  const arktypeUnion = new ArktypeUnion({
    context: toGenerateContext(),
    members: [new OasString({ ...fillers.OasString, enums: nothing, format: nothing }), new OasNumber(fillers.OasNumber)],
    discriminator: undefined,
    modifiers: { required: true },
    generatorKey: toGeneratorOnlyKey({ generatorId: arktypeEntry.id }),
    destinationPath: '/test'
  })

  assertEquals(arktypeUnion.toString(), '"string | number"')
})

Deno.test('ArktypeUnion - union with three types', () => {
  const arktypeUnion = new ArktypeUnion({
    context: toGenerateContext(),
    members: [
      new OasString({ ...fillers.OasString, enums: nothing, format: nothing }),
      new OasNumber(fillers.OasNumber),
      new OasBoolean(fillers.OasBoolean)
    ],
    discriminator: undefined,
    modifiers: { required: true },
    generatorKey: toGeneratorOnlyKey({ generatorId: arktypeEntry.id }),
    destinationPath: '/test'
  })

  assertEquals(arktypeUnion.toString(), '"string | number | boolean"')
})

Deno.test('ArktypeUnion - nullable union', () => {
  const arktypeUnion = new ArktypeUnion({
    context: toGenerateContext(),
    members: [new OasString({ ...fillers.OasString, enums: nothing, format: nothing }), new OasNumber(fillers.OasNumber)],
    discriminator: undefined,
    modifiers: { required: true, nullable: true },
    generatorKey: toGeneratorOnlyKey({ generatorId: arktypeEntry.id }),
    destinationPath: '/test'
  })

  assertEquals(arktypeUnion.toString(), '"string | number | null"')
})

Deno.test('ArktypeUnion - optional union', () => {
  const arktypeUnion = new ArktypeUnion({
    context: toGenerateContext(),
    members: [new OasString({ ...fillers.OasString, enums: nothing, format: nothing }), new OasNumber(fillers.OasNumber)],
    discriminator: undefined,
    modifiers: { required: false },
    generatorKey: toGeneratorOnlyKey({ generatorId: arktypeEntry.id }),
    destinationPath: '/test'
  })

  assertEquals(arktypeUnion.toString(), '"string | number | undefined"')
})
