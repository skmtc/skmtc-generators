import { normalizeWorkspacePath } from '@skmtc/core/normalizeWorkspacePath'
import { assertEquals } from '@std/assert'
import { ArktypeBoolean } from '@skmtc/gen-arktype'
import { toGenerateContext } from '../helpers/toGenerateContext.ts'
import { OasBoolean } from '@skmtc/core/OasBoolean'
import { fillers } from '@skmtc/core/testing'
import { toGeneratorOnlyKey } from '@skmtc/core/GeneratorKeys'
import arktypeEntry from '@skmtc/gen-arktype'

Deno.test('ArktypeBoolean - basic boolean type', () => {
  const arktypeBoolean = new ArktypeBoolean({
    context: toGenerateContext(),
    schema: new OasBoolean(fillers.OasBoolean),
    modifiers: { required: true, nullable: false },
    generatorKey: toGeneratorOnlyKey({ generatorId: arktypeEntry.id }),
    destinationPath: normalizeWorkspacePath('/test')
  })

  assertEquals(arktypeBoolean.toString(), '"boolean"')
})

Deno.test('ArktypeBoolean - nullable boolean', () => {
  const arktypeBoolean = new ArktypeBoolean({
    context: toGenerateContext(),
    schema: new OasBoolean(fillers.OasBoolean),
    modifiers: { required: true, nullable: true },
    generatorKey: toGeneratorOnlyKey({ generatorId: arktypeEntry.id }),
    destinationPath: normalizeWorkspacePath('/test')
  })

  assertEquals(arktypeBoolean.toString(), '"boolean | null"')
})

Deno.test('ArktypeBoolean - optional boolean', () => {
  const arktypeBoolean = new ArktypeBoolean({
    context: toGenerateContext(),
    schema: new OasBoolean(fillers.OasBoolean),
    modifiers: { required: false, nullable: false },
    generatorKey: toGeneratorOnlyKey({ generatorId: arktypeEntry.id }),
    destinationPath: normalizeWorkspacePath('/test')
  })

  assertEquals(arktypeBoolean.toString(), '"boolean | undefined"')
})

Deno.test('ArktypeBoolean - optional and nullable boolean', () => {
  const arktypeBoolean = new ArktypeBoolean({
    context: toGenerateContext(),
    schema: new OasBoolean(fillers.OasBoolean),
    modifiers: { required: false, nullable: true },
    generatorKey: toGeneratorOnlyKey({ generatorId: arktypeEntry.id }),
    destinationPath: normalizeWorkspacePath('/test')
  })

  assertEquals(arktypeBoolean.toString(), '"boolean | null | undefined"')
})
