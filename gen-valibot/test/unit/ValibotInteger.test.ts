import { normalizeWorkspacePath } from '@skmtc/core/normalizeWorkspacePath'
import { assertEquals } from '@std/assert'
import { ValibotInteger } from '../../src/ValibotInteger.ts'
import { OasInteger } from '@skmtc/core/OasInteger'
import { toGenerateContext } from '../helpers/toGenerateContext.ts'
import { toGeneratorOnlyKey } from '@skmtc/core/GeneratorKeys'
import { Present, nothing } from '@skmtc/core/Nothing'
import { fillers } from '@skmtc/core/testing'

Deno.test('ValibotInteger - basic integer type', () => {
  const valibotInteger = new ValibotInteger({
    context: toGenerateContext(),
    integerSchema: new OasInteger({ ...fillers.OasInteger, format: nothing }),
    modifiers: { required: true, nullable: false },
    generatorKey: toGeneratorOnlyKey({ generatorId: '@skmtc/gen-valibot' }),
    destinationPath: normalizeWorkspacePath('/test')
  })

  assertEquals(valibotInteger.toString(), 'v.pipe(v.number(), v.integer())')
})

Deno.test('ValibotInteger - with format', () => {
  const valibotInteger = new ValibotInteger({
    context: toGenerateContext(),
    integerSchema: new OasInteger({ ...fillers.OasInteger, format: new Present('int32') }),
    modifiers: { required: true, nullable: false },
    generatorKey: toGeneratorOnlyKey({ generatorId: '@skmtc/gen-valibot' }),
    destinationPath: normalizeWorkspacePath('/test')
  })

  assertEquals(valibotInteger.toString(), 'v.pipe(v.number(), v.integer())')
})

Deno.test('ValibotInteger - nullable integer', () => {
  const valibotInteger = new ValibotInteger({
    context: toGenerateContext(),
    integerSchema: new OasInteger({ ...fillers.OasInteger, format: nothing }),
    modifiers: { required: true, nullable: true },
    generatorKey: toGeneratorOnlyKey({ generatorId: '@skmtc/gen-valibot' }),
    destinationPath: normalizeWorkspacePath('/test')
  })

  assertEquals(valibotInteger.toString(), 'v.nullable(v.pipe(v.number(), v.integer()))')
})

Deno.test('ValibotInteger - optional integer', () => {
  const valibotInteger = new ValibotInteger({
    context: toGenerateContext(),
    integerSchema: new OasInteger({ ...fillers.OasInteger, format: nothing }),
    modifiers: { required: false, nullable: false },
    generatorKey: toGeneratorOnlyKey({ generatorId: '@skmtc/gen-valibot' }),
    destinationPath: normalizeWorkspacePath('/test')
  })

  assertEquals(valibotInteger.toString(), 'v.optional(v.pipe(v.number(), v.integer()))')
})

Deno.test('ValibotInteger - an enum is its literals', () => {
  const valibotInteger = new ValibotInteger({
    context: toGenerateContext(),
    integerSchema: new OasInteger({ ...fillers.OasInteger, format: nothing, enums: new Present([1, 2, 3]) }),
    modifiers: { required: true, nullable: false },
    generatorKey: toGeneratorOnlyKey({ generatorId: '@skmtc/gen-valibot' }),
    destinationPath: normalizeWorkspacePath('/test')
  })

  assertEquals(valibotInteger.toString(), 'v.picklist([1, 2, 3])')
})

Deno.test('ValibotInteger - a nullable enum leaves null to the nullable modifier', () => {
  const valibotInteger = new ValibotInteger({
    context: toGenerateContext(),
    integerSchema: new OasInteger({ ...fillers.OasInteger, format: nothing, nullable: true, enums: new Present([5, null]) }),
    modifiers: { required: true, nullable: true },
    generatorKey: toGeneratorOnlyKey({ generatorId: '@skmtc/gen-valibot' }),
    destinationPath: normalizeWorkspacePath('/test')
  })

  assertEquals(valibotInteger.toString(), 'v.nullable(v.literal(5))')
})
