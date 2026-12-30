import { normalizeWorkspacePath } from '@skmtc/core/normalizeWorkspacePath'
import { assertEquals } from '@std/assert'
import { ValibotNumber } from '../../src/ValibotNumber.ts'
import { toGenerateContext } from '../helpers/toGenerateContext.ts'
import { OasNumber } from '@skmtc/core/OasNumber'
import { toGeneratorOnlyKey } from '@skmtc/core/GeneratorKeys'
import { Present } from '@skmtc/core/Nothing'
import { fillers } from '@skmtc/core/testing'

Deno.test('ValibotNumber - basic number type', () => {
  const valibotNumber = new ValibotNumber({
    context: toGenerateContext(),
    schema: new OasNumber(fillers.OasNumber),
    modifiers: { required: true, nullable: false },
    generatorKey: toGeneratorOnlyKey({ generatorId: '@skmtc/gen-valibot' }),
    destinationPath: normalizeWorkspacePath('/test')
  })

  assertEquals(valibotNumber.toString(), 'v.number()')
})

Deno.test('ValibotNumber - nullable number', () => {
  const valibotNumber = new ValibotNumber({
    context: toGenerateContext(),
    schema: new OasNumber(fillers.OasNumber),
    modifiers: { required: true, nullable: true },
    generatorKey: toGeneratorOnlyKey({ generatorId: '@skmtc/gen-valibot' }),
    destinationPath: normalizeWorkspacePath('/test')
  })

  assertEquals(valibotNumber.toString(), 'v.nullable(v.number())')
})

Deno.test('ValibotNumber - optional number', () => {
  const valibotNumber = new ValibotNumber({
    context: toGenerateContext(),
    schema: new OasNumber(fillers.OasNumber),
    modifiers: { required: false, nullable: false },
    generatorKey: toGeneratorOnlyKey({ generatorId: '@skmtc/gen-valibot' }),
    destinationPath: normalizeWorkspacePath('/test')
  })

  assertEquals(valibotNumber.toString(), 'v.optional(v.number())')
})

Deno.test('ValibotNumber - optional and nullable number', () => {
  const valibotNumber = new ValibotNumber({
    context: toGenerateContext(),
    schema: new OasNumber(fillers.OasNumber),
    modifiers: { required: false, nullable: true },
    generatorKey: toGeneratorOnlyKey({ generatorId: '@skmtc/gen-valibot' }),
    destinationPath: normalizeWorkspacePath('/test')
  })

  assertEquals(valibotNumber.toString(), 'v.optional(v.nullable(v.number()))')
})

Deno.test('ValibotNumber - an enum is its literals', () => {
  const valibotNumber = new ValibotNumber({
    context: toGenerateContext(),
    modifiers: { required: true, nullable: false },
    generatorKey: toGeneratorOnlyKey({ generatorId: '@skmtc/gen-valibot' }),
    destinationPath: normalizeWorkspacePath('/test'),
    schema: new OasNumber({ ...fillers.OasNumber, enums: new Present([0.5, 1]) })
  })

  assertEquals(valibotNumber.toString(), 'v.picklist([0.5, 1])')
})
