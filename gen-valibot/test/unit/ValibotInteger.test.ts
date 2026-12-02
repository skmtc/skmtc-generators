import { assertEquals } from '@std/assert'
import { ValibotInteger } from '../../src/ValibotInteger.ts'
import { OasInteger } from '@skmtc/core/OasInteger'
import { toGenerateContext } from '../helpers/toGenerateContext.ts'
import { toGeneratorOnlyKey } from '@skmtc/core/GeneratorKeys'

Deno.test('ValibotInteger - basic integer type', () => {
  const valibotInteger = new ValibotInteger({
    context: toGenerateContext(),
    integerSchema: new OasInteger({ format: undefined }),
    modifiers: { required: true },
    generatorKey: toGeneratorOnlyKey({ generatorId: '@skmtc/gen-valibot' }),
    destinationPath: '/test'
  })

  assertEquals(valibotInteger.toString(), 'v.pipe(v.number(), v.integer())')
})

Deno.test('ValibotInteger - with format', () => {
  const valibotInteger = new ValibotInteger({
    context: toGenerateContext(),
    integerSchema: new OasInteger({ format: 'int32' }),
    modifiers: { required: true },
    generatorKey: toGeneratorOnlyKey({ generatorId: '@skmtc/gen-valibot' }),
    destinationPath: '/test'
  })

  assertEquals(valibotInteger.toString(), 'v.pipe(v.number(), v.integer())')
})

Deno.test('ValibotInteger - nullable integer', () => {
  const valibotInteger = new ValibotInteger({
    context: toGenerateContext(),
    integerSchema: new OasInteger({ format: undefined }),
    modifiers: { required: true, nullable: true },
    generatorKey: toGeneratorOnlyKey({ generatorId: '@skmtc/gen-valibot' }),
    destinationPath: '/test'
  })

  assertEquals(valibotInteger.toString(), 'v.nullable(v.pipe(v.number(), v.integer()))')
})

Deno.test('ValibotInteger - optional integer', () => {
  const valibotInteger = new ValibotInteger({
    context: toGenerateContext(),
    integerSchema: new OasInteger({ format: undefined }),
    modifiers: { required: false },
    generatorKey: toGeneratorOnlyKey({ generatorId: '@skmtc/gen-valibot' }),
    destinationPath: '/test'
  })

  assertEquals(valibotInteger.toString(), 'v.optional(v.pipe(v.number(), v.integer()))')
})

Deno.test('ValibotInteger - an enum is its literals', () => {
  const valibotInteger = new ValibotInteger({
    context: toGenerateContext(),
    integerSchema: new OasInteger({ format: undefined, enums: [1, 2, 3] }),
    modifiers: { required: true },
    generatorKey: toGeneratorOnlyKey({ generatorId: '@skmtc/gen-valibot' }),
    destinationPath: '/test'
  })

  assertEquals(valibotInteger.toString(), 'v.picklist([1, 2, 3])')
})

Deno.test('ValibotInteger - a nullable enum leaves null to the nullable modifier', () => {
  const valibotInteger = new ValibotInteger({
    context: toGenerateContext(),
    integerSchema: new OasInteger({ format: undefined, nullable: true, enums: [5, null] }),
    modifiers: { required: true, nullable: true },
    generatorKey: toGeneratorOnlyKey({ generatorId: '@skmtc/gen-valibot' }),
    destinationPath: '/test'
  })

  assertEquals(valibotInteger.toString(), 'v.nullable(v.literal(5))')
})
