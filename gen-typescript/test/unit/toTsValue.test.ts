import { normalizeWorkspacePath } from '@skmtc/core/normalizeWorkspacePath'
import { assertInstanceOf, assertStrictEquals, assertThrows } from '@std/assert'
import { CustomValue } from '@skmtc/core/CustomValue'
import { OasString } from '@skmtc/core/OasString'
import { OasVoid } from '@skmtc/core/OasVoid'
import { toTsValue } from '../../src/Ts.ts'
import { toGenerateContext } from '../helpers/toGenerateContext.ts'
import { TsVoid } from '../../src/TsVoid.ts'
import { fillers } from '@skmtc/core/testing'

Deno.test('toTsValue - a schema type it has no case for fails and names the type', () => {
  // As if core had added a type after this router was written.
  const schema = Object.assign(new OasString(fillers.OasString), { type: 'tuple' })

  assertThrows(
    () => toTsValue({ context: toGenerateContext(), destinationPath: normalizeWorkspacePath('@/a.generated.ts'), schema, required: true }),
    Error,
    'Unhandled schema type: tuple'
  )
})

Deno.test('toTsValue - a custom value passes through', () => {
  const context = toGenerateContext()
  const custom = new CustomValue({ context, value: 'Custom' })

  assertStrictEquals(toTsValue({ context, destinationPath: normalizeWorkspacePath('@/a.generated.ts'), schema: custom, required: true }), custom)
})

Deno.test('toTsValue - void has its own snippet', () => {
  const value = toTsValue({
    context: toGenerateContext(),
    destinationPath: normalizeWorkspacePath('@/a.generated.ts'),
    schema: OasVoid.empty(),
    required: true,
  })

  assertInstanceOf(value, TsVoid)
})
