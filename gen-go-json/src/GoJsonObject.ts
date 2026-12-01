import { isEmpty } from '@skmtc/core'
import { createType, findInlineType, GoSnippet } from '@skmtc/lang-go'
import type {
  GenerateContextType,
  GeneratorKey,
  Modifiers,
  OasObject,
  OasRef,
  OasSchema,
  TypeSystemValue,
} from '@skmtc/core'
import { toInlineStructName } from './base.ts'
import { toGoJsonType } from './GoJson.ts'
import { GoJsonOptional } from './GoJsonOptional.ts'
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
 * An object where a type is written: in a field, in a slice, in a result.
 *
 * An object schema has four forms. With properties it is a struct, which
 * a type position can only name: `GoJsonInlineStruct` declares the struct
 * beside the definition that uses it. With `additionalProperties` only it
 * is `map[string]T`. With neither it is `map[string]any`. A map can be
 * `nil`, so it is never a pointer.
 */
export class GoJsonObject extends GoSnippet {
  type = 'object' as const
  objectProperties: GoJsonInlineStruct | null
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
    const hasProperties = !isEmpty(objectSchema.properties ?? {})

    this.objectProperties = hasProperties
      ? new GoJsonInlineStruct({
        context,
        generatorKey,
        destinationPath,
        objectSchema,
        modifiers,
      })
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

/**
 * An object where it is declared: the value of a model's own definition.
 *
 * With properties it is a struct. With none it is the map that the type
 * position writes. `toIdentifierType` in `base.ts` gives the definition
 * its kind by the same rule: a type, or an alias.
 */
export class GoJsonDeclaredObject extends GoSnippet {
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
    const hasProperties = !isEmpty(objectSchema.properties ?? {})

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

type GoJsonInlineStructArgs = {
  context: GenerateContextType
  destinationPath: string
  objectSchema: OasObject
  modifiers: Modifiers
  generatorKey: GeneratorKey
}

/**
 * An inline object with properties: a struct declared in the file that
 * uses it, and its name. The name comes from where the schema is in the
 * document, so each walk of one schema gives one struct. A second schema
 * with the same name in the file stops the run (`findInlineType`).
 */
class GoJsonInlineStruct extends GoSnippet {
  name: string
  properties: Record<string, TypeSystemValue>
  annotation: GoJsonOptional

  constructor(
    { context, generatorKey, destinationPath, objectSchema, modifiers }:
      GoJsonInlineStructArgs,
  ) {
    super({ context, generatorKey })

    this.name = toInlineStructName(objectSchema.stackTrail)
    this.annotation = new GoJsonOptional({ type: this.name, modifiers })

    const struct = new GoJsonStruct({
      context,
      generatorKey,
      destinationPath,
      objectSchema,
    })

    this.properties = struct.properties

    findInlineType(context, {
      name: this.name,
      stackTrail: objectSchema.stackTrail,
      destinationPath,
    }) ??
      this.defineAndRegister({
        identifier: createType(this.name),
        value: struct,
        destinationPath,
      })
  }

  override toString(): string {
    return `${this.annotation}`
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
