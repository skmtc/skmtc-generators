import { normalizeWorkspacePath } from '@skmtc/core/normalizeWorkspacePath'
import { assertEquals, assertInstanceOf, assertStrictEquals, assertThrows } from '@std/assert'
import { CustomValue } from '@skmtc/core/CustomValue'
import { GenerateContext } from '@skmtc/core/GenerateContext'
import { OasDocument } from '@skmtc/core/OasDocument'
import { nothing, Present } from '@skmtc/core/Nothing'
import { OasObject } from '@skmtc/core/OasObject'
import { OasString } from '@skmtc/core/OasString'
import { OasUnknown } from '@skmtc/core/OasUnknown'
import { OasVoid } from '@skmtc/core/OasVoid'
import * as log from '@std/log/logger'
import { toKotlinValue } from '../src/Kotlin.ts'
import { kotlinJacksonEntry } from '../src/mod.ts'
import { KotlinVoid } from '../src/KotlinScalars.ts'
import { fillers } from '@skmtc/core/testing'

const toContext = () =>
  new GenerateContext({
    document: { type: 'oas', value: new OasDocument() },
    settings: undefined,
    logger: new log.Logger('test', 'ERROR'),
    captureCurrentResult: () => {},
    // @ts-expect-error - the map is generic over the enrichment type; one entry is not
    toGeneratorConfigMap: () => ({ '@skmtc/gen-kotlin-jackson': kotlinJacksonEntry })
  })

Deno.test('toKotlinValue - a schema type it has no case for fails and names the type', () => {
  // As if core had added a type after this router was written.
  const schema = Object.assign(new OasString(fillers.OasString), { type: 'tuple' })

  assertThrows(
    () => toKotlinValue({ context: toContext(), destinationPath: normalizeWorkspacePath('@/A.generated.kt'), schema, required: true }),
    Error,
    'Unhandled schema type: tuple',
  )
})

Deno.test('toKotlinValue - a custom value passes through', () => {
  const context = toContext()
  const custom = new CustomValue({ context, value: 'Custom' })

  assertStrictEquals(toKotlinValue({ context, destinationPath: normalizeWorkspacePath('@/A.generated.kt'), schema: custom, required: true }), custom)
})

Deno.test('toKotlinValue - void has its own snippet', () => {
  const value = toKotlinValue({
    context: toContext(),
    destinationPath: normalizeWorkspacePath('@/A.generated.kt'),
    schema: OasVoid.empty(),
    required: true,
  })

  assertInstanceOf(value, KotlinVoid)
})

// The parser makes each object of the document a component, so only an
// object that is not in the document (the one of `toParametersObject()`)
// can reach a type position. Kotlin has no anonymous class for it.
Deno.test('toKotlinValue - an object with properties in a type position fails and names its place', () => {
  const schema = new OasObject({ ...fillers.OasObject, properties: { id: new OasString(fillers.OasString) } })

  assertThrows(
    () => toKotlinValue({ context: toContext(), destinationPath: normalizeWorkspacePath('@/A.generated.kt'), schema, required: true }),
    Error,
    'is an object where a type is written, which gen-kotlin-jackson cannot render',
  )
})

Deno.test('toKotlinValue - a map in a type position renders its type', () => {
  const schema = new OasObject({ ...fillers.OasObject, additionalProperties: new Present(new OasString(fillers.OasString)) })

  assertStrictEquals(
    `${toKotlinValue({ context: toContext(), destinationPath: normalizeWorkspacePath('@/A.generated.kt'), schema, required: true })}`,
    'Map<String, String>',
  )
})

Deno.test('toKotlinValue - a map that says nothing about its values takes any value', () => {
  const toMap = (additionalProperties: OasObject['additionalProperties']) =>
    `${toKotlinValue({
      context: toContext(),
      destinationPath: normalizeWorkspacePath('@/A.generated.kt'),
      schema: new OasObject({ ...fillers.OasObject, additionalProperties }),
      required: true,
    })}`

  assertEquals(
    [nothing, new Present(new OasUnknown(fillers.OasUnknown))].map(toMap),
    Array(2).fill('Map<String, Any?>'),
  )
})
