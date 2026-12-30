import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { Modifiers } from '@skmtc/core/Modifiers'
import { type Maybe, type Nothing, nothing, Present } from '@skmtc/core/Nothing'
import type { OasObject } from '@skmtc/core/OasObject'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import type { TypeSystemValue } from '@skmtc/core/TypeSystem'
import { RsGeneric } from '@skmtc/lang-rust/RsGeneric'
import { RsSnippet } from '@skmtc/lang-rust/RsSnippet'
import { RsOption } from '@skmtc/lang-rust/RsType'
import { ObjectShape } from './ObjectShape.ts'
import { toRsSerdeElement } from './RsSerde.ts'
import { RsSerdeUnknown } from './RsSerdeScalars.ts'
import { RsSerdeStruct } from './RsSerdeStruct.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type RsSerdeObjectArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  objectSchema: OasObject
  modifiers: Modifiers
  generatorKey: GeneratorKey
}

/**
 * An object where a type is written: in a field, in a `Vec`, in a variant.
 *
 * It is a map of its `additionalProperties`: `HashMap<String, T>`. An
 * object with properties is a struct, which Rust can only name, so it
 * has no form here. The parser makes each object of the document a
 * component, and such a position has a `$ref`.
 */
export class RsSerdeObject extends RsSnippet {
  type = 'object' as const
  // The two fields of the TypeSystemObject contract that peers read. A
  // struct has no form here, so there are no properties.
  objectProperties: Nothing = nothing
  recordProperties: Present<RsSerdeMap>
  modifiers: Modifiers

  constructor(
    { context, generatorKey, destinationPath, objectSchema, modifiers }: RsSerdeObjectArgs,
  ) {
    super({
      context,
      generatorKey,
      stackTrail: objectSchema.stackTrail.clone(),
    })

    if (new ObjectShape(objectSchema).isStruct) {
      throw new Error(
        `${objectSchema.stackTrail.toSchemaPointer()} is an object with properties where a type is written, which gen-rust-serde cannot render: Rust can only name a struct there. The parser makes each object of the document a component, so such a position has a $ref.`,
      )
    }

    this.modifiers = modifiers

    this.recordProperties = new Present(
      new RsSerdeMap({
        context,
        generatorKey,
        destinationPath,
        schema: objectSchema.additionalProperties,
        modifiers,
      }),
    )
  }

  override toString(): string {
    return `${this.recordProperties}`
  }
}

/**
 * An object where it is declared: the value of a model's own definition.
 *
 * With properties it is the body of a struct. With none it is a map of
 * its `additionalProperties`, as `RsSerdeObject` writes it.
 * `toIdentifierType` in `base.ts` gives the definition its kind by the
 * same rule: a struct, or an alias.
 */
export class RsSerdeDeclaredObject extends RsSnippet {
  type = 'object' as const
  // The two fields of the TypeSystemObject contract that peers read.
  objectProperties: Maybe<RsSerdeStruct>
  recordProperties: Maybe<RsSerdeMap>
  modifiers: Modifiers
  // The attributes above the declaration: the projection reads them here.
  attributes: RsSerdeStruct['attributes']
  value: Maybe<RsSerdeStruct | RsSerdeMap>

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

    const struct: Maybe<RsSerdeStruct> = isStruct
      ? new Present(new RsSerdeStruct({ context, generatorKey, destinationPath, objectSchema }))
      : nothing

    const map: Maybe<RsSerdeMap> = isStruct ? nothing : new Present(
      new RsSerdeMap({
        context,
        generatorKey,
        destinationPath,
        schema: objectSchema.additionalProperties,
        modifiers,
      }),
    )

    this.objectProperties = struct
    this.recordProperties = map
    this.attributes = struct.map(({ attributes }) => attributes).valueOr([])
    this.value = struct.or(map)
  }

  override toString(): string {
    return `${this.value}`
  }
}

type RsSerdeMapArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  /** The schema of each value, when the document gives one. */
  schema: Maybe<OasSchema | OasRef<'schema'>>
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

    const value: Maybe<TypeSystemValue> = schema.map((schema) =>
      toRsSerdeElement({ destinationPath, schema, required: true, context })
    )

    this.value = value.valueOrElse(() =>
      new RsSerdeUnknown({ context, generatorKey, modifiers: { required: true, nullable: false } })
    )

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
