import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import { isEmpty } from '@skmtc/core/isEmpty'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { OasObject, OasRef, OasSchema } from '@skmtc/core/oas'
import type { TypeSystemValue } from '@skmtc/core/TypeSystem'
import { createCaseClass } from '@skmtc/lang-scala/createIdentifier'
import { findInlineType } from '@skmtc/lang-scala/findInlineType'
import { ScalaGeneric } from '@skmtc/lang-scala/ScalaGeneric'
import { ScalaSnippet } from '@skmtc/lang-scala/ScalaSnippet'
import { toInlineClassName, toInlineClassPath } from './base.ts'
import { type Declaration, toScalaCirceType } from './ScalaCirce.ts'
import { ScalaCirceClass } from './ScalaCirceClass.ts'
import { ScalaCirceOptional } from './ScalaCirceOptional.ts'
import { ScalaCirceUnknown } from './ScalaCirceScalars.ts'

type ScalaCirceObjectArgs = {
  context: GenerateContextType
  destinationPath: string
  objectSchema: OasObject
  modifiers: Modifiers
  generatorKey: GeneratorKey
}

/**
 * An object where a type is written: in a field, in a list, in a map.
 *
 * With properties it is a case class, which a type position can only
 * name: `ScalaCirceInlineClass` declares the class beside the definition
 * that uses it. With none it is a map: `Map[String, T]` for
 * `additionalProperties`, and `Map[String, Json]` for an object that says
 * nothing about its values.
 */
export class ScalaCirceObject extends ScalaSnippet {
  type = 'object' as const
  objectProperties: ScalaCirceInlineClass | null
  recordProperties: ScalaCirceMap | null
  modifiers: Modifiers
  annotation: ScalaCirceOptional

  constructor(
    { context, generatorKey, destinationPath, objectSchema, modifiers }: ScalaCirceObjectArgs,
  ) {
    super({
      context,
      generatorKey,
      stackTrail: objectSchema.stackTrail.clone(),
    })

    this.modifiers = modifiers

    const value = isEmpty(objectSchema.properties ?? {})
      ? new ScalaCirceMap({
        context,
        generatorKey,
        destinationPath,
        schema: objectSchema.additionalProperties,
      })
      : new ScalaCirceInlineClass({ context, generatorKey, objectSchema })

    this.objectProperties = value instanceof ScalaCirceInlineClass ? value : null
    this.recordProperties = value instanceof ScalaCirceMap ? value : null
    this.annotation = new ScalaCirceOptional({ type: value, modifiers })
  }

  override toString(): string {
    return `${this.annotation}`
  }
}

type ScalaCirceDeclaredObjectArgs = ScalaCirceObjectArgs & {
  declaration: Declaration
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
  // The comment above the declaration: Scala's definition reads it here.
  description: string | undefined
  value: ScalaCirceClass | ScalaCirceMap

  constructor(
    { context, generatorKey, destinationPath, objectSchema, modifiers, declaration }:
      ScalaCirceDeclaredObjectArgs,
  ) {
    super({
      context,
      generatorKey,
      stackTrail: objectSchema.stackTrail.clone(),
    })

    this.modifiers = modifiers
    this.description = objectSchema.description

    this.value = declaration.kind === 'caseClass'
      ? new ScalaCirceClass({
        context,
        generatorKey,
        destinationPath,
        objectSchema,
        typeName: declaration.name,
      })
      : new ScalaCirceMap({
        context,
        generatorKey,
        destinationPath,
        schema: objectSchema.additionalProperties,
      })

    this.objectProperties = this.value instanceof ScalaCirceClass ? this.value : null
    this.recordProperties = this.value instanceof ScalaCirceMap ? this.value : null
  }

  override toString(): string {
    return `${this.value}`
  }
}

type ScalaCirceInlineClassArgs = {
  context: GenerateContextType
  objectSchema: OasObject
  generatorKey: GeneratorKey
}

/**
 * An inline object with properties: a case class declared in a file of
 * its own, and its name. The name comes from where the schema is in the
 * document, so each walk of one schema gives one class, from any file.
 * A second schema with the same name stops the run (`findInlineType`): a
 * component of that name has the same file.
 */
class ScalaCirceInlineClass extends ScalaSnippet {
  name: string
  properties: Record<string, TypeSystemValue>

  constructor(
    { context, generatorKey, objectSchema }: ScalaCirceInlineClassArgs,
  ) {
    super({ context, generatorKey })

    this.name = toInlineClassName(objectSchema.stackTrail)

    // The class has a file of its own, so that two files that use it
    // declare it once.
    const classPath = toInlineClassPath(this.name, context)

    const value = new ScalaCirceClass({
      context,
      generatorKey,
      destinationPath: classPath,
      objectSchema,
      typeName: this.name,
    })

    this.properties = value.properties

    findInlineType(context, {
      name: this.name,
      stackTrail: objectSchema.stackTrail,
      destinationPath: classPath,
    }) ??
      this.defineAndRegister({
        identifier: createCaseClass(this.name),
        value,
        destinationPath: classPath,
      })
  }

  override toString(): string {
    return this.name
  }
}

type ScalaCirceMapArgs = {
  context: GenerateContextType
  destinationPath: string
  schema: boolean | OasSchema | OasRef<'schema'> | undefined
  generatorKey: GeneratorKey
}

/**
 * A map with string keys: `Map[String, T]`. `additionalProperties: true`,
 * an empty schema and no `additionalProperties` at all say nothing about
 * the values, and give `Map[String, Json]`.
 */
export class ScalaCirceMap extends ScalaSnippet {
  value: TypeSystemValue
  map: ScalaGeneric

  constructor(
    { context, generatorKey, destinationPath, schema }: ScalaCirceMapArgs,
  ) {
    super({ context, generatorKey })

    this.value = typeof schema !== 'object' || isEmpty(schema)
      ? new ScalaCirceUnknown({
        context,
        destinationPath,
        generatorKey,
        modifiers: { required: true },
      })
      : toScalaCirceType({ destinationPath, schema, required: true, context })

    this.map = new ScalaGeneric({ name: 'Map', arguments: ['String', this.value] })
  }

  override toString(): string {
    return `${this.map}`
  }
}
