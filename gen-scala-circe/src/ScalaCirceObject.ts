import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { Modifiers } from '@skmtc/core/Modifiers'
import { type Maybe, nothing, Present } from '@skmtc/core/Nothing'
import type { OasObject } from '@skmtc/core/OasObject'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import type { Stringable } from '@skmtc/core/Stringable'
import type { TypeSystemValue } from '@skmtc/core/TypeSystem'
import { ScalaGeneric } from '@skmtc/lang-scala/ScalaGeneric'
import { ScalaSnippet } from '@skmtc/lang-scala/ScalaSnippet'
import { scalaTypes } from '@skmtc/lang-scala/scalaTypes'
import { toValueTypeName } from './base.ts'
import { toScalaCirceValue } from './ScalaCirce.ts'
import { ScalaCirceClass } from './ScalaCirceClass.ts'
import { ScalaCircePlace } from './ScalaCircePlace.ts'
import { ScalaCirceUnknown } from './ScalaCirceScalars.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type ScalaCirceObjectArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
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
  objectProperties: Maybe<ScalaCirceClass>
  recordProperties: Maybe<ScalaCirceMap>
  modifiers: Modifiers
  // The comment above the declaration: the projection reads it here.
  description: Maybe<Stringable>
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

    this.objectProperties = this.value instanceof ScalaCirceClass ? new Present(this.value) : nothing
    this.recordProperties = this.value instanceof ScalaCirceMap ? new Present(this.value) : nothing

    this.description = this.objectProperties
      .map(({ description }) => description)
      .or(objectSchema.description)
  }

  override toString(): string {
    return `${this.value}`
  }
}

type ScalaCirceMapArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  /** The schema of the values: `nothing` for an object that says nothing about them. */
  schema: Maybe<OasSchema | OasRef<'schema'>>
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

    const toValue = toScalaCirceValue(
      new ScalaCircePlace({ scope: place.scope, name: toValueTypeName(place.name) }),
    )

    this.value = schema
      .map((schema): TypeSystemValue => toValue({ destinationPath, schema, required: true, context }))
      .valueOrElse(() =>
        new ScalaCirceUnknown({
          context,
          destinationPath,
          generatorKey,
          modifiers: { required: true, nullable: false },
        })
      )

    this.mapType = new ScalaGeneric({
      name: scalaTypes.map,
      arguments: [scalaTypes.string, this.value],
    })
  }

  override toString(): string {
    return `${this.mapType}`
  }
}
