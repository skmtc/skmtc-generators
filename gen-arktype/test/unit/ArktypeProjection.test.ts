import { assertEquals } from '@std/assert'
import { ArktypeProjection } from '@skmtc/gen-arktype'
import type { RefName } from '@skmtc/core/RefName'
import { toSchemaComponentRef } from '@skmtc/core/refFns'
import { StackTrail } from '@skmtc/core/StackTrail'
import { toGenerateContext } from '../helpers/toGenerateContext.ts'
import { toParseContext } from '../helpers/toParseContext.ts'

Deno.test('ArktypeProjection - simple object type', () => {
  const schemas = {
    User: {
      type: 'object' as const,
      properties: {
        name: { type: 'string' as const },
        age: { type: 'number' as const }
      },
      required: ['name', 'age']
    }
  }

  const stackTrail = new StackTrail(['TEST'])
  const parseContext = toParseContext({ schemas })
  const oasDocument = parseContext.parse(stackTrail)
  const context = toGenerateContext({ oasDocument })

  const arktypeProjection = context.insert({ projection: ArktypeProjection, ref: toSchemaComponentRef('User' as RefName) })

  assertEquals(`${arktypeProjection.toValue()}`, 'type({ name: "string", age: "number" })')
})

Deno.test('ArktypeProjection - object with optional properties', () => {
  const schemas = {
    Profile: {
      type: 'object' as const,
      properties: {
        name: { type: 'string' as const },
        bio: { type: 'string' as const }
      },
      required: ['name']
    }
  }

  const stackTrail = new StackTrail(['TEST'])
  const parseContext = toParseContext({ schemas })
  const oasDocument = parseContext.parse(stackTrail)
  const context = toGenerateContext({ oasDocument })

  const arktypeProjection = context.insert({ projection: ArktypeProjection, ref: toSchemaComponentRef('Profile' as RefName) })

  assertEquals(`${arktypeProjection.toValue()}`, 'type({ name: "string", "bio?": "string" })')
})

Deno.test('ArktypeProjection - primitive string type', () => {
  const schemas = {
    UserName: {
      type: 'string' as const
    }
  }

  const stackTrail = new StackTrail(['TEST'])
  const parseContext = toParseContext({ schemas })
  const oasDocument = parseContext.parse(stackTrail)
  const context = toGenerateContext({ oasDocument })

  const arktypeProjection = context.insert({ projection: ArktypeProjection, ref: toSchemaComponentRef('UserName' as RefName) })

  assertEquals(`${arktypeProjection.toValue()}`, 'type("string")')
})

Deno.test('ArktypeProjection - array type', () => {
  const schemas = {
    Tags: {
      type: 'array' as const,
      items: { type: 'string' as const }
    }
  }

  const stackTrail = new StackTrail(['TEST'])
  const parseContext = toParseContext({ schemas })
  const oasDocument = parseContext.parse(stackTrail)
  const context = toGenerateContext({ oasDocument })

  const arktypeProjection = context.insert({ projection: ArktypeProjection, ref: toSchemaComponentRef('Tags' as RefName) })

  assertEquals(`${arktypeProjection.toValue()}`, 'type("string[]")')
})

Deno.test('ArktypeProjection - union type', () => {
  const schemas = {
    StringOrNumber: {
      oneOf: [{ type: 'string' as const }, { type: 'number' as const }]
    }
  }

  const stackTrail = new StackTrail(['TEST'])
  const parseContext = toParseContext({ schemas })
  const oasDocument = parseContext.parse(stackTrail)
  const context = toGenerateContext({ oasDocument })

  const arktypeProjection = context.insert({ projection: ArktypeProjection, ref: toSchemaComponentRef('StringOrNumber' as RefName) })

  assertEquals(`${arktypeProjection.toValue()}`, 'type("string | number")')
})
