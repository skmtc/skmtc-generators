import { assertInstanceOf, assertStrictEquals, assertThrows } from '@std/assert'
import { CustomValue } from '@skmtc/core/CustomValue'
import { GenerateContext } from '@skmtc/core/GenerateContext'
import { OasDocument } from '@skmtc/core/OasDocument'
import { OasString } from '@skmtc/core/OasString'
import { OasVoid } from '@skmtc/core/OasVoid'
import * as log from '@std/log/logger'
import { toKotlinValue } from '../src/Kotlin.ts'
import { kotlinJacksonEntry } from '../src/mod.ts'
import { KotlinVoid } from '../src/KotlinScalars.ts'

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
  const schema = Object.assign(new OasString(OasString.filler), { type: 'tuple' })

  assertThrows(
    () => toKotlinValue({ context: toContext(), destinationPath: '@/A.generated.kt', schema, required: true }),
    Error,
    'Unhandled schema type: tuple',
  )
})

Deno.test('toKotlinValue - a custom value passes through', () => {
  const context = toContext()
  const custom = new CustomValue({ context, value: 'Custom' })

  assertStrictEquals(toKotlinValue({ context, destinationPath: '@/A.generated.kt', schema: custom, required: true }), custom)
})

Deno.test('toKotlinValue - void has its own snippet', () => {
  const value = toKotlinValue({
    context: toContext(),
    destinationPath: '@/A.generated.kt',
    schema: OasVoid.empty(),
    required: true,
  })

  assertInstanceOf(value, KotlinVoid)
})
