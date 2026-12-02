import { assertEquals } from '@std/assert'
import { ValibotNull } from '../../src/ValibotNull.ts'
import { toGenerateContext } from '../helpers/toGenerateContext.ts'
import { toGeneratorOnlyKey } from '@skmtc/core/GeneratorKeys'

Deno.test('ValibotNull - basic null type', () => {
  const valibotNull = new ValibotNull({
    context: toGenerateContext(),
    generatorKey: toGeneratorOnlyKey({ generatorId: '@skmtc/gen-valibot' }),
    destinationPath: '/test'
  })

  assertEquals(valibotNull.toString(), 'v.null()')
})
