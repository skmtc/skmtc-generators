import { isEmpty } from '@skmtc/core/isEmpty'
import { GoSnippet } from '@skmtc/lang-go'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import { type Maybe, nothing, Present } from '@skmtc/core/Nothing'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { OasObject } from '@skmtc/core/OasObject'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import type { TypeSystemValue } from '@skmtc/core/TypeSystem'
import { toGoJsonType } from './GoJson.ts'
import { GoJsonOptional } from './GoJsonOptional.ts'
import { GoJsonStruct } from './GoJsonStruct.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

/** An object that names no property and no value type. */
const EMPTY_OBJECT = 'map[string]any'

type GoJsonObjectArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  objectSchema: OasObject
  modifiers: Modifiers
  generatorKey: GeneratorKey
}

/**
 * An object where a type is written: in a field, in a slice, in a map.
 *
 * It has the forms of `GoJsonDeclaredObject`. A struct is a value of its
 * own, so where it can be absent or `null` it is a pointer:
 * `*struct { … }`. A map can be `nil` itself.
 *
 * The parser makes each object of a document a component, so a type
 * position of a document has a `$ref`. An object that another generator
 * gives with no `$ref` arrives here.
 */
export class GoJsonObject extends GoSnippet {
  type = 'object' as const
  objectProperties: Maybe<GoJsonStruct>
  recordProperties: Maybe<GoJsonMap>
  modifiers: Modifiers
  value: GoJsonOptional | GoJsonDeclaredObject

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

    const declared = new GoJsonDeclaredObject({
      context,
      generatorKey,
      destinationPath,
      objectSchema,
      modifiers,
    })

    this.objectProperties = declared.objectProperties
    this.recordProperties = declared.recordProperties

    this.value = declared.objectProperties
      .map(() => new GoJsonOptional({ type: declared, modifiers }))
      .valueOr(declared)
  }

  override toString(): string {
    return `${this.value}`
  }
}

/**
 * An object where it is declared: the value of a model's own definition.
 *
 * With properties it is a struct. With `additionalProperties` only it is
 * `map[string]T`. With neither it is `map[string]any`. `toIdentifierType`
 * in `base.ts` gives the definition its kind by the same rule: a type, or
 * an alias.
 */
export class GoJsonDeclaredObject extends GoSnippet {
  type = 'object' as const
  // The two fields of the TypeSystemObject contract that peers read.
  objectProperties: Maybe<GoJsonStruct>
  recordProperties: Maybe<GoJsonMap>
  modifiers: Modifiers
  value: GoJsonStruct | GoJsonMap | typeof EMPTY_OBJECT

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

    const hasProperties = !isEmpty(objectSchema.properties)

    const struct: Maybe<GoJsonStruct> = hasProperties
      ? new Present(new GoJsonStruct({ context, generatorKey, destinationPath, objectSchema }))
      : nothing

    const map: Maybe<GoJsonMap> = hasProperties
      ? nothing
      : objectSchema.additionalProperties.map((schema) =>
        new GoJsonMap({ context, generatorKey, destinationPath, schema })
      )

    this.objectProperties = struct
    this.recordProperties = map
    this.value = struct.or(map).valueOr(EMPTY_OBJECT)
  }

  override toString(): string {
    return `${this.value}`
  }
}

type GoJsonMapArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  /** The schema of each value. */
  schema: OasSchema | OasRef<'schema'>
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

    this.value = toGoJsonType({ destinationPath, schema, required: true, context })
  }

  override toString(): string {
    return `map[string]${this.value}`
  }
}
