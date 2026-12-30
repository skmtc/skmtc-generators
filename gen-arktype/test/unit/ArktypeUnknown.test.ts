import { normalizeWorkspacePath } from '@skmtc/core/normalizeWorkspacePath'
import { assertEquals } from '@std/assert'
import { ArktypeUnknown } from '@skmtc/gen-arktype'
import { toGenerateContext } from '../helpers/toGenerateContext.ts'
import { toGeneratorOnlyKey } from '@skmtc/core/GeneratorKeys'
import { OasUnknown } from '@skmtc/core/OasUnknown'
import { fillers } from '@skmtc/core/testing'
import arktypeEntry from '@skmtc/gen-arktype'

Deno.test('ArktypeUnknown - basic unknown type', () => {
  const arktypeUnknown = new ArktypeUnknown({
    context: toGenerateContext(),
    generatorKey: toGeneratorOnlyKey({ generatorId: arktypeEntry.id }),
    destinationPath: normalizeWorkspacePath('/test'),
    schema: new OasUnknown(fillers.OasUnknown)
  })

  assertEquals(arktypeUnknown.toString(), '"unknown"')
})
