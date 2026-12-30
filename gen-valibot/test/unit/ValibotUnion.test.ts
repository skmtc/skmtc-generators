import { normalizeWorkspacePath } from '@skmtc/core/normalizeWorkspacePath'
import { assertEquals } from '@std/assert'
import { ValibotUnion } from '../../src/ValibotUnion.ts'
import { OasString } from '@skmtc/core/OasString'
import { OasNumber } from '@skmtc/core/OasNumber'
import { OasBoolean } from '@skmtc/core/OasBoolean'
import { toGenerateContext } from '../helpers/toGenerateContext.ts'
import { OasUnion } from '@skmtc/core/OasUnion'
import { toParseContext } from '../helpers/toParseContext.ts'
import { StackTrail } from '@skmtc/core/StackTrail'
import type { OpenAPIV3 } from 'openapi-types'
import { toGeneratorOnlyKey } from '@skmtc/core/GeneratorKeys'
import { nothing } from '@skmtc/core/Nothing'
import { fillers } from '@skmtc/core/testing'

Deno.test('ValibotUnion - simple union with two types', () => {
  const valibotUnion = new ValibotUnion({
    context: toGenerateContext(),
    schema: new OasUnion({ ...fillers.OasUnion, members: [new OasString({ ...fillers.OasString, enums: nothing, format: nothing }), new OasNumber(fillers.OasNumber)] }),
    modifiers: { required: true, nullable: false },
    generatorKey: toGeneratorOnlyKey({ generatorId: '@skmtc/gen-valibot' }),
    destinationPath: normalizeWorkspacePath('/test')
  })

  assertEquals(valibotUnion.toString(), 'v.union([v.string(), v.number()])')
})

Deno.test('ValibotUnion - union with three types', () => {
  const valibotUnion = new ValibotUnion({
    context: toGenerateContext(),
    schema: new OasUnion({
      ...fillers.OasUnion,
      members: [
        new OasString({ ...fillers.OasString, enums: nothing, format: nothing }),
        new OasNumber(fillers.OasNumber),
        new OasBoolean(fillers.OasBoolean)
      ]
    }),
    modifiers: { required: true, nullable: false },
    generatorKey: toGeneratorOnlyKey({ generatorId: '@skmtc/gen-valibot' }),
    destinationPath: normalizeWorkspacePath('/test')
  })

  assertEquals(valibotUnion.toString(), 'v.union([v.string(), v.number(), v.boolean()])')
})

Deno.test('ValibotUnion - nullable union', () => {
  const valibotUnion = new ValibotUnion({
    context: toGenerateContext(),
    schema: new OasUnion({ ...fillers.OasUnion, members: [new OasString({ ...fillers.OasString, enums: nothing, format: nothing }), new OasNumber(fillers.OasNumber)] }),
    modifiers: { required: true, nullable: true },
    generatorKey: toGeneratorOnlyKey({ generatorId: '@skmtc/gen-valibot' }),
    destinationPath: normalizeWorkspacePath('/test')
  })

  assertEquals(valibotUnion.toString(), 'v.nullable(v.union([v.string(), v.number()]))')
})

Deno.test('ValibotUnion - optional union', () => {
  const valibotUnion = new ValibotUnion({
    context: toGenerateContext(),
    schema: new OasUnion({ ...fillers.OasUnion, members: [new OasString({ ...fillers.OasString, enums: nothing, format: nothing }), new OasNumber(fillers.OasNumber)] }),
    modifiers: { required: false, nullable: false },
    generatorKey: toGeneratorOnlyKey({ generatorId: '@skmtc/gen-valibot' }),
    destinationPath: normalizeWorkspacePath('/test')
  })

  assertEquals(valibotUnion.toString(), 'v.optional(v.union([v.string(), v.number()]))')
})

const toPet = ({ kind, nullable }: { kind: string; nullable?: boolean }): OpenAPIV3.SchemaObject => ({
  type: 'object',
  nullable,
  properties: {
    type: { type: 'string', enum: [kind] },
    [kind]: { type: 'boolean' }
  },
  required: ['type', kind]
})

// The parser makes each object member of a union a component, so a union
// that discriminates reaches the generator with a `$ref` for each member.
// `pets` are the components; `Pet` is the union of them.
const toPetUnion = (pets: Record<string, OpenAPIV3.SchemaObject>) => {
  const oasDocument = toParseContext({
    schemas: {
      ...pets,
      Pet: {
        oneOf: Object.keys(pets).map(name => ({ $ref: `#/components/schemas/${name}` })),
        discriminator: { propertyName: 'type' }
      }
    }
  }).parse(new StackTrail(['TEST']))

  const [, pet] =
    Object.entries(oasDocument.value.components.schemas).find(([name]) => name === 'Pet') ?? []

  if (pet?.type !== 'union') {
    throw new Error('Pet is not a union')
  }

  return new ValibotUnion({
    context: toGenerateContext({ oasDocument }),
    schema: pet,
    modifiers: { required: true, nullable: false },
    generatorKey: toGeneratorOnlyKey({ generatorId: '@skmtc/gen-valibot' }),
    destinationPath: normalizeWorkspacePath('/test')
  })
}

Deno.test('ValibotUnion - union with discriminator', () => {
  assertEquals(
    toPetUnion({ Cat: toPet({ kind: 'cat' }), Dog: toPet({ kind: 'dog' }) }).toString(),
    "v.variant('type', [cat, dog])"
  )
})

// valibot types v.variant's options as object schemas: `v.nullable(…)` on
// one fails to type-check (Cloudflare's `pages_env_vars`).
Deno.test('ValibotUnion - a discriminator with a nullable member renders v.union', () => {
  assertEquals(
    toPetUnion({ Cat: toPet({ kind: 'cat', nullable: true }), Dog: toPet({ kind: 'dog' }) }).toString(),
    'v.union([cat, dog])'
  )
})

Deno.test('ValibotUnion - a discriminator with a member holding a record renders v.union', () => {
  const withRecord: OpenAPIV3.SchemaObject = {
    type: 'object',
    properties: { type: { type: 'string', enum: ['bag'] } },
    required: ['type'],
    additionalProperties: { type: 'string' }
  }

  assertEquals(toPetUnion({ Bag: withRecord, Dog: toPet({ kind: 'dog' }) }).toString(), 'v.union([bag, dog])')
})

// v.variant needs the key in every option, not a literal: it tries the
// options in turn (seven of Cloudflare's discriminated unions).
Deno.test('ValibotUnion - a discriminator whose property holds no literal stays a variant', () => {
  const plain: OpenAPIV3.SchemaObject = {
    type: 'object',
    properties: { type: { type: 'string' } },
    required: ['type']
  }

  assertEquals(
    toPetUnion({ Plain: plain, Dog: toPet({ kind: 'dog' }) }).toString(),
    "v.variant('type', [plain, dog])"
  )
})

Deno.test('ValibotUnion - a discriminator with a member missing the key renders v.union', () => {
  const keyless: OpenAPIV3.SchemaObject = {
    type: 'object',
    properties: { name: { type: 'string' } },
    required: ['name']
  }

  assertEquals(toPetUnion({ Keyless: keyless, Dog: toPet({ kind: 'dog' }) }).toString(), 'v.union([keyless, dog])')
})
