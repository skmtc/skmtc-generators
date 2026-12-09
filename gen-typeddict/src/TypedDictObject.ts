import { isEmpty } from '@skmtc/core/isEmpty'
import { PySnippet, PySubscript } from '@skmtc/lang-python'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { OasObject } from '@skmtc/core/OasObject'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import type { TypeSystemValue } from '@skmtc/core/TypeSystem'
import { toTypedDictType } from './TypedDict.ts'
import { applyModifiers } from './modifiers.ts'
import { TypedDictModel } from './TypedDictModel.ts'
import { TypedDictUnknown } from './TypedDictScalars.ts'

/** An object that names no property and no record. */
const EMPTY_OBJECT = 'dict[str, object]'

type TypedDictObjectArgs = {
  context: GenerateContextType
  destinationPath: string
  objectSchema: OasObject
  modifiers: Modifiers
  generatorKey: GeneratorKey
}

/**
 * An object where a type is written: in a field, in a list, in a union.
 *
 * With `additionalProperties` only it is `dict[str, T]`. With neither it
 * is `dict[str, object]`. An object with properties is a `TypedDict`,
 * which Python cannot write in a type position. The parser makes each
 * object of the document a component, so such a position has a `$ref`.
 */
export class TypedDictObject extends PySnippet {
  type = 'object' as const
  // Part of the TypeSystemObject contract: a type position has no properties.
  objectProperties = null
  recordProperties: TypedDictRecord | null
  modifiers: Modifiers

  constructor(
    { context, generatorKey, destinationPath, objectSchema, modifiers }:
      TypedDictObjectArgs,
  ) {
    super({
      context,
      generatorKey,
      stackTrail: objectSchema.stackTrail.clone(),
    })

    if (!isEmpty(objectSchema.properties)) {
      throw new Error(
        `${objectSchema.stackTrail.toSchemaPointer()} is an object with properties where a type is written, which gen-typeddict cannot render: Python can only name a TypedDict there. The parser makes each object of the document a component, so such a position has a $ref.`,
      )
    }

    this.modifiers = modifiers

    const { additionalProperties } = objectSchema

    this.recordProperties = additionalProperties
      ? new TypedDictRecord({
        context,
        generatorKey,
        destinationPath,
        schema: additionalProperties,
      })
      : null
  }

  override toString(): string {
    return applyModifiers(this.recordProperties ?? EMPTY_OBJECT, this.modifiers)
  }
}

type TypedDictDeclaredObjectArgs = TypedDictObjectArgs & {
  /** The name of the definition that this object is the value of. */
  name: string
}

/**
 * An object where it is declared: the value of a model's own definition.
 *
 * With properties it is a `TypedDict`. With none it is the `dict` that
 * the type position writes. `toIdentifierType` in `base.ts` gives the
 * definition its kind by the same rule.
 *
 * A `TypedDict` of Python 3.12 has no form for typed extra keys, so an
 * object with properties and `additionalProperties` is its properties.
 */
export class TypedDictDeclaredObject extends PySnippet {
  type = 'object' as const
  objectProperties: TypedDictModel | null
  recordProperties: TypedDictRecord | null
  modifiers: Modifiers

  constructor(
    { context, generatorKey, destinationPath, objectSchema, modifiers, name }:
      TypedDictDeclaredObjectArgs,
  ) {
    super({
      context,
      generatorKey,
      stackTrail: objectSchema.stackTrail.clone(),
    })

    this.modifiers = modifiers

    const { additionalProperties } = objectSchema
    const hasProperties = !isEmpty(objectSchema.properties)

    this.objectProperties = hasProperties
      ? new TypedDictModel({
        context,
        generatorKey,
        destinationPath,
        name,
        objectSchema,
      })
      : null

    this.recordProperties = !hasProperties && additionalProperties
      ? new TypedDictRecord({
        context,
        generatorKey,
        destinationPath,
        schema: additionalProperties,
      })
      : null
  }

  override toString(): string {
    // A `TypedDict` has no modifiers: `null` is a fact of where it is used.
    return `${
      this.objectProperties ??
        applyModifiers(this.recordProperties ?? EMPTY_OBJECT, this.modifiers)
    }`
  }
}

type TypedDictRecordArgs = {
  context: GenerateContextType
  destinationPath: string
  schema: true | OasSchema | OasRef<'schema'>
  generatorKey: GeneratorKey
}

/**
 * A map with string keys: `dict[str, T]`. `additionalProperties: true`
 * and an empty schema say nothing about the values, and give
 * `dict[str, object]`.
 */
class TypedDictRecord extends PySnippet {
  value: TypeSystemValue
  annotation: PySubscript

  constructor(
    { context, generatorKey, destinationPath, schema }: TypedDictRecordArgs,
  ) {
    super({ context, generatorKey })

    this.value = schema === true || isEmpty(schema)
      ? new TypedDictUnknown({ context, generatorKey })
      : toTypedDictType({ destinationPath, schema, required: true, context })

    this.annotation = new PySubscript({
      value: 'dict',
      items: ['str', this.value],
    })
  }

  override toString(): string {
    return `${this.annotation}`
  }
}
