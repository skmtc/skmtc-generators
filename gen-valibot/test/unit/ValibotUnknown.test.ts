import { normalizeWorkspacePath } from '@skmtc/core/normalizeWorkspacePath'
import { assertEquals } from '@std/assert'
import { ValibotUnknown } from '../../src/ValibotUnknown.ts'
import { toGenerateContext } from '../helpers/toGenerateContext.ts'
import { toGeneratorOnlyKey } from '@skmtc/core/GeneratorKeys'
import { OasUnknown } from '@skmtc/core/OasUnknown'
import { fillers } from '@skmtc/core/testing'

Deno.test('ValibotUnknown - basic unknown type', () => {
  const valibotUnknown = new ValibotUnknown({
    context: toGenerateContext(),
    generatorKey: toGeneratorOnlyKey({ generatorId: '@skmtc/gen-valibot' }),
    destinationPath: normalizeWorkspacePath('/test'),
    schema: new OasUnknown(fillers.OasUnknown)
  })

  assertEquals(valibotUnknown.toString(), 'v.unknown()')
})
