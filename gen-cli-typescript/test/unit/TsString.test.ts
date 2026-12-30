import { assertEquals } from '@std/assert'
import { TsString } from '../../src/TsString.ts'
import { Present, nothing } from '@skmtc/core/Nothing'
import { OasString } from '@skmtc/core/OasString'
import { toGenerateContext } from '../helpers/toGenerateContext.ts'
import { toGeneratorOnlyKey } from '@skmtc/core/GeneratorKeys'
import { resetCustomScalars, setCustomScalars } from '../../src/scalars.ts'
import { fillers } from '@skmtc/core/testing'

Deno.test('TsString - basic string type', () => {
  const tsString = new TsString({
    context: toGenerateContext(),
    stringSchema: new OasString({ ...fillers.OasString, enums: nothing, format: nothing }),
    modifiers: { required: true, nullable: false },
    generatorKey: toGeneratorOnlyKey({ generatorId: '@skmtc/gen-cli-typescript' })
  })

  assertEquals(tsString.toString(), 'string')
})

Deno.test('TsString - single enum value', () => {
  const tsString = new TsString({
    context: toGenerateContext(),
    stringSchema: new OasString({ ...fillers.OasString, enums: new Present(['value1']), format: nothing }),
    modifiers: { required: true, nullable: false },
    generatorKey: toGeneratorOnlyKey({ generatorId: '@skmtc/gen-cli-typescript' })
  })

  assertEquals(tsString.toString(), "'value1'")
})

Deno.test('TsString - multiple enum values', () => {
  const tsString = new TsString({
    context: toGenerateContext(),
    stringSchema: new OasString({ ...fillers.OasString, enums: new Present(['val1', 'val2', 'val3']), format: nothing }),
    modifiers: { required: true, nullable: false },
    generatorKey: toGeneratorOnlyKey({ generatorId: '@skmtc/gen-cli-typescript' })
  })

  assertEquals(tsString.toString(), "'val1' | 'val2' | 'val3'")
})

Deno.test('TsString - nullable string', () => {
  const tsString = new TsString({
    context: toGenerateContext(),
    stringSchema: new OasString({ ...fillers.OasString, enums: nothing, format: nothing }),
    modifiers: { required: true, nullable: true },
    generatorKey: toGeneratorOnlyKey({ generatorId: '@skmtc/gen-cli-typescript' })
  })

  assertEquals(tsString.toString(), 'string | null')
})

Deno.test('TsString - optional string', () => {
  const tsString = new TsString({
    context: toGenerateContext(),
    stringSchema: new OasString({ ...fillers.OasString, enums: nothing, format: nothing }),
    modifiers: { required: false, nullable: false },
    generatorKey: toGeneratorOnlyKey({ generatorId: '@skmtc/gen-cli-typescript' })
  })

  assertEquals(tsString.toString(), 'string | undefined')
})

Deno.test('TsString - optional and nullable string', () => {
  const tsString = new TsString({
    context: toGenerateContext(),
    stringSchema: new OasString({ ...fillers.OasString, enums: nothing, format: nothing }),
    modifiers: { required: false, nullable: true },
    generatorKey: toGeneratorOnlyKey({ generatorId: '@skmtc/gen-cli-typescript' })
  })

  assertEquals(tsString.toString(), '(string | null) | undefined')
})

Deno.test('TsString - with format (should not affect output)', () => {
  const tsString = new TsString({
    context: toGenerateContext(),
    stringSchema: new OasString({ ...fillers.OasString, enums: nothing, format: new Present('date-time') }),
    modifiers: { required: true, nullable: false },
    generatorKey: toGeneratorOnlyKey({ generatorId: '@skmtc/gen-cli-typescript' })
  })

  assertEquals(tsString.toString(), 'string')
})

Deno.test('TsString - unknown format defaults to unknown (custom GraphQL scalar)', () => {
  resetCustomScalars()
  const tsString = new TsString({
    context: toGenerateContext(),
    stringSchema: new OasString({ ...fillers.OasString, enums: nothing, format: new Present('TotallyMadeUp') }),
    modifiers: { required: true, nullable: false },
    generatorKey: toGeneratorOnlyKey({ generatorId: '@skmtc/gen-cli-typescript' })
  })

  assertEquals(tsString.toString(), 'unknown')
})

Deno.test('TsString - configured custom scalar emits the configured TS type', () => {
  resetCustomScalars()
  setCustomScalars({ DateTime: 'string', JSON: 'Record<string, unknown>' })

  const dt = new TsString({
    context: toGenerateContext(),
    stringSchema: new OasString({ ...fillers.OasString, enums: nothing, format: new Present('DateTime') }),
    modifiers: { required: true, nullable: false },
    generatorKey: toGeneratorOnlyKey({ generatorId: '@skmtc/gen-cli-typescript' })
  })
  assertEquals(dt.toString(), 'string')

  const json = new TsString({
    context: toGenerateContext(),
    stringSchema: new OasString({ ...fillers.OasString, enums: nothing, format: new Present('JSON') }),
    modifiers: { required: true, nullable: false },
    generatorKey: toGeneratorOnlyKey({ generatorId: '@skmtc/gen-cli-typescript' })
  })
  assertEquals(json.toString(), 'Record<string, unknown>')

  resetCustomScalars()
})

Deno.test('TsString - configured scalar respects nullable modifier', () => {
  resetCustomScalars()
  setCustomScalars({ DateTime: 'Date' })

  const tsString = new TsString({
    context: toGenerateContext(),
    stringSchema: new OasString({ ...fillers.OasString, enums: nothing, format: new Present('DateTime') }),
    modifiers: { required: true, nullable: true },
    generatorKey: toGeneratorOnlyKey({ generatorId: '@skmtc/gen-cli-typescript' })
  })

  assertEquals(tsString.toString(), 'Date | null')
  resetCustomScalars()
})

Deno.test('TsString - enum still wins over format mapping', () => {
  resetCustomScalars()
  setCustomScalars({ DateTime: 'Date' })

  // A schema with both enums and a format — enums should take priority.
  const tsString = new TsString({
    context: toGenerateContext(),
    stringSchema: new OasString({ ...fillers.OasString, enums: new Present(['ADMIN', 'USER']), format: new Present('DateTime') }),
    modifiers: { required: true, nullable: false },
    generatorKey: toGeneratorOnlyKey({ generatorId: '@skmtc/gen-cli-typescript' })
  })

  assertEquals(tsString.toString(), "'ADMIN' | 'USER'")
  resetCustomScalars()
})
