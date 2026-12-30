import { normalizeWorkspacePath } from '@skmtc/core/normalizeWorkspacePath'
import { assertEquals } from '@std/assert'
import { ArktypeInteger } from '@skmtc/gen-arktype'
import { OasInteger } from '@skmtc/core/OasInteger'
import { toGenerateContext } from '../helpers/toGenerateContext.ts'
import { toGeneratorOnlyKey } from '@skmtc/core/GeneratorKeys'
import { Present, nothing } from '@skmtc/core/Nothing'
import arktypeEntry from '@skmtc/gen-arktype'
import { fillers } from '@skmtc/core/testing'

Deno.test('ArktypeInteger - basic integer type', () => {
  const arktypeInteger = new ArktypeInteger({
    context: toGenerateContext(),
    integerSchema: new OasInteger({ ...fillers.OasInteger, format: nothing }),
    modifiers: { required: true, nullable: false },
    generatorKey: toGeneratorOnlyKey({ generatorId: arktypeEntry.id }),
    destinationPath: normalizeWorkspacePath('/test')
  })

  assertEquals(arktypeInteger.toString(), '"number"')
})

Deno.test('ArktypeInteger - with format', () => {
  const arktypeInteger = new ArktypeInteger({
    context: toGenerateContext(),
    integerSchema: new OasInteger({ ...fillers.OasInteger, format: new Present('int64') }),
    modifiers: { required: true, nullable: false },
    generatorKey: toGeneratorOnlyKey({ generatorId: arktypeEntry.id }),
    destinationPath: normalizeWorkspacePath('/test')
  })

  assertEquals(arktypeInteger.toString(), '"number"')
})

Deno.test('ArktypeInteger - nullable integer', () => {
  const arktypeInteger = new ArktypeInteger({
    context: toGenerateContext(),
    integerSchema: new OasInteger({ ...fillers.OasInteger, format: nothing }),
    modifiers: { required: true, nullable: true },
    generatorKey: toGeneratorOnlyKey({ generatorId: arktypeEntry.id }),
    destinationPath: normalizeWorkspacePath('/test')
  })

  assertEquals(arktypeInteger.toString(), '"number | null"')
})

Deno.test('ArktypeInteger - optional integer', () => {
  const arktypeInteger = new ArktypeInteger({
    context: toGenerateContext(),
    integerSchema: new OasInteger({ ...fillers.OasInteger, format: nothing }),
    modifiers: { required: false, nullable: false },
    generatorKey: toGeneratorOnlyKey({ generatorId: arktypeEntry.id }),
    destinationPath: normalizeWorkspacePath('/test')
  })

  assertEquals(arktypeInteger.toString(), '"number | undefined"')
})
