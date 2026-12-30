import { assertEquals } from '@std/assert'
import { TsBoolean } from '../../src/TsBoolean.ts'
import { toGeneratorOnlyKey } from '@skmtc/core/GeneratorKeys'
import { Present } from '@skmtc/core/Nothing'
import { OasBoolean } from '@skmtc/core/OasBoolean'
import { toGenerateContext } from '../helpers/toGenerateContext.ts'
import { fillers } from '@skmtc/core/testing'

const context = toGenerateContext()

const generatorKey = toGeneratorOnlyKey({ generatorId: '@skmtc/gen-cli-typescript' })

Deno.test('TsBoolean - basic boolean type', () => {
  const tsBoolean = new TsBoolean({
    context,
    modifiers: { required: true, nullable: false },
    booleanSchema: new OasBoolean(fillers.OasBoolean),
    generatorKey
  })

  assertEquals(tsBoolean.toString(), 'boolean')
})

Deno.test('TsBoolean - nullable boolean', () => {
  const tsBoolean = new TsBoolean({
    context,
    modifiers: { required: true, nullable: true },
    booleanSchema: new OasBoolean(fillers.OasBoolean),
    generatorKey
  })

  assertEquals(tsBoolean.toString(), 'boolean | null')
})

Deno.test('TsBoolean - optional boolean', () => {
  const tsBoolean = new TsBoolean({
    context,
    modifiers: { required: false, nullable: false },
    booleanSchema: new OasBoolean(fillers.OasBoolean),
    generatorKey
  })

  assertEquals(tsBoolean.toString(), 'boolean | undefined')
})

Deno.test('TsBoolean - optional and nullable boolean', () => {
  const tsBoolean = new TsBoolean({
    context,
    modifiers: { required: false, nullable: true },
    booleanSchema: new OasBoolean(fillers.OasBoolean),
    generatorKey
  })

  assertEquals(tsBoolean.toString(), '(boolean | null) | undefined')
})

Deno.test('TsBoolean - single-value enum [true] emits TS literal type `true`', () => {
  // Closes the boolean half of friction #17 on the TypeScript side.
  // Hand-written discriminated unions use literal-boolean tag
  // properties (`isLocked: true | false`) to drive narrowing —
  // emitting plain `boolean` erases the discriminator.
  const tsBoolean = new TsBoolean({
    context,
    modifiers: { required: true, nullable: false },
    booleanSchema: new OasBoolean({ ...fillers.OasBoolean, enums: new Present([true]) }),
    generatorKey
  })

  assertEquals(tsBoolean.toString(), 'true')
})

Deno.test('TsBoolean - single-value enum [false] emits TS literal type `false`', () => {
  const tsBoolean = new TsBoolean({
    context,
    modifiers: { required: true, nullable: false },
    booleanSchema: new OasBoolean({ ...fillers.OasBoolean, enums: new Present([false]) }),
    generatorKey
  })

  assertEquals(tsBoolean.toString(), 'false')
})

Deno.test(
  'TsBoolean - multi-value enum [true, false] falls back to `boolean`',
  () => {
    // Both-values enum carries no extra info vs an unconstrained
    // boolean. Falling through to `boolean` reads cleaner than the
    // structurally-identical `true | false`.
    const tsBoolean = new TsBoolean({
      context,
      modifiers: { required: true, nullable: false },
      booleanSchema: new OasBoolean({ ...fillers.OasBoolean, enums: new Present([true, false]) }),
      generatorKey
    })

    assertEquals(tsBoolean.toString(), 'boolean')
  }
)

Deno.test('TsBoolean - literal enum composes with nullable/optional', () => {
  const tsBoolean = new TsBoolean({
    context,
    modifiers: { required: false, nullable: true },
    booleanSchema: new OasBoolean({ ...fillers.OasBoolean, enums: new Present([true]) }),
    generatorKey
  })

  assertEquals(tsBoolean.toString(), '(true | null) | undefined')
})
