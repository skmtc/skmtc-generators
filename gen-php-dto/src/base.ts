import type { GenerateContextType } from '@skmtc/core/generate'
import { isEmpty } from '@skmtc/core/isEmpty'
import { Maybe, nothing } from '@skmtc/core/Nothing'
import type { OasInteger } from '@skmtc/core/OasInteger'
import type { OasObject } from '@skmtc/core/OasObject'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import type { OasString } from '@skmtc/core/OasString'
import {
  isDefaultRefPath,
  type RefParts,
  toModelName,
  toRefPointer,
} from '@skmtc/core/refFns'
import type { Stringable } from '@skmtc/core/Stringable'
import type { SchemaType } from '@skmtc/core/TypeSystem'
import { finalReadonlyClass } from '@skmtc/lang-php/createIdentifier'
import type { PhpIdentifierType } from '@skmtc/lang-php/PhpIdentifier'
import { PhpName } from '@skmtc/lang-php/PhpName'
import { PhpString } from '@skmtc/lang-php/PhpString'
import { toPhpModelProjectionBase } from '@skmtc/lang-php/toPhpModelProjectionBase'
import denoJson from '../deno.json' with { type: 'json' }
import type { EnrichmentSchema } from './enrichments.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

/** The id of this generator: the `name` in its `deno.json`. */
export const GENERATOR_ID = denoJson.name

// '@/' is the project's basePath. Every generated file is in one folder
// below it, and PSR-4 makes one folder one namespace, so a model refers to
// another one with no `use` line.
const MODEL_FOLDER = 'Model'

/** The declaration of a string or an integer with an enum. */
const ENUM: PhpIdentifierType = { type: 'enum' }

/**
 * The static method that makes a value from what `json_decode` gave. A
 * generated class has it, and PHP gives it to each backed enum, so a class
 * and an enum are read in one form: `Pet::from(…)`, `PetStatus::from(…)`.
 */
export const FROM = 'from'

/** The parameter of `from`, with no `$`: the array of the JSON object. */
export const ATTRIBUTES = 'attributes'

/** The method that `json_encode` calls for an object. */
export const JSON_SERIALIZE = 'jsonSerialize'

/**
 * The interface of PHP that has {@link JSON_SERIALIZE}, by its full name.
 * A full name needs no `use` line, so no model can have its name.
 */
export const JSON_SERIALIZABLE = '\\JsonSerializable'

/** The parameter of the function that reads one item of an array, with no `$`. */
export const ITEM = 'item'

/** The parameter of the function that tests one value of an array, with no `$`. */
export const VALUE = 'value'

/** The class of PHP for a JSON object, by its full name: `(object)` makes one. */
export const STD_CLASS = '\\stdClass'

/** The error of a value that no member of a union takes, by its full name. */
export const UNEXPECTED_VALUE = '\\UnexpectedValueException'

/**
 * The property of a class that holds the keys that `additionalProperties`
 * allows, with no `$`. A declared property of that name keeps it, and this
 * one gets a number.
 */
export const ADDITIONAL_PROPERTIES = 'additionalProperties'

/**
 * The name of a model, from its ref only. `toModelName` names a component
 * by its `refName`, and any other target by its whole pointer. The class or
 * the enum of a model has this name.
 */
export const toModelPhpName = (ref: RefParts): PhpName =>
  new PhpName(toModelName(ref))

/** The message of the error for a value of a discriminator that no member of the union has. */
export const toUnknownTagMessage = (propertyName: string): string =>
  `Unknown ${propertyName}`

/**
 * The text that names the case of a value of an integer enum: `1` is the
 * case `Value1`, and `-1` is `ValueMinus1`. A PHP name does not start with
 * a digit.
 */
export const toIntegerCaseText = (value: number): string =>
  value < 0 ? `value minus ${-value}` : `value ${value}`

type PhpDtoEnumMemberArgs = {
  /** The text that names the case. */
  text: string
  /** The value on the wire, as PHP code. */
  value: Stringable
}

/** One value of an enum: the text that names its case, and the value as PHP code. */
export class PhpDtoEnumMember {
  text: string
  value: Stringable

  constructor({ text, value }: PhpDtoEnumMemberArgs) {
    this.text = text
    this.value = value
  }
}

/** A schema that is a class: an object with properties. */
export class PhpDtoClassDeclaration {
  identifierType = finalReadonlyClass
  /** Whether the schema says `nullable` itself. A declaration has no place for that. */
  isNullable: boolean
  schema: OasObject

  constructor(schema: OasObject) {
    this.isNullable = schema.nullable
    this.schema = schema
  }
}

type PhpDtoEnumDeclarationArgs = {
  schema: OasString | OasInteger
  /** The type of the value of each case. */
  backing: 'string' | 'int'
  members: PhpDtoEnumMember[]
}

/** A schema that is a backed enum: a string or an integer with an `enum`. */
export class PhpDtoEnumDeclaration {
  identifierType = ENUM
  /** Whether the schema says `nullable` itself. A declaration has no place for that. */
  isNullable: boolean
  description: Maybe<string>
  backing: 'string' | 'int'
  members: PhpDtoEnumMember[]
  schema: OasString | OasInteger

  constructor({ schema, backing, members }: PhpDtoEnumDeclarationArgs) {
    this.isNullable = schema.nullable
    this.description = schema.description
    this.backing = backing
    this.members = members
    this.schema = schema
  }
}

