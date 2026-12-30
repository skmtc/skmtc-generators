import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { GenerateContextType } from '@skmtc/core/generate'
import { isEmpty } from '@skmtc/core/isEmpty'
import type { Modifiers } from '@skmtc/core/Modifiers'
import { type Maybe, nothing, Present } from '@skmtc/core/Nothing'
import type { OasObject } from '@skmtc/core/OasObject'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import type { TypeSystemValue } from '@skmtc/core/TypeSystem'
import { createStruct } from '@skmtc/lang-swift/createIdentifier'
import { SwiftDictionaryType } from '@skmtc/lang-swift/SwiftDictionaryType'
import { SwiftSnippet } from '@skmtc/lang-swift/SwiftSnippet'
import type { SwiftTypeScope } from '@skmtc/lang-swift/SwiftTypeScope'
import { VALUE } from './base.ts'
import { toSwiftCodableValue } from './SwiftCodable.ts'
import { SwiftCodableOptional } from './SwiftCodableOptional.ts'
import { SwiftCodableUnknown } from './SwiftCodableScalars.ts'
import { SwiftCodableStruct } from './SwiftCodableStruct.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type SwiftCodableObjectArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  objectSchema: OasObject
  modifiers: Modifiers
  generatorKey: GeneratorKey
  scope: SwiftTypeScope
}

/**
 * An object: the name of a struct, or a dictionary.
 *
 * With properties it is a struct: `SwiftCodableInlineStruct` declares
 * the struct in the scope and gives its name. With none it is a
 * dictionary of the schema of its values: `[String: T]` for
 * `additionalProperties`, and `[String: JSONValue]` for an object that
 * names none.
 *
 * The parser makes each object of the document a component, so an
 * object of the document arrives here as the schema of a model only.
 * Another generator can still give this generator an object of its own,
 * such as the object of `toParametersObject()`.
 */
export class SwiftCodableObject extends SwiftSnippet {
  type = 'object' as const
  /** The one form that the object has. */
  shape: SwiftCodableInlineStruct | SwiftCodableDictionary
  // The two fields of the TypeSystemObject contract that peers read.
  objectProperties: Maybe<SwiftCodableInlineStruct>
  recordProperties: Maybe<SwiftCodableDictionary>
  modifiers: Modifiers
  annotation: SwiftCodableOptional

  constructor(
    { context, generatorKey, destinationPath, objectSchema, modifiers, scope }:
      SwiftCodableObjectArgs,
  ) {
    super({
      context,
      generatorKey,
      stackTrail: objectSchema.stackTrail.clone(),
    })

    this.modifiers = modifiers

    this.shape = isEmpty(objectSchema.properties)
      ? new SwiftCodableDictionary({
        context,
        generatorKey,
        destinationPath,
        schema: objectSchema.additionalProperties,
        scope,
      })
      : new SwiftCodableInlineStruct({
        context,
        generatorKey,
        destinationPath,
        objectSchema,
        scope,
      })

    this.objectProperties = this.shape.objectProperties
    this.recordProperties = this.shape.recordProperties

    this.annotation = new SwiftCodableOptional({ type: this.shape, modifiers })
  }

  override toString(): string {
    return `${this.annotation}`
  }
}

type SwiftCodableInlineStructArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  objectSchema: OasObject
  generatorKey: GeneratorKey
  scope: SwiftTypeScope
}

/**
 * An object with properties: a struct that the scope declares, and its
 * name. The scope of a model makes it the declaration of the model. The
 * scope of another declaration declares it in the file of that
 * declaration.
 */
class SwiftCodableInlineStruct extends SwiftSnippet {
  // What this form is in the TypeSystemObject contract.
  objectProperties: Present<SwiftCodableInlineStruct> = new Present(this)
  recordProperties = nothing
  name: string
  // The type of each property by its key: the contract that peers read.
  properties: Record<string, TypeSystemValue>

  constructor(
    { context, generatorKey, destinationPath, objectSchema, scope }:
      SwiftCodableInlineStructArgs,
  ) {
    super({ context, generatorKey })

    const struct = new SwiftCodableStruct({
      context,
      generatorKey,
      destinationPath,
      objectSchema,
    })

    this.properties = struct.properties
    this.name = scope.declare({ createIdentifier: createStruct, value: struct })
  }

  override toString(): string {
    return this.name
  }
}

type SwiftCodableDictionaryArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  /** The schema of each value. `nothing` for an object that names none. */
  schema: Maybe<OasSchema | OasRef<'schema'>>
  generatorKey: GeneratorKey
  scope: SwiftTypeScope
}

/**
 * A dictionary with string keys: `[String: T]`. An object that names no
 * schema for its values gives `[String: JSONValue]`, as a schema with no
 * type does.
 */
export class SwiftCodableDictionary extends SwiftSnippet {
  // What this form is in the TypeSystemObject contract.
  objectProperties = nothing
  recordProperties: Present<SwiftCodableDictionary> = new Present(this)
  value: TypeSystemValue
  type: SwiftDictionaryType

  constructor(
    { context, generatorKey, destinationPath, schema, scope }:
      SwiftCodableDictionaryArgs,
  ) {
    super({ context, generatorKey })

    this.value = schema
      .map((schema): TypeSystemValue =>
        toSwiftCodableValue({
          destinationPath,
          schema,
          required: true,
          context,
          scope: scope.toChild(VALUE),
        })
      )
      .valueOrElse(() =>
        new SwiftCodableUnknown({
          context,
          generatorKey,
          modifiers: { required: true, nullable: false },
        })
      )

    this.type = new SwiftDictionaryType(this.value)
  }

  override toString(): string {
    return `${this.type}`
  }
}
