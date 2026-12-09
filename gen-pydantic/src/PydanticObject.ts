import { isEmpty } from '@skmtc/core/isEmpty'
import { PySnippet, PySubscript } from '@skmtc/lang-python'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { OasObject } from '@skmtc/core/OasObject'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import type { TypeSystemValue } from '@skmtc/core/TypeSystem'
import { toPydanticType } from './Pydantic.ts'
import { applyModifiers } from './modifiers.ts'
import { PydanticModel } from './PydanticModel.ts'
import { PydanticUnknown } from './PydanticScalars.ts'

/** An object that names no property and no record. */
const EMPTY_OBJECT = 'dict[str, object]'

type PydanticObjectArgs = {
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
 * is `dict[str, object]`. An object with properties is a class, which
 * Python cannot write in a type position. The parser makes each object of
 * the document a component, so such a position has a `$ref`.
 */
export class PydanticObject extends PySnippet {
  type = 'object' as const
  // Part of the TypeSystemObject contract: a type position has no properties.
  objectProperties = null
  recordProperties: PydanticDict | null
  modifiers: Modifiers

  constructor(
    { context, generatorKey, destinationPath, objectSchema, modifiers }:
      PydanticObjectArgs,
  ) {
    super({
      context,
      generatorKey,
      stackTrail: objectSchema.stackTrail.clone(),
    })

    if (!isEmpty(objectSchema.properties)) {
      throw new Error(
        `${objectSchema.stackTrail.toSchemaPointer()} is an object with properties where a type is written, which gen-pydantic cannot render: Python can only name a class there. The parser makes each object of the document a component, so such a position has a $ref.`,
      )
    }

    this.modifiers = modifiers

    const { additionalProperties } = objectSchema

    this.recordProperties = additionalProperties
      ? new PydanticDict({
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

/**
 * An object where it is declared: the value of a model's own definition.
 *
 * An object schema has three forms. With properties it is a class. With
 * `additionalProperties` only it is `dict[str, T]`. With neither it is
 * `dict[str, object]`. `toIdentifierType` in `base.ts` gives the
 * definition its kind by the same rule: `class`, or a type alias.
 */
export class PydanticDeclaredObject extends PySnippet {
  type = 'object' as const
  objectProperties: PydanticModel | null
  recordProperties: PydanticDict | null
  modifiers: Modifiers

  constructor(
    { context, generatorKey, destinationPath, objectSchema, modifiers }:
      PydanticObjectArgs,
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
      ? new PydanticModel({ context, generatorKey, destinationPath, objectSchema })
      : null

    // With properties, the class holds the additional properties too.
    this.recordProperties = !hasProperties && additionalProperties
      ? new PydanticDict({
        context,
        generatorKey,
        destinationPath,
        schema: additionalProperties,
      })
      : null
  }

  override toString(): string {
    // A class has no modifiers: `null` is a fact of where it is used.
    return `${
      this.objectProperties ??
        applyModifiers(this.recordProperties ?? EMPTY_OBJECT, this.modifiers)
    }`
  }
}

type PydanticDictArgs = {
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
export class PydanticDict extends PySnippet {
  value: TypeSystemValue
  annotation: PySubscript

  constructor(
    { context, generatorKey, destinationPath, schema }: PydanticDictArgs,
  ) {
    super({ context, generatorKey })

    this.value = schema === true || isEmpty(schema)
      ? new PydanticUnknown({ context, generatorKey })
      : toPydanticType({ destinationPath, schema, required: true, context })

    this.annotation = new PySubscript({
      value: 'dict',
      items: ['str', this.value],
    })
  }

  override toString(): string {
    return `${this.annotation}`
  }
}
