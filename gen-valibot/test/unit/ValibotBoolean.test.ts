import { normalizeWorkspacePath } from '@skmtc/core/normalizeWorkspacePath'
import { assertEquals } from '@std/assert'
import { ValibotBoolean } from '../../src/ValibotBoolean.ts'
import { toGenerateContext } from '../helpers/toGenerateContext.ts'
import { OasBoolean } from '@skmtc/core/OasBoolean'
import { toGeneratorOnlyKey } from '@skmtc/core/GeneratorKeys'
import { Present } from '@skmtc/core/Nothing'
import { fillers } from '@skmtc/core/testing'

Deno.test('ValibotBoolean - basic boolean type', () => {
  const valibotBoolean = new ValibotBoolean({
    context: toGenerateContext(),
    schema: new OasBoolean(fillers.OasBoolean),
    modifiers: { required: true, nullable: false },
    generatorKey: toGeneratorOnlyKey({ generatorId: '@skmtc/gen-valibot' }),
    destinationPath: normalizeWorkspacePath('/test')
  })

  assertEquals(valibotBoolean.toString(), 'v.boolean()')
})

Deno.test('ValibotBoolean - nullable boolean', () => {
  const valibotBoolean = new ValibotBoolean({
    context: toGenerateContext(),
    schema: new OasBoolean(fillers.OasBoolean),
    modifiers: { required: true, nullable: true },
    generatorKey: toGeneratorOnlyKey({ generatorId: '@skmtc/gen-valibot' }),
    destinationPath: normalizeWorkspacePath('/test')
  })

  assertEquals(valibotBoolean.toString(), 'v.nullable(v.boolean())')
})

Deno.test('ValibotBoolean - optional boolean', () => {
  const valibotBoolean = new ValibotBoolean({
    context: toGenerateContext(),
    schema: new OasBoolean(fillers.OasBoolean),
    modifiers: { required: false, nullable: false },
    generatorKey: toGeneratorOnlyKey({ generatorId: '@skmtc/gen-valibot' }),
    destinationPath: normalizeWorkspacePath('/test')
  })

  assertEquals(valibotBoolean.toString(), 'v.optional(v.boolean())')
})

Deno.test('ValibotBoolean - optional and nullable boolean', () => {
  const valibotBoolean = new ValibotBoolean({
    context: toGenerateContext(),
    schema: new OasBoolean(fillers.OasBoolean),
    modifiers: { required: false, nullable: true },
    generatorKey: toGeneratorOnlyKey({ generatorId: '@skmtc/gen-valibot' }),
    destinationPath: normalizeWorkspacePath('/test')
  })

  assertEquals(valibotBoolean.toString(), 'v.optional(v.nullable(v.boolean()))')
})

// gen-typescript types `enum: [true]` as `true`; a recursive model's
// `v.GenericSchema<T>` annotation fails against a wider `v.boolean()`
// (Stripe's `deleted_customer.deleted`).
Deno.test('ValibotBoolean - a single-value enum is its literal', () => {
  const valibotBoolean = new ValibotBoolean({
    context: toGenerateContext(),
    modifiers: { required: true, nullable: false },
    generatorKey: toGeneratorOnlyKey({ generatorId: '@skmtc/gen-valibot' }),
    destinationPath: normalizeWorkspacePath('/test'),
    schema: new OasBoolean({ ...fillers.OasBoolean, enums: new Present([true]) })
  })

  assertEquals(valibotBoolean.toString(), 'v.literal(true)')
})

Deno.test('ValibotBoolean - both values say no more than a boolean', () => {
  const valibotBoolean = new ValibotBoolean({
    context: toGenerateContext(),
    modifiers: { required: true, nullable: false },
    generatorKey: toGeneratorOnlyKey({ generatorId: '@skmtc/gen-valibot' }),
    destinationPath: normalizeWorkspacePath('/test'),
    schema: new OasBoolean({ ...fillers.OasBoolean, enums: new Present([true, false]) })
  })

  assertEquals(valibotBoolean.toString(), 'v.boolean()')
})

Deno.test('ValibotBoolean - a null among the values leaves it to the nullable modifier', () => {
  const valibotBoolean = new ValibotBoolean({
    context: toGenerateContext(),
    modifiers: { required: true, nullable: true },
    generatorKey: toGeneratorOnlyKey({ generatorId: '@skmtc/gen-valibot' }),
    destinationPath: normalizeWorkspacePath('/test'),
    schema: new OasBoolean({ ...fillers.OasBoolean, nullable: true, enums: new Present([true, null]) })
  })

  assertEquals(valibotBoolean.toString(), 'v.nullable(v.literal(true))')
})

Deno.test('ValibotBoolean - an enum of null alone is null', () => {
  const valibotBoolean = new ValibotBoolean({
    context: toGenerateContext(),
    modifiers: { required: true, nullable: true },
    generatorKey: toGeneratorOnlyKey({ generatorId: '@skmtc/gen-valibot' }),
    destinationPath: normalizeWorkspacePath('/test'),
    schema: new OasBoolean({ ...fillers.OasBoolean, nullable: true, enums: new Present([null]) })
  })

  assertEquals(valibotBoolean.toString(), 'v.nullable(v.null())')
})
