import { normalizeWorkspacePath } from '@skmtc/core/normalizeWorkspacePath'
import { assertEquals } from '@std/assert'
import { ValibotVoid } from '../../src/ValibotVoid.ts'
import { toGenerateContext } from '../helpers/toGenerateContext.ts'
import { toGeneratorOnlyKey } from '@skmtc/core/GeneratorKeys'

Deno.test('ValibotVoid - basic void type', () => {
  const valibotVoid = new ValibotVoid({
    context: toGenerateContext(),
    generatorKey: toGeneratorOnlyKey({ generatorId: '@skmtc/gen-valibot' }),
    destinationPath: normalizeWorkspacePath('/test')
  })

  assertEquals(valibotVoid.toString(), 'v.undefined()')
})
