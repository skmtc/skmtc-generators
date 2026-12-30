import { normalizeWorkspacePath } from '@skmtc/core/normalizeWorkspacePath'
import { assertEquals } from '@std/assert'
import { ArktypeVoid } from '@skmtc/gen-arktype'
import { toGenerateContext } from '../helpers/toGenerateContext.ts'
import { toGeneratorOnlyKey } from '@skmtc/core/GeneratorKeys'
import arktypeEntry from '@skmtc/gen-arktype'

Deno.test('ArktypeVoid - basic void type', () => {
  const arktypeVoid = new ArktypeVoid({
    context: toGenerateContext(),
    generatorKey: toGeneratorOnlyKey({ generatorId: arktypeEntry.id }),
    destinationPath: normalizeWorkspacePath('/test')
  })

  assertEquals(arktypeVoid.toString(), '"undefined"')
})
