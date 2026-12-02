import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { GenerateContextType } from '@skmtc/core/generate'
import { isEmpty } from '@skmtc/core/isEmpty'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { OasObject, OasRef, OasSchema } from '@skmtc/core/oas'
import type { TypeSystemValue } from '@skmtc/core/TypeSystem'
import { createStruct } from '@skmtc/lang-swift/createIdentifier'
import { findInlineType } from '@skmtc/lang-swift/findInlineType'
import { SwiftSnippet } from '@skmtc/lang-swift/SwiftSnippet'
import { JSON_VALUE, toInlineName, toInlinePath } from './base.ts'
import { toSwiftCodableType } from './SwiftCodable.ts'
import { SwiftCodableOptional } from './SwiftCodableOptional.ts'
import { SwiftCodableUnknown } from './SwiftCodableScalars.ts'
import { SwiftCodableStruct } from './SwiftCodableStruct.ts'

/** An object that names no property and no value type. */
const EMPTY_OBJECT = `[String: ${JSON_VALUE}]`

type SwiftCodableObjectArgs = {
  context: GenerateContextType
  destinationPath: string
  objectSchema: OasObject
  modifiers: Modifiers
  generatorKey: GeneratorKey
}

/**
 * An object where a type is written: in a property, in an array, in a
 * case of an enum.
 *
 * An object schema has four forms. With properties it is a struct, which
 * a type position can only name: `SwiftCodableInlineStruct` declares the
 * struct in a file of its own. With `additionalProperties` only it is
 * `[String: T]`. With neither it is `[String: JSONValue]`.
 */
export class SwiftCodableObject extends SwiftSnippet {
  type = 'object' as const
  objectProperties: SwiftCodableInlineStruct | null
  recordProperties: SwiftCodableDictionary | null
  modifiers: Modifiers
  annotation: SwiftCodableOptional

  constructor(
    { context, generatorKey, destinationPath, objectSchema, modifiers }: SwiftCodableObjectArgs,
  ) {
    super({ context, generatorKey, stackTrail: objectSchema.stackTrail.clone() })

    this.modifiers = modifiers

    const { additionalProperties } = objectSchema
    const hasProperties = !isEmpty(objectSchema.properties ?? {})

    this.objectProperties = hasProperties
      ? new SwiftCodableInlineStruct({ context, generatorKey, objectSchema })
      : null

    this.recordProperties = !hasProperties && additionalProperties
      ? new SwiftCodableDictionary({
        context,
        generatorKey,
        destinationPath,
        schema: additionalProperties,
      })
      : null

    this.annotation = new SwiftCodableOptional({
      type: this.objectProperties ?? this.recordProperties ?? EMPTY_OBJECT,
      modifiers,
    })
  }

  override toString(): string {
    return `${this.annotation}`
  }
}

/**
 * An object where it is declared: the value of a model's own definition.
 *
 * With properties it is the body of a struct. With none it is the
 * dictionary that the type position writes. `toIdentifierType` in
 * `base.ts` gives the definition its kind by the same rule: a struct, or
 * a type alias.
 */
export class SwiftCodableDeclaredObject extends SwiftSnippet {
  type = 'object' as const
  objectProperties: SwiftCodableStruct | null
  recordProperties: SwiftCodableDictionary | null
  modifiers: Modifiers

  constructor(
    { context, generatorKey, destinationPath, objectSchema, modifiers }: SwiftCodableObjectArgs,
  ) {
    super({ context, generatorKey, stackTrail: objectSchema.stackTrail.clone() })

    this.modifiers = modifiers

    const { additionalProperties } = objectSchema
    const hasProperties = !isEmpty(objectSchema.properties ?? {})

    this.objectProperties = hasProperties
      ? new SwiftCodableStruct({ context, generatorKey, destinationPath, objectSchema })
      : null

    this.recordProperties = !hasProperties && additionalProperties
      ? new SwiftCodableDictionary({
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

type SwiftCodableInlineStructArgs = {
  context: GenerateContextType
  objectSchema: OasObject
  generatorKey: GeneratorKey
}

/**
 * An inline object with properties: a struct declared in a file of its
 * own, and its name. The name comes from where the schema is in the
 * document, so each walk of one schema gives one struct, from any file.
 * A second schema with the same name stops the run (`findInlineType`): a
 * component of that name has the same file.
 */
class SwiftCodableInlineStruct extends SwiftSnippet {
  name: string
  // The type of each property by its key: the contract that peers read.
  properties: Record<string, TypeSystemValue>

  constructor({ context, generatorKey, objectSchema }: SwiftCodableInlineStructArgs) {
    super({ context, generatorKey })

    this.name = toInlineName(objectSchema.stackTrail)

    // The struct has a file of its own, so that two files that use it
    // find one declaration.
    const structPath = toInlinePath(this.name, context)

    const struct = new SwiftCodableStruct({
      context,
      generatorKey,
      destinationPath: structPath,
      objectSchema,
    })

    this.properties = struct.properties

    findInlineType(context, {
      name: this.name,
      stackTrail: objectSchema.stackTrail,
      destinationPath: structPath,
    }) ??
      this.defineAndRegister({
        identifier: createStruct(this.name),
        value: struct,
        destinationPath: structPath,
      })
  }

  override toString(): string {
    return this.name
  }
}

type SwiftCodableDictionaryArgs = {
  context: GenerateContextType
  destinationPath: string
  schema: true | OasSchema | OasRef<'schema'>
  generatorKey: GeneratorKey
}

/**
 * A dictionary with string keys: `[String: T]`. `additionalProperties:
 * true` says nothing about the values, and gives `[String: JSONValue]`,
 * as a schema with no type does.
 */
export class SwiftCodableDictionary extends SwiftSnippet {
  value: TypeSystemValue

  constructor({ context, generatorKey, destinationPath, schema }: SwiftCodableDictionaryArgs) {
    super({ context, generatorKey })

    this.value = schema === true
      ? new SwiftCodableUnknown({ context, generatorKey, modifiers: { required: true } })
      : toSwiftCodableType({ destinationPath, schema, required: true, context })
  }

  override toString(): string {
    return `[String: ${this.value}]`
  }
}
