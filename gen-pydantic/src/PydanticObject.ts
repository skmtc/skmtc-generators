import { isEmpty } from '@skmtc/core/isEmpty'
import {
  createClass,
  findInlineClass,
  PySnippet,
  PySubscript,
} from '@skmtc/lang-python'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { OasObject } from '@skmtc/core/OasObject'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import type { TypeSystemValue } from '@skmtc/core/TypeSystem'
import { toInlineModelName } from './base.ts'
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
 * An object schema has four forms. With properties it is a class, which a
 * type position can only name: `InlineModel` declares the class beside
 * the definition that uses it. With `additionalProperties` only it is
 * `dict[str, T]`. With neither it is `dict[str, object]`.
 */
export class PydanticObject extends PySnippet {
  type = 'object' as const
  objectProperties: InlineModel | null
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
    const hasProperties = !isEmpty(objectSchema.properties ?? {})

    this.objectProperties = hasProperties
      ? new InlineModel({ context, generatorKey, destinationPath, objectSchema })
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
    return applyModifiers(
      this.objectProperties ?? this.recordProperties ?? EMPTY_OBJECT,
      this.modifiers,
    )
  }
}

/**
 * An object where it is declared: the value of a model's own definition.
 *
 * With properties it is a class. With none it is the `dict` that the
 * type position writes. `toIdentifierType` in `base.ts` gives the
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
    const hasProperties = !isEmpty(objectSchema.properties ?? {})

    this.objectProperties = hasProperties
      ? new PydanticModel({ context, generatorKey, destinationPath, objectSchema })
      : null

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

type InlineModelArgs = {
  context: GenerateContextType
  destinationPath: string
  objectSchema: OasObject
  generatorKey: GeneratorKey
}

/**
 * An inline object with properties: a class declared in the file that
 * uses it, and its name. The name comes from where the schema is in the
 * document, so each walk of one schema gives one class. A second schema
 * with the same name in the file stops the run (`findInlineClass`).
 */
class InlineModel extends PySnippet {
  name: string
  properties: Record<string, TypeSystemValue>

  constructor(
    { context, generatorKey, destinationPath, objectSchema }: InlineModelArgs,
  ) {
    super({ context, generatorKey })

    this.name = toInlineModelName(objectSchema.stackTrail)

    const model = new PydanticModel({
      context,
      generatorKey,
      destinationPath,
      objectSchema,
    })

    this.properties = model.properties

    findInlineClass(context, {
      name: this.name,
      stackTrail: objectSchema.stackTrail,
      destinationPath,
    }) ??
      this.defineAndRegister({
        identifier: createClass(this.name),
        value: model,
        destinationPath,
      })
  }

  override toString(): string {
    return this.name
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
