import { normalizeWorkspacePath } from '@skmtc/core/normalizeWorkspacePath'
import { assertInstanceOf, assertStrictEquals, assertThrows } from '@std/assert'
import { CustomValue } from '@skmtc/core/CustomValue'
import { GenerateContext } from '@skmtc/core/GenerateContext'
import { OasDocument } from '@skmtc/core/OasDocument'
import { OasString } from '@skmtc/core/OasString'
import { OasVoid } from '@skmtc/core/OasVoid'
import * as log from '@std/log/logger'
import { toEffectValue } from './Effect.ts'
import { needsCoercion } from './coercion.ts'
import { effectSchemaEntry } from './mod.ts'
import { EffectVoid } from './EffectScalars.ts'
import { fillers } from '@skmtc/core/testing'

const toContext = () =>
  new GenerateContext({
    document: { type: 'oas', value: new OasDocument() },
    settings: undefined,
    logger: new log.Logger('test', 'ERROR'),
    captureCurrentResult: () => {},
    // @ts-expect-error - the map is generic over the enrichment type; one entry is not
    toGeneratorConfigMap: () => ({ '@skmtc/gen-effect-schema': effectSchemaEntry })
  })

// As if core had added a type after these were written.
const tuple = () => Object.assign(new OasString(fillers.OasString), { type: 'tuple' })

Deno.test('toEffectValue - a schema type it has no case for fails and names the type', () => {
  assertThrows(
    () =>
      toEffectValue({
        context: toContext(),
        destinationPath: normalizeWorkspacePath('@/a.generated.ts'),
        schema: tuple(),
        required: true,
      }),
    Error,
    'Unhandled schema type: tuple',
  )
})

Deno.test('needsCoercion - a schema type it has no case for fails and names the type', () => {
  assertThrows(() => needsCoercion(tuple()), Error, 'Unhandled schema type: tuple')
})

Deno.test('toEffectValue - a custom value passes through', () => {
  const context = toContext()
  const custom = new CustomValue({ context, value: 'Custom' })

  assertStrictEquals(toEffectValue({ context, destinationPath: normalizeWorkspacePath('@/a.generated.ts'), schema: custom, required: true }), custom)
})

Deno.test('toEffectValue - void has its own snippet', () => {
  const value = toEffectValue({
    context: toContext(),
    destinationPath: normalizeWorkspacePath('@/a.generated.ts'),
    schema: OasVoid.empty(),
    required: true,
  })

  assertInstanceOf(value, EffectVoid)
})
