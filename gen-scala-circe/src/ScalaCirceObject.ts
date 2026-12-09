import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { OasObject } from '@skmtc/core/OasObject'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import type { Stringable } from '@skmtc/core/Stringable'
import type { TypeSystemValue } from '@skmtc/core/TypeSystem'
import { createCaseClass } from '@skmtc/lang-scala/createIdentifier'
import { ScalaDefinition } from '@skmtc/lang-scala/ScalaDefinition'
import { ScalaDoc } from '@skmtc/lang-scala/ScalaDoc'
import { ScalaGeneric } from '@skmtc/lang-scala/ScalaGeneric'
import { ScalaSnippet } from '@skmtc/lang-scala/ScalaSnippet'
import { scalaTypes } from '@skmtc/lang-scala/scalaTypes'
import { toValueTypeName } from './base.ts'
import { toScalaCirceValue } from './ScalaCirce.ts'
import { ScalaCirceClass } from './ScalaCirceClass.ts'
import { ScalaCirceOptional } from './ScalaCirceOptional.ts'
import { ScalaCircePlace } from './ScalaCircePlace.ts'
import { ScalaCirceUnknown } from './ScalaCirceScalars.ts'
import { ObjectProperties } from './SchemaFacts.ts'

type ScalaCirceObjectArgs = {
  context: GenerateContextType
  destinationPath: string
  objectSchema: OasObject
  modifiers: Modifiers
  generatorKey: GeneratorKey
  place: ScalaCircePlace
}

/**
 * An object where a type is written: in a field, in a list, in a map.
 *
 * With properties it is a case class, which a type position can only
 * name: `ScalaCirceInlineClass` declares the class in the scope of the
 * place, and writes its name. With none it is a map: `Map[String, T]`
 * for `additionalProperties`, and `Map[String, Json]` for an object that
 * says nothing about its values.
 */
export class ScalaCirceObject extends ScalaSnippet {
  type = 'object' as const
  objectProperties: ScalaCirceInlineClass | null
  recordProperties: ScalaCirceMap | null
  modifiers: Modifiers
  annotation: ScalaCirceOptional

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

    const value = new ObjectProperties(objectSchema).hasProperties
      ? new ScalaCirceInlineClass({ context, generatorKey, destinationPath, objectSchema, place })
      : new ScalaCirceMap({
        context,
        generatorKey,
        destinationPath,
        schema: objectSchema.additionalProperties,
        place,
      })

    this.objectProperties = value instanceof ScalaCirceInlineClass ? value : null
    this.recordProperties = value instanceof ScalaCirceMap ? value : null
    this.annotation = new ScalaCirceOptional({ type: value, modifiers })
  }

  override toString(): string {
    return `${this.annotation}`
  }
}

/**
 * An object where it is declared: the value of a model's own definition.
 *
 * `toIdentifierType` in `base.ts` gives the kind. A case class is its
 * fields and its codecs. A type alias is the map that the type position
 * writes.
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
        reference: place.name,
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

type ScalaCirceInlineClassArgs = {
  context: GenerateContextType
  destinationPath: string
  objectSchema: OasObject
  generatorKey: GeneratorKey
  place: ScalaCircePlace
}

/**
 * An inline object with properties: a case class that the scope of its
 * place declares, and the name that code writes for it.
 *
 * For a property of a class, the scope is the companion of that class,
 * and the name is `Order.ShipTo`. No model can have that name, and two
 * classes can each have a `ShipTo`.
 */
class ScalaCirceInlineClass extends ScalaSnippet {
  reference: Stringable
  properties: Record<string, TypeSystemValue>

  constructor(
    { context, generatorKey, destinationPath, objectSchema, place }: ScalaCirceInlineClassArgs,
  ) {
    super({ context, generatorKey })

    const typeName = place.scope.names.claim(place.name)

    this.reference = place.scope.toReference(typeName)

    const value = new ScalaCirceClass({
      context,
      generatorKey,
      destinationPath,
      objectSchema,
      typeName,
      reference: this.reference,
    })

    this.properties = value.properties

    place.scope.add(
      new ScalaDefinition({ context, identifier: createCaseClass(typeName), value }),
    )
  }

  override toString(): string {
    return `${this.reference}`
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
 * give `Map[String, Json]`. The type of inline values gets the name of
 * the map with `Value`.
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
