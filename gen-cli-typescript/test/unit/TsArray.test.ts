import { normalizeWorkspacePath } from '@skmtc/core/normalizeWorkspacePath'
import { assertEquals } from '@std/assert'
import { TsArray } from '../../src/TsArray.ts'
import { OasArray } from '@skmtc/core/OasArray'
import { toGeneratorOnlyKey } from '@skmtc/core/GeneratorKeys'
import { OasNumber } from '@skmtc/core/OasNumber'
import { OasString } from '@skmtc/core/OasString'
import { nothing } from '@skmtc/core/Nothing'
import { toGenerateContext } from '../helpers/toGenerateContext.ts'
import { fillers } from '@skmtc/core/testing'

Deno.test('TsArray - array of strings', () => {
  const tsArray = new TsArray({
    context: toGenerateContext(),
    destinationPath: normalizeWorkspacePath('/test'),
    schema: new OasArray({ ...fillers.OasArray, items: new OasString({ ...fillers.OasString, enums: nothing, format: nothing }) }),
    modifiers: { required: true, nullable: false },
    generatorKey: toGeneratorOnlyKey({ generatorId: '@skmtc/gen-cli-typescript' })
  })

  assertEquals(tsArray.toString(), 'Array<string>')
})

Deno.test('TsArray - nullable array', () => {
  const tsArray = new TsArray({
    context: toGenerateContext(),
    destinationPath: normalizeWorkspacePath('/test'),
    schema: new OasArray({ ...fillers.OasArray, items: new OasNumber(fillers.OasNumber) }),
    modifiers: { required: true, nullable: true },
    generatorKey: toGeneratorOnlyKey({ generatorId: '@skmtc/gen-cli-typescript' })
  })

  assertEquals(tsArray.toString(), 'Array<number> | null')
})

Deno.test('TsArray - optional array', () => {
  const tsArray = new TsArray({
    context: toGenerateContext(),
    destinationPath: normalizeWorkspacePath('/test'),
    schema: new OasArray({ ...fillers.OasArray, items: new OasString(fillers.OasString) }),
    modifiers: { required: false, nullable: false },
    generatorKey: toGeneratorOnlyKey({ generatorId: '@skmtc/gen-cli-typescript' })
  })

  assertEquals(tsArray.toString(), 'Array<string> | undefined')
})
