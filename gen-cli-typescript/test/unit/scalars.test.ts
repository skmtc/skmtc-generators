import { assertEquals } from '@std/assert'
import { scalarTypes } from '../../src/scalars.ts'

Deno.test('scalars - well-known OpenAPI formats default to string', () => {
  scalarTypes.reset()
  assertEquals(scalarTypes.get('date-time'), 'string')
  assertEquals(scalarTypes.get('email'), 'string')
  assertEquals(scalarTypes.get('uuid'), 'string')
  assertEquals(scalarTypes.get('id'), 'string')
})

Deno.test('scalars - unknown format defaults to unknown', () => {
  scalarTypes.reset()
  assertEquals(scalarTypes.get('TotallyMadeUp'), 'unknown')
})

Deno.test('scalars - a format named after an Object.prototype key is unknown', () => {
  scalarTypes.reset()
  assertEquals(scalarTypes.get('toString'), 'unknown')
  assertEquals(scalarTypes.get('constructor'), 'unknown')
})

Deno.test('scalars - setCustomScalars merges over defaults', () => {
  scalarTypes.reset()
  scalarTypes.set({ DateTime: 'string', JSON: 'unknown', BigInt: 'bigint' })

  assertEquals(scalarTypes.get('DateTime'), 'string')
  assertEquals(scalarTypes.get('JSON'), 'unknown')
  assertEquals(scalarTypes.get('BigInt'), 'bigint')
  // Defaults still present
  assertEquals(scalarTypes.get('email'), 'string')
})

Deno.test('scalars - setCustomScalars with replace=true wipes defaults', () => {
  scalarTypes.reset()
  scalarTypes.set({ DateTime: 'string' }, { replace: true })

  assertEquals(scalarTypes.get('DateTime'), 'string')
  // Default should have been wiped — falls through to 'unknown'
  assertEquals(scalarTypes.get('email'), 'unknown')

  // Restore for any later tests in the same run.
  scalarTypes.reset()
})

Deno.test('scalars - configured override beats default', () => {
  scalarTypes.reset()
  scalarTypes.set({ 'date-time': 'Date' })
  assertEquals(scalarTypes.get('date-time'), 'Date')
  scalarTypes.reset()
})

Deno.test('scalars - getCustomScalarMap snapshot is detached', () => {
  scalarTypes.reset()
  const snapshot = scalarTypes.snapshot()
  scalarTypes.set({ X: 'something' })
  // The earlier snapshot must not see the new entry.
  assertEquals('X' in snapshot, false)
  scalarTypes.reset()
})
