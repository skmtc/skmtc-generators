import { assert, assertFalse, assertThrows } from '@std/assert'
import { OasComponents } from '@skmtc/core/OasComponents'
import { OasDocument } from '@skmtc/core/OasDocument'
import { OasInfo } from '@skmtc/core/OasInfo'
import { OasObject } from '@skmtc/core/OasObject'
import { OasRef } from '@skmtc/core/OasRef'
import { OasUnion } from '@skmtc/core/OasUnion'
import { StackTrail } from '@skmtc/core/StackTrail'
import type { RefName } from '@skmtc/core/RefName'
import { openModel, repeatsModel } from '../src/openModels.ts'
import { fillers } from '@skmtc/core/testing'

// The parser turns a one-member `oneOf`, `anyOf` or `allOf` into its member, so
// a full run never reaches this branch. `schemaToField` unwraps the union, and
// `repeatsModel` must answer for the same member.
Deno.test('repeatsModel - a one-member union repeats the model its member repeats', () => {
  const ref = new OasRef<'schema'>(
    { refType: 'schema', $ref: '#/components/schemas/Node' },
    {
      parsedDocument: {
        type: 'oas',
        value: new OasDocument({
          openapi: '3.0.0',
          info: new OasInfo({ ...fillers.OasInfo, title: 'Fixture API', version: '1.0.0' }),
          operations: [],
          components: new OasComponents({
            schemas: { ['Node' as RefName]: new OasObject(fillers.OasObject) }
          })
        })
      },
      currentStackTrail: new StackTrail([])
    }
  )
  const schema = new OasUnion({ ...fillers.OasUnion, members: [ref] })

  assert(repeatsModel({ schema, openModels: openModel({ schema: ref, openModels: new Set() }) }))
  assertFalse(repeatsModel({ schema, openModels: new Set() }))
})

// In a full run gen-zod meets the loop first, so this branch has a test here.
Deno.test('repeatsModel - a loop of references throws the error that names the loop', () => {
  const schemas: Record<RefName, OasRef<'schema'>> = {}
  const context = {
    parsedDocument: {
      type: 'oas' as const,
      value: new OasDocument({
        openapi: '3.0.0',
        info: new OasInfo({ ...fillers.OasInfo, title: 'Fixture API', version: '1.0.0' }),
        operations: [],
        components: new OasComponents({ schemas })
      })
    },
    currentStackTrail: new StackTrail([])
  }
  const loopA = new OasRef<'schema'>({ refType: 'schema', $ref: '#/components/schemas/LoopB' }, context)

  schemas['LoopA' as RefName] = loopA
  schemas['LoopB' as RefName] = new OasRef({ refType: 'schema', $ref: '#/components/schemas/LoopA' }, context)

  assertThrows(() => repeatsModel({ schema: loopA, openModels: new Set() }), Error, 'leads into a loop of $refs')
})
