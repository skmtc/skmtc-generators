import { normalizeWorkspacePath } from '@skmtc/core/normalizeWorkspacePath'
import { assertEquals } from '@std/assert'
import { ArktypeUnion } from '@skmtc/gen-arktype'
import { OasString } from '@skmtc/core/OasString'
import { OasNumber } from '@skmtc/core/OasNumber'
import { OasBoolean } from '@skmtc/core/OasBoolean'
import { toGenerateContext } from '../helpers/toGenerateContext.ts'
import { OasUnion } from '@skmtc/core/OasUnion'
import { toGeneratorOnlyKey } from '@skmtc/core/GeneratorKeys'
import { nothing } from '@skmtc/core/Nothing'
import arktypeEntry from '@skmtc/gen-arktype'
import { fillers } from '@skmtc/core/testing'

Deno.test('ArktypeUnion - simple union with two types', () => {
  const arktypeUnion = new ArktypeUnion({
    context: toGenerateContext(),
    schema: new OasUnion({ ...fillers.OasUnion, members: [new OasString({ ...fillers.OasString, enums: nothing, format: nothing }), new OasNumber(fillers.OasNumber)] }),
    modifiers: { required: true, nullable: false },
    generatorKey: toGeneratorOnlyKey({ generatorId: arktypeEntry.id }),
    destinationPath: normalizeWorkspacePath('/test')
  })

  assertEquals(arktypeUnion.toString(), '"string | number"')
})

Deno.test('ArktypeUnion - union with three types', () => {
  const arktypeUnion = new ArktypeUnion({
    context: toGenerateContext(),
    schema: new OasUnion({
      ...fillers.OasUnion,
      members: [
        new OasString({ ...fillers.OasString, enums: nothing, format: nothing }),
        new OasNumber(fillers.OasNumber),
        new OasBoolean(fillers.OasBoolean)
      ]
    }),
    modifiers: { required: true, nullable: false },
    generatorKey: toGeneratorOnlyKey({ generatorId: arktypeEntry.id }),
    destinationPath: normalizeWorkspacePath('/test')
  })

  assertEquals(arktypeUnion.toString(), '"string | number | boolean"')
})

Deno.test('ArktypeUnion - nullable union', () => {
  const arktypeUnion = new ArktypeUnion({
    context: toGenerateContext(),
    schema: new OasUnion({ ...fillers.OasUnion, members: [new OasString({ ...fillers.OasString, enums: nothing, format: nothing }), new OasNumber(fillers.OasNumber)] }),
    modifiers: { required: true, nullable: true },
    generatorKey: toGeneratorOnlyKey({ generatorId: arktypeEntry.id }),
    destinationPath: normalizeWorkspacePath('/test')
  })

  assertEquals(arktypeUnion.toString(), '"string | number | null"')
})

Deno.test('ArktypeUnion - optional union', () => {
  const arktypeUnion = new ArktypeUnion({
    context: toGenerateContext(),
    schema: new OasUnion({ ...fillers.OasUnion, members: [new OasString({ ...fillers.OasString, enums: nothing, format: nothing }), new OasNumber(fillers.OasNumber)] }),
    modifiers: { required: false, nullable: false },
    generatorKey: toGeneratorOnlyKey({ generatorId: arktypeEntry.id }),
    destinationPath: normalizeWorkspacePath('/test')
  })

  assertEquals(arktypeUnion.toString(), '"string | number | undefined"')
})
