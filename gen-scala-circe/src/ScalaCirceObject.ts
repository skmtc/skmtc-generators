import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { OasObject } from '@skmtc/core/OasObject'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import type { TypeSystemValue } from '@skmtc/core/TypeSystem'
import { ScalaDoc } from '@skmtc/lang-scala/ScalaDoc'
import { ScalaGeneric } from '@skmtc/lang-scala/ScalaGeneric'
import { ScalaSnippet } from '@skmtc/lang-scala/ScalaSnippet'
import { scalaTypes } from '@skmtc/lang-scala/scalaTypes'
import { toValueTypeName } from './base.ts'
import { toScalaCirceValue } from './ScalaCirce.ts'
import { ScalaCirceClass } from './ScalaCirceClass.ts'
import { ScalaCircePlace } from './ScalaCircePlace.ts'
import { ScalaCirceUnknown } from './ScalaCirceScalars.ts'

type ScalaCirceObjectArgs = {
  context: GenerateContextType
  destinationPath: string
  objectSchema: OasObject
  modifiers: Modifiers
  generatorKey: GeneratorKey
  place: ScalaCircePlace
}

/**
 * An object where it is declared: the value of a model's own definition.
 *
 * `toIdentifierType` in `base.ts` gives the kind. A case class is its
 * fields and its codecs. A type alias is a map.
 *
 * The parser makes each object of the document a component, so an object
 * is always declared. The router stops for an object where a type is
 * written.
 */
export class ScalaCirceDeclaredObject extends ScalaSnippet {
  type = 'object' as const
  objectProperties: ScalaCirceClass | null
  recordProperties: ScalaCirceMap | null
  modifiers: Modifiers
  // The comment above the declaration: the projection reads it here.
  doc: ScalaDoc
  value: ScalaCirceClass | ScalaCirceMap

  constructor(
    { context, generatorKey, destinationPath, objectSchema, modifiers, place }:
      ScalaCirceObjectArgs,
  ) {
    super({
      context,
      generatorKey,
      stackTrail: objectSchema.stackTrail.clone(),
    })

    this.modifiers = modifiers

    this.value = place.declares === 'caseClass'
      ? new ScalaCirceClass({
        context,
        generatorKey,
        destinationPath,
        objectSchema,
        typeName: place.name,
      })
      : new ScalaCirceMap({
        context,
        generatorKey,
        destinationPath,
        schema: objectSchema.additionalProperties,
        place,
      })

    this.objectProperties = this.value instanceof ScalaCirceClass ? this.value : null
    this.recordProperties = this.value instanceof ScalaCirceMap ? this.value : null

    this.doc = this.objectProperties?.doc ??
      new ScalaDoc({ description: objectSchema.description })
  }

  override toString(): string {
    return `${this.value}`
  }
}

type ScalaCirceMapArgs = {
  context: GenerateContextType
  destinationPath: string
  schema: boolean | OasSchema | OasRef<'schema'> | undefined
  generatorKey: GeneratorKey
  place: ScalaCircePlace
}

/**
 * A map with string keys: `Map[String, T]`. `additionalProperties: true`
 * and no `additionalProperties` at all say nothing about the values, and
 * give `Map[String, Json]`. The enum of values that are an inline enum
 * of one value gets the name of the map with `Value`.
 */
export class ScalaCirceMap extends ScalaSnippet {
  value: TypeSystemValue
  /** `Map[String, T]`. A snippet has a `map` of its own, so the field has another name. */
  mapType: ScalaGeneric

  constructor(
    { context, generatorKey, destinationPath, schema, place }: ScalaCirceMapArgs,
  ) {
    super({ context, generatorKey })

    this.value = typeof schema !== 'object'
      ? new ScalaCirceUnknown({
        context,
        destinationPath,
        generatorKey,
        modifiers: { required: true },
      })
      : toScalaCirceValue(
        new ScalaCircePlace({ scope: place.scope, name: toValueTypeName(place.name) }),
      )({ destinationPath, schema, required: true, context })

    this.mapType = new ScalaGeneric({
      name: scalaTypes.map,
      arguments: [scalaTypes.string, this.value],
    })
  }

  override toString(): string {
    return `${this.mapType}`
  }
}
