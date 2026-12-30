import { normalizeWorkspacePath } from '@skmtc/core/normalizeWorkspacePath'
import { assertEquals } from '@std/assert'
import { ArktypeNumber } from '@skmtc/gen-arktype'
import { toGenerateContext } from '../helpers/toGenerateContext.ts'
import { OasNumber } from '@skmtc/core/OasNumber'
import { fillers } from '@skmtc/core/testing'
import { toGeneratorOnlyKey } from '@skmtc/core/GeneratorKeys'
import arktypeEntry from '@skmtc/gen-arktype'

Deno.test('ArktypeNumber - basic number type', () => {
  const arktypeNumber = new ArktypeNumber({
    context: toGenerateContext(),
    schema: new OasNumber(fillers.OasNumber),
    modifiers: { required: true, nullable: false },
    generatorKey: toGeneratorOnlyKey({ generatorId: arktypeEntry.id }),
    destinationPath: normalizeWorkspacePath('/test')
  })

  assertEquals(arktypeNumber.toString(), '"number"')
})

Deno.test('ArktypeNumber - nullable number', () => {
  const arktypeNumber = new ArktypeNumber({
    context: toGenerateContext(),
    schema: new OasNumber(fillers.OasNumber),
    modifiers: { required: true, nullable: true },
    generatorKey: toGeneratorOnlyKey({ generatorId: arktypeEntry.id }),
    destinationPath: normalizeWorkspacePath('/test')
  })

  assertEquals(arktypeNumber.toString(), '"number | null"')
})

Deno.test('ArktypeNumber - optional number', () => {
  const arktypeNumber = new ArktypeNumber({
    context: toGenerateContext(),
    schema: new OasNumber(fillers.OasNumber),
    modifiers: { required: false, nullable: false },
    generatorKey: toGeneratorOnlyKey({ generatorId: arktypeEntry.id }),
    destinationPath: normalizeWorkspacePath('/test')
  })

  assertEquals(arktypeNumber.toString(), '"number | undefined"')
})

Deno.test('ArktypeNumber - optional and nullable number', () => {
  const arktypeNumber = new ArktypeNumber({
    context: toGenerateContext(),
    schema: new OasNumber(fillers.OasNumber),
    modifiers: { required: false, nullable: true },
    generatorKey: toGeneratorOnlyKey({ generatorId: arktypeEntry.id }),
    destinationPath: normalizeWorkspacePath('/test')
  })

  assertEquals(arktypeNumber.toString(), '"number | null | undefined"')
})