/**
 * A schema that PHP has no declaration for. PHP has no second name for a
 * type, so a scalar, an array, a map, a union and a `$ref` are written at
 * each place that refers to them.
 */
export class PhpDtoNoDeclaration {
  identifierType = undefined
  /** Whether the schema says `nullable` itself. */
  isNullable: boolean

  constructor(schema: SchemaType) {
    this.isNullable = 'nullable' in schema && schema.nullable
  }
}

/** What the document says about the declaration of a schema. */
export type PhpDtoDeclaration =
  | PhpDtoClassDeclaration
  | PhpDtoEnumDeclaration
  | PhpDtoNoDeclaration

/** An enum with no value that is not `null` has no case, so it is no enum. */
const toEnumDeclaration = (
  args: PhpDtoEnumDeclarationArgs,
): PhpDtoEnumDeclaration | PhpDtoNoDeclaration =>
  args.members.length === 0
    ? new PhpDtoNoDeclaration(args.schema)
    : new PhpDtoEnumDeclaration(args)

/**
 * The declaration of a schema, and the one place that says which schemas
 * have one:
 *
 * - An object with properties is a class.
 * - A string or an integer with an `enum` is a backed enum. `null` is a
 *   member of an OpenAPI 3.1 enum, and it is not a case.
 * - Every other schema has no declaration.
 *
 * The entry, the base, the projection and the router of values all read
 * the rule here.
 */
export const toPhpDtoDeclarationValue = (
  schema: SchemaType,
): PhpDtoDeclaration => {
  switch (schema.type) {
    case 'object':
      return isEmpty(schema.properties)
        ? new PhpDtoNoDeclaration(schema)
        : new PhpDtoClassDeclaration(schema)
    case 'string':
      return toEnumDeclaration({
        schema,
        backing: 'string',
        members: schema.enums.map((enums: Array<string | null>) =>
          enums.filter((value) => value !== null).map((value) =>
            new PhpDtoEnumMember({ text: value, value: new PhpString(value) })
          )
        ).valueOr([]),
      })
    case 'integer':
      return toEnumDeclaration({
        schema,
        backing: 'int',
        members: schema.enums.map((enums: Array<number | null>) =>
          enums.filter((value) => value !== null).map((value) =>
            new PhpDtoEnumMember({ text: toIntegerCaseText(value), value })
          )
        ).valueOr([]),
      })
    default:
      return new PhpDtoNoDeclaration(schema)
  }
}

type PhpDtoModelArgs = {
  context: GenerateContextType
  ref: RefParts
}

/**
 * The component that `ref` names, as the document writes it: a component
 * that is a `$ref` stays a `$ref`. `context.resolveSchemaRefOnce` takes one
 * step through such a component, so it cannot say that the component is
 * one. A `ref` to a place that is not a component gives `nothing`.
 */
const toWrittenComponent = (
  { context, ref }: PhpDtoModelArgs,
): Maybe<OasSchema | OasRef<'schema'>> =>
  isDefaultRefPath({ refPath: ref.refPath, refType: 'schema' })
    ? Maybe.fromUndefined(context.document.value.components.schemas[ref.refName])
    : nothing

/**
 * The declaration of the schema that `ref` names, or none.
 *
 * A component that is only a `$ref` to another schema has no declaration:
 * it is the same schema, so each place that refers to it has the type of
 * its target. A `$ref` with keywords beside it is a schema of its own.
 */
export const toPhpDtoRefDeclaration = (
  { context, ref }: PhpDtoModelArgs,
): PhpDtoDeclaration =>
  toWrittenComponent({ context, ref })
    .map((written) =>
      written.isRef() && !written.hasSiblings()
        ? new PhpDtoNoDeclaration(written)
        : nothing
    )
    .valueOrElse(() => toPhpDtoDeclarationValue(context.resolveSchemaRefOnce(ref)))

/**
 * The declaration of the model that `ref` names: a class or an enum.
 *
 * @throws {Error} When the schema has no PHP declaration. The entry gives
 *   such a schema no model (`isSupported`).
 */
export const toPhpDtoModelDeclaration = (
  { context, ref }: PhpDtoModelArgs,
): PhpDtoClassDeclaration | PhpDtoEnumDeclaration => {
  const declaration = toPhpDtoRefDeclaration({ context, ref })

  if (declaration instanceof PhpDtoNoDeclaration) {
    throw new Error(
      `${
        toRefPointer(ref)
      } has no PHP declaration: it is not an object with properties and not a string or an integer with an enum.`,
    )
  }

  return declaration
}

export const PhpDtoBase = toPhpModelProjectionBase<EnrichmentSchema>({
  id: GENERATOR_ID,

  // The class name, from the ref only.
  toIdentifierName({ ref }): string {
    return toModelPhpName(ref).toClassName()
  },

  toIdentifierType(ref, context): PhpIdentifierType {
    return toPhpDtoModelDeclaration({ context, ref }).identifierType
  },

  // One file for each model, named after its class, as PSR-4 wants. `name`
  // is the name that the run gave the model, with its counter when two
  // schemas ask for one class (`CakeBox2`).
  toExportPath({ name, toWorkspacePath }): WorkspacePath {
    return toWorkspacePath(`@/${MODEL_FOLDER}/${name}.php`)
  },
})
