import { normalizeWorkspacePath } from '@skmtc/core/normalizeWorkspacePath'
import { assertEquals } from '@std/assert'
import { ArktypeArray } from '@skmtc/gen-arktype'
import { OasString } from '@skmtc/core/OasString'
import { toGenerateContext } from '../helpers/toGenerateContext.ts'
import { OasArray } from '@skmtc/core/OasArray'
import { toGeneratorOnlyKey } from '@skmtc/core/GeneratorKeys'
import { nothing } from '@skmtc/core/Nothing'
import arktypeEntry from '@skmtc/gen-arktype'
import { fillers } from '@skmtc/core/testing'

Deno.test('ArktypeArray - array of strings', () => {
  const arktypeArray = new ArktypeArray({
    context: toGenerateContext(),
    schema: new OasArray({ ...fillers.OasArray, items: new OasString({ ...fillers.OasString, enums: nothing, format: nothing }) }),
    modifiers: { required: true, nullable: false },
    generatorKey: toGeneratorOnlyKey({ generatorId: arktypeEntry.id }),
    destinationPath: normalizeWorkspacePath('/test')
  })

  assertEquals(arktypeArray.toString(), '"string[]"')
})

Deno.test('ArktypeArray - nullable array', () => {
  const arktypeArray = new ArktypeArray({
    context: toGenerateContext(),
    schema: new OasArray({ ...fillers.OasArray, items: new OasString({ ...fillers.OasString, enums: nothing, format: nothing }) }),
    modifiers: { required: true, nullable: true },
    generatorKey: toGeneratorOnlyKey({ generatorId: arktypeEntry.id }),
    destinationPath: normalizeWorkspacePath('/test')
  })

  assertEquals(arktypeArray.toString(), '"string[] | null"')
})

Deno.test('ArktypeArray - optional array', () => {
  const arktypeArray = new ArktypeArray({
    context: toGenerateContext(),
    schema: new OasArray({ ...fillers.OasArray, items: new OasString({ ...fillers.OasString, enums: nothing, format: nothing }) }),
    modifiers: { required: false, nullable: false },
    generatorKey: toGeneratorOnlyKey({ generatorId: arktypeEntry.id }),
    destinationPath: normalizeWorkspacePath('/test')
  })

  assertEquals(arktypeArray.toString(), '"string[] | undefined"')
})
