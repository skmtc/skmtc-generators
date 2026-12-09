import type { GenerateContextType } from '@skmtc/core/generate'
import type { OasObject } from '@skmtc/core/OasObject'
import { JavaSnippet } from '@skmtc/lang-java/JavaSnippet'
import { JavaTypeName } from '@skmtc/lang-java/JavaTypeName'
import { GENERATOR_KEY, toInlineName, VALUE } from './base.ts'
import { type JacksonType, toJacksonValue } from './Jackson.ts'
import { JacksonUnknown } from './JacksonScalars.ts'
import { MAP } from './lib.ts'

type JacksonMapArgs = {
  context: GenerateContextType
  destinationPath: string
  objectSchema: OasObject
  /** The name that the object asks for, which an inline value adds `Value` to. */
  inlineName: string
}

/**
 * A map with string keys: `Map<String, T>`, where `T` is the type of
 * `additionalProperties`. An object that says nothing about its values
 * gives `Map<String, Object>`.
 */
export class JacksonMap extends JavaSnippet {
  /** `Map`, with its import. A snippet has a `map` of its own, so the field has another name. */
  mapType: JavaTypeName
  value: JacksonType

  constructor(
    { context, destinationPath, objectSchema, inlineName }: JacksonMapArgs,
  ) {
    super({ context, generatorKey: GENERATOR_KEY })

    const { additionalProperties } = objectSchema

    this.mapType = new JavaTypeName({
      context,
      destinationPath,
      qualifiedName: MAP,
    })

    this.value = typeof additionalProperties === 'object'
      ? toJacksonValue({
        context,
        destinationPath,
        schema: additionalProperties,
        inlineName: toInlineName(inlineName, VALUE),
      })
      : new JacksonUnknown({ context })
  }

  override toString(): string {
    return `${this.mapType}<String, ${this.value}>`
  }
}
