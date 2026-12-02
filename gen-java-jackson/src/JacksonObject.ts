import type { GenerateContextType } from '@skmtc/core/generate'
import { isEmpty } from '@skmtc/core/isEmpty'
import type { OasObject } from '@skmtc/core/OasObject'
import type { JavaBlockItem } from '@skmtc/lang-java/JavaBlock'
import { JavaName } from '@skmtc/lang-java/JavaName'
import { JavaNestedType } from '@skmtc/lang-java/JavaNestedType'
import { JavaSnippet } from '@skmtc/lang-java/JavaSnippet'
import { JavaTypeName } from '@skmtc/lang-java/JavaTypeName'
import { GENERATOR_KEY, VALUE } from './base.ts'
import { type JacksonType, toJacksonValue } from './Jackson.ts'
import { JacksonRecord } from './JacksonRecord.ts'
import { JacksonUnknown } from './JacksonScalars.ts'
import { JacksonValueRecord } from './JacksonValueRecord.ts'
import { MAP } from './lib.ts'

type JacksonObjectArgs = {
  context: GenerateContextType
  destinationPath: string
  objectSchema: OasObject
  inlineName: string
}

/**
 * An object where a type is written: in a component, in a list.
 *
 * With properties it is a record, which a type position can only name:
 * the record is a nested type of the file, named `inlineName`. With no
 * properties it is a map: `Map<String, T>`.
 */
export class JacksonObject extends JavaSnippet {
  type: JavaNestedType | JacksonMap

  constructor(
    { context, destinationPath, objectSchema, inlineName }: JacksonObjectArgs,
  ) {
    super({
      context,
      generatorKey: GENERATOR_KEY,
      stackTrail: objectSchema.stackTrail.clone(),
    })

    this.type = isEmpty(objectSchema.properties ?? {})
      ? new JacksonMap({ context, destinationPath, objectSchema, inlineName })
      : new JavaNestedType({
        context,
        destinationPath,
        declaration: new JacksonRecord({
          context,
          destinationPath,
          objectSchema,
          name: inlineName,
          nestedTypes: [],
        }),
      })
  }

  override toString(): string {
    return `${this.type}`
  }
}

type JacksonDeclaredObjectArgs = {
  context: GenerateContextType
  destinationPath: string
  objectSchema: OasObject
  /** The name of the record that the model declares. */
  name: string
  nestedTypes: JavaBlockItem
}

/**
 * An object where it is declared: a model's own type.
 *
 * With properties it is a record with a component for each. With none it
 * is a record with the one component `value`, of the map that the type
 * position writes.
 */
export class JacksonDeclaredObject extends JavaSnippet {
  declaration: JacksonRecord | JacksonValueRecord

  constructor(
    { context, destinationPath, objectSchema, name, nestedTypes }:
      JacksonDeclaredObjectArgs,
  ) {
    super({
      context,
      generatorKey: GENERATOR_KEY,
      stackTrail: objectSchema.stackTrail.clone(),
    })

    this.declaration = isEmpty(objectSchema.properties ?? {})
      ? new JacksonValueRecord({
        context,
        destinationPath,
        name,
        nestedTypes,
        description: objectSchema.description,
        type: new JacksonMap({
          context,
          destinationPath,
          objectSchema,
          inlineName: name,
        }),
      })
      : new JacksonRecord({
        context,
        destinationPath,
        objectSchema,
        name,
        nestedTypes,
      })
  }

  override toString(): string {
    return `${this.declaration}`
  }
}

/**
 * A map with string keys: `Map<String, T>`, where `T` is the type of
 * `additionalProperties`. An object that says nothing about its values
 * gives `Map<String, Object>`.
 */
class JacksonMap extends JavaSnippet {
  map: JavaTypeName
  value: JacksonType

  constructor(
    { context, destinationPath, objectSchema, inlineName }: JacksonObjectArgs,
  ) {
    super({ context, generatorKey: GENERATOR_KEY })

    const { additionalProperties } = objectSchema

    this.map = new JavaTypeName({
      context,
      destinationPath,
      qualifiedName: MAP,
    })

    this.value = typeof additionalProperties === 'object'
      ? toJacksonValue({
        context,
        destinationPath,
        schema: additionalProperties,
        inlineName: new JavaName(inlineName, VALUE).toTypeName(),
      })
      : new JacksonUnknown({ context })
  }

  override toString(): string {
    return `${this.map}<String, ${this.value}>`
  }
}
