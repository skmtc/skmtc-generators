import { assertEquals } from '@std/assert'
import { ArktypeArray } from '@skmtc/gen-arktype'
import { OasString } from '@skmtc/core/OasString'
import { toGenerateContext } from '../helpers/toGenerateContext.ts'
import { toGeneratorOnlyKey } from '@skmtc/core/GeneratorKeys'
import { nothing } from '@skmtc/core/Nothing'
import arktypeEntry from '@skmtc/gen-arktype'
import { fillers } from '@skmtc/core/testing'

Deno.test('ArktypeArray - array of strings', () => {
  const arktypeArray = new ArktypeArray({
    context: toGenerateContext(),
    items: new OasString({ ...fillers.OasString, enums: nothing, format: nothing }),
    modifiers: { required: true },
    generatorKey: toGeneratorOnlyKey({ generatorId: arktypeEntry.id }),
    destinationPath: '/test'
  })

  assertEquals(arktypeArray.toString(), '"string[]"')
})

Deno.test('ArktypeArray - nullable array', () => {
  const arktypeArray = new ArktypeArray({
    context: toGenerateContext(),
    items: new OasString({ ...fillers.OasString, enums: nothing, format: nothing }),
    modifiers: { required: true, nullable: true },
    generatorKey: toGeneratorOnlyKey({ generatorId: arktypeEntry.id }),
    destinationPath: '/test'
  })

  assertEquals(arktypeArray.toString(), '"string[] | null"')
})

Deno.test('ArktypeArray - optional array', () => {
  const arktypeArray = new ArktypeArray({
    context: toGenerateContext(),
    items: new OasString({ ...fillers.OasString, enums: nothing, format: nothing }),
    modifiers: { required: false },
    generatorKey: toGeneratorOnlyKey({ generatorId: arktypeEntry.id }),
    destinationPath: '/test'
  })

  assertEquals(arktypeArray.toString(), '"string[] | undefined"')
})
