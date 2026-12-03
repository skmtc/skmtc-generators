import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { OasObject } from '@skmtc/core/OasObject'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import type { TypeSystemValue } from '@skmtc/core/TypeSystem'
import { createStruct } from '@skmtc/lang-rust/createIdentifier'
import { RsGeneric } from '@skmtc/lang-rust/RsGeneric'
import { RsSnippet } from '@skmtc/lang-rust/RsSnippet'
import { RsOption } from '@skmtc/lang-rust/RsType'
import { ObjectShape } from './ObjectShape.ts'
import { toRsSerdeElement } from './RsSerde.ts'
import { RsSerdeInline } from './RsSerdeInline.ts'
import { RsSerdeUnknown } from './RsSerdeScalars.ts'
import { RsSerdeStruct } from './RsSerdeStruct.ts'

type RsSerdeObjectArgs = {
  context: GenerateContextType
  destinationPath: string
  objectSchema: OasObject
  modifiers: Modifiers
  generatorKey: GeneratorKey
}

/**
 * An object where a type is written: in a field, in a `Vec`, in a variant.
 *
 * With properties it is a struct, which a type position can only name:
 * `RsSerdeInlineStruct` declares the struct beside the definition that
 * uses it. With no properties it is a map of its `additionalProperties`.
 */
export class RsSerdeObject extends RsSnippet {
  type = 'object' as const
  objectProperties: RsSerdeInlineStruct | null
  recordProperties: RsSerdeMap | null
  modifiers: Modifiers

  constructor(
    { context, generatorKey, destinationPath, objectSchema, modifiers }: RsSerdeObjectArgs,
  ) {
    super({
      context,
      generatorKey,
      stackTrail: objectSchema.stackTrail.clone(),
    })

    this.modifiers = modifiers

    const { isStruct } = new ObjectShape(objectSchema)

    this.objectProperties = isStruct
      ? new RsSerdeInlineStruct({ context, generatorKey, destinationPath, objectSchema, modifiers })
      : null

    this.recordProperties = isStruct ? null : new RsSerdeMap({
      context,
      generatorKey,
      destinationPath,
      schema: objectSchema.additionalProperties,
      modifiers,
    })
  }

  override toString(): string {
    return `${this.objectProperties ?? this.recordProperties}`
  }
}

/**
 * An object where it is declared: the value of a model's own definition.
 *
 * With properties it is the body of a struct. With none it is the map
 * that the type position writes. `toIdentifierType` in `base.ts` gives the
 * definition its kind by the same rule: a struct, or an alias.
 */
export class RsSerdeDeclaredObject extends RsSnippet {
  type = 'object' as const
  objectProperties: RsSerdeStruct | null
  recordProperties: RsSerdeMap | null
  modifiers: Modifiers
  // The attributes above the declaration: the projection reads them here.
  attributes: RsSerdeStruct['attributes']

  constructor(
    { context, generatorKey, destinationPath, objectSchema, modifiers }: RsSerdeObjectArgs,
  ) {
    super({
      context,
      generatorKey,
      stackTrail: objectSchema.stackTrail.clone(),
    })

    this.modifiers = modifiers

    const { isStruct } = new ObjectShape(objectSchema)

    this.objectProperties = isStruct
      ? new RsSerdeStruct({ context, generatorKey, destinationPath, objectSchema })
      : null

    this.attributes = this.objectProperties?.attributes ?? []

    this.recordProperties = isStruct ? null : new RsSerdeMap({
      context,
      generatorKey,
      destinationPath,
      schema: objectSchema.additionalProperties,
      modifiers,
    })
  }

  override toString(): string {
    return `${this.objectProperties ?? this.recordProperties}`
  }
}

/**
 * An inline object with properties: a struct declared in the file that
 * uses it, and its name there.
 */
class RsSerdeInlineStruct extends RsSnippet {
  // The type of each property by its key: the contract that peers read.
  properties: Record<string, TypeSystemValue>
  name: RsSerdeInline

  constructor(
    { context, generatorKey, destinationPath, objectSchema, modifiers }: RsSerdeObjectArgs,
  ) {
    super({ context, generatorKey })

    const struct = new RsSerdeStruct({ context, generatorKey, destinationPath, objectSchema })

    this.properties = struct.properties

    this.name = new RsSerdeInline({
      context,
      generatorKey,
      destinationPath,
      stackTrail: objectSchema.stackTrail,
      createIdentifier: createStruct,
      value: struct,
      modifiers,
    })
  }

  override toString(): string {
    return `${this.name}`
  }
}

type RsSerdeMapArgs = {
  context: GenerateContextType
  destinationPath: string
  schema: boolean | OasSchema | OasRef<'schema'> | undefined
  modifiers: Modifiers
  generatorKey: GeneratorKey
}

/**
 * A map with string keys: `HashMap<String, T>`, with its import. No
 * `additionalProperties`, `true` and `false` say nothing about the
 * values, and give `HashMap<String, serde_json::Value>`.
 *
 * A `HashMap` keeps its values on the heap, so a value of the model's own
 * cycle needs no `Box`.
 */
export class RsSerdeMap extends RsSnippet {
  value: TypeSystemValue
  annotation: RsOption

  constructor(
    { context, generatorKey, destinationPath, schema, modifiers }: RsSerdeMapArgs,
  ) {
    super({ context, generatorKey })

    this.value = typeof schema !== 'object'
      ? new RsSerdeUnknown({ context, generatorKey, modifiers: { required: true } })
      : toRsSerdeElement({ destinationPath, schema, required: true, context })

    this.annotation = new RsOption({
      type: new RsGeneric({ name: 'HashMap', arguments: ['String', this.value] }),
      modifiers,
    })

    this.register({ imports: { 'std::collections': ['HashMap'] }, destinationPath })
  }

  override toString(): string {
    return `${this.annotation}`
  }
}
