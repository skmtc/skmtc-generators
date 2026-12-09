import { isEmpty } from '@skmtc/core/isEmpty'
import { GoSnippet } from '@skmtc/lang-go'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { OasObject } from '@skmtc/core/OasObject'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import type { TypeSystemValue } from '@skmtc/core/TypeSystem'
import { toGoJsonType } from './GoJson.ts'
import { GoJsonStruct } from './GoJsonStruct.ts'
import { GoJsonUnknown } from './GoJsonScalars.ts'

/** An object that names no property and no value type. */
const EMPTY_OBJECT = 'map[string]any'

type GoJsonObjectArgs = {
  context: GenerateContextType
  destinationPath: string
  objectSchema: OasObject
  modifiers: Modifiers
  generatorKey: GeneratorKey
}

/**
 * An object: the value of a model's own definition.
 *
 * With properties it is a struct. With `additionalProperties` only it is
 * `map[string]T`. With neither it is `map[string]any`. `toIdentifierType`
 * in `base.ts` gives the definition its kind by the same rule: a type, or
 * an alias.
 */
export class GoJsonObject extends GoSnippet {
  type = 'object' as const
  objectProperties: GoJsonStruct | null
  recordProperties: GoJsonMap | null
  modifiers: Modifiers

  constructor(
    { context, generatorKey, destinationPath, objectSchema, modifiers }:
      GoJsonObjectArgs,
  ) {
    super({
      context,
      generatorKey,
      stackTrail: objectSchema.stackTrail.clone(),
    })

    this.modifiers = modifiers

    const { additionalProperties } = objectSchema
    const hasProperties = !isEmpty(objectSchema.properties)

    this.objectProperties = hasProperties
      ? new GoJsonStruct({ context, generatorKey, destinationPath, objectSchema })
      : null

    this.recordProperties = !hasProperties && additionalProperties
      ? new GoJsonMap({
        context,
        generatorKey,
        destinationPath,
        schema: additionalProperties,
      })
      : null
  }

  override toString(): string {
    return `${this.objectProperties ?? this.recordProperties ?? EMPTY_OBJECT}`
  }
}

type GoJsonMapArgs = {
  context: GenerateContextType
  destinationPath: string
  schema: true | OasSchema | OasRef<'schema'>
  generatorKey: GeneratorKey
}

/**
 * A map with string keys: `map[string]T`. `additionalProperties: true`
 * and an empty schema say nothing about the values, and give
 * `map[string]any`.
 */
export class GoJsonMap extends GoSnippet {
  value: TypeSystemValue

  constructor(
    { context, generatorKey, destinationPath, schema }: GoJsonMapArgs,
  ) {
    super({ context, generatorKey })

    this.value = schema === true || isEmpty(schema)
      ? new GoJsonUnknown({ context, generatorKey })
      : toGoJsonType({ destinationPath, schema, required: true, context })
  }

  override toString(): string {
    return `map[string]${this.value}`
  }
}
