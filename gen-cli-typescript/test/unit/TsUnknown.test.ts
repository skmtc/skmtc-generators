import { assertEquals } from '@std/assert'
import { TsUnknown } from '../../src/TsUnknown.ts'
import { toGenerateContext } from '../helpers/toGenerateContext.ts'
import { toGeneratorOnlyKey } from '@skmtc/core/GeneratorKeys'
import { OasUnknown } from '@skmtc/core/OasUnknown'
import { fillers } from '@skmtc/core/testing'

Deno.test('TsUnknown - basic unknown type', () => {
  const tsUnknown = new TsUnknown({
    context: toGenerateContext(),
    generatorKey: toGeneratorOnlyKey({ generatorId: '@skmtc/gen-cli-typescript' }),
    schema: new OasUnknown(fillers.OasUnknown)
  })

  assertEquals(tsUnknown.toString(), 'unknown')
})
