import { normalizeWorkspacePath } from '@skmtc/core/normalizeWorkspacePath'
import { assertInstanceOf, assertStrictEquals, assertThrows } from '@std/assert'
import { CustomValue } from '@skmtc/core/CustomValue'
import { OasString } from '@skmtc/core/OasString'
import { OasVoid } from '@skmtc/core/OasVoid'
import { toValibotValue } from '../../src/Valibot.ts'
import { toGenerateContext } from '../helpers/toGenerateContext.ts'
import { ValibotVoid } from '../../src/ValibotVoid.ts'
import { fillers } from '@skmtc/core/testing'

Deno.test('toValibotValue - a schema type it has no case for fails and names the type', () => {
  // As if core had added a type after this router was written.
  const schema = Object.assign(new OasString(fillers.OasString), { type: 'tuple' })

  assertThrows(
    () => toValibotValue({ context: toGenerateContext(), destinationPath: normalizeWorkspacePath('@/a.generated.ts'), schema, required: true }),
    Error,
    'Unhandled schema type: tuple'
  )
})

Deno.test('toValibotValue - a custom value passes through', () => {
  const context = toGenerateContext()
  const custom = new CustomValue({ context, value: 'Custom' })

  assertStrictEquals(toValibotValue({ context, destinationPath: normalizeWorkspacePath('@/a.generated.ts'), schema: custom, required: true }), custom)
})

Deno.test('toValibotValue - void has its own snippet', () => {
  const value = toValibotValue({
    context: toGenerateContext(),
    destinationPath: normalizeWorkspacePath('@/a.generated.ts'),
    schema: OasVoid.empty(),
    required: true,
  })

  assertInstanceOf(value, ValibotVoid)
})
