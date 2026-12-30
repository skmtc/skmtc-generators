import { normalizeWorkspacePath } from '@skmtc/core/normalizeWorkspacePath'
import { assertEquals } from '@std/assert'
import { TsUnion } from '../../src/TsUnion.ts'
import { OasUnion } from '@skmtc/core/OasUnion'
import { nothing, Present } from '@skmtc/core/Nothing'
import { toGeneratorOnlyKey } from '@skmtc/core/GeneratorKeys'
import { OasString } from '@skmtc/core/OasString'
import { OasNumber } from '@skmtc/core/OasNumber'
import { OasBoolean } from '@skmtc/core/OasBoolean'
import { OasDiscriminator } from '@skmtc/core/OasDiscriminator'
import { toGenerateContext } from '../helpers/toGenerateContext.ts'
import { fillers } from '@skmtc/core/testing'

Deno.test('TsUnion - simple union with two types', () => {
  const tsUnion = new TsUnion({
    context: toGenerateContext(),
    destinationPath: normalizeWorkspacePath('/test'),
    schema: new OasUnion({ ...fillers.OasUnion, members: [new OasString(fillers.OasString), new OasNumber(fillers.OasNumber)] }),
    modifiers: { required: true, nullable: false },
    generatorKey: toGeneratorOnlyKey({ generatorId: '@skmtc/gen-cli-typescript' })
  })

  assertEquals(tsUnion.toString(), 'string | number')
})

Deno.test('TsUnion - union with three types', () => {
  const tsUnion = new TsUnion({
    context: toGenerateContext(),
    destinationPath: normalizeWorkspacePath('/test'),
    schema: new OasUnion({ ...fillers.OasUnion, members: [new OasString(fillers.OasString), new OasNumber(fillers.OasNumber), new OasBoolean(fillers.OasBoolean)] }),
    modifiers: { required: true, nullable: false },
    generatorKey: toGeneratorOnlyKey({ generatorId: '@skmtc/gen-cli-typescript' })
  })

  assertEquals(tsUnion.toString(), 'string | number | boolean')
})

Deno.test('TsUnion - nullable union', () => {
  const tsUnion = new TsUnion({
    context: toGenerateContext(),
    destinationPath: normalizeWorkspacePath('/test'),
    schema: new OasUnion({ ...fillers.OasUnion, members: [new OasString(fillers.OasString), new OasNumber(fillers.OasNumber)] }),
    modifiers: { required: true, nullable: true },
    generatorKey: toGeneratorOnlyKey({ generatorId: '@skmtc/gen-cli-typescript' })
  })

  assertEquals(tsUnion.toString(), 'string | number | null')
})

Deno.test('TsUnion - optional union', () => {
  const tsUnion = new TsUnion({
    context: toGenerateContext(),
    destinationPath: normalizeWorkspacePath('/test'),
    schema: new OasUnion({ ...fillers.OasUnion, members: [new OasString(fillers.OasString), new OasNumber(fillers.OasNumber)] }),
    modifiers: { required: false, nullable: false },
    generatorKey: toGeneratorOnlyKey({ generatorId: '@skmtc/gen-cli-typescript' })
  })

  assertEquals(tsUnion.toString(), '(string | number) | undefined')
})

Deno.test('TsUnion - union with discriminator', () => {
  const tsUnion = new TsUnion({
    context: toGenerateContext(),
    destinationPath: normalizeWorkspacePath('/test'),
    schema: new OasUnion({
      ...fillers.OasUnion,
      members: [new OasString(fillers.OasString), new OasNumber(fillers.OasNumber)],
      discriminator: new Present(new OasDiscriminator({ propertyName: 'type', defaultMapping: nothing }))
    }),
    modifiers: { required: true, nullable: false },
    generatorKey: toGeneratorOnlyKey({ generatorId: '@skmtc/gen-cli-typescript' })
  })

  // The discriminator is stored but doesn't affect string output in this implementation
  assertEquals(tsUnion.toString(), 'string | number')
  assertEquals(tsUnion.discriminator, new Present('type'))
})
