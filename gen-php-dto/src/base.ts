import type { GenerateContextType } from '@skmtc/core/generate'
import { isEmpty } from '@skmtc/core/isEmpty'
import type { OasInteger } from '@skmtc/core/OasInteger'
import type { OasObject } from '@skmtc/core/OasObject'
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
import { php } from '@skmtc/lang-php/PhpLang'
import { PhpName } from '@skmtc/lang-php/PhpName'
import { PhpString } from '@skmtc/lang-php/PhpString'
import { toGeneratedPath } from '@skmtc/lang-php/toGeneratedPath'
import { toPhpModelProjectionBase } from '@skmtc/lang-php/toPhpModelProjectionBase'
import denoJson from '../deno.json' with { type: 'json' }
import type { EnrichmentSchema } from './enrichments.ts'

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
 * by its `refName`, and any other target by its whole pointer. The class of
 * a model has this name, and an inline object below a component with no
 * declaration takes it first.
 */
export const toModelPhpName = (ref: RefParts): PhpName =>
  new PhpName(toModelName(ref))

/** The name of the class of an inline object of a property: `OrderShipTo`. */
export const toPropertyClassName = (parent: PhpName, key: string): PhpName =>
  parent.with(key)

/** The name of the class of an inline object in an array: `OrderLinesItem`. */
export const toItemClassName = (parent: PhpName): PhpName => parent.with('item')

/** The name of the class of an inline object in a map: `OrderLabelsValue`. */
export const toValueClassName = (parent: PhpName): PhpName =>
  parent.with('value')

/** The name of the class of an inline object that is a member of a union, by its number from 1: `PetOwnerOption1`. */
export const toMemberClassName = (parent: PhpName, index: number): PhpName =>
  parent.with(`option ${index + 1}`)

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
    this.isNullable = schema.nullable === true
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
  description: string | undefined
  backing: 'string' | 'int'
  members: PhpDtoEnumMember[]
  schema: OasString | OasInteger

  constructor({ schema, backing, members }: PhpDtoEnumDeclarationArgs) {
    this.isNullable = schema.nullable === true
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
    this.isNullable = 'nullable' in schema && schema.nullable === true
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
      return isEmpty(schema.properties ?? {})
        ? new PhpDtoNoDeclaration(schema)
        : new PhpDtoClassDeclaration(schema)
    case 'string':
      return toEnumDeclaration({
        schema,
        backing: 'string',
        members: (schema.enums ?? []).filter((value) => value !== null).map((
          value,
        ) =>
          new PhpDtoEnumMember({ text: value, value: new PhpString(value) })
        ),
      })
    case 'integer':
      return toEnumDeclaration({
        schema,
        backing: 'int',
        members: (schema.enums ?? []).filter((value) => value !== null).map((
          value,
        ) => new PhpDtoEnumMember({ text: toIntegerCaseText(value), value })),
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
 * one. A `ref` to a place that is not a component gives `undefined`.
 */
const toWrittenComponent = ({ context, ref }: PhpDtoModelArgs) =>
  isDefaultRefPath({ refPath: ref.refPath, refType: 'schema' })
    ? context.document.value.components?.schemas?.[ref.refName]
    : undefined

/**
 * The declaration of the schema that `ref` names, or none.
 *
 * A component that is only a `$ref` to another schema has no declaration:
 * it is the same schema, so each place that refers to it has the type of
 * its target. A `$ref` with keywords beside it is a schema of its own.
 */
export const toPhpDtoRefDeclaration = (
  { context, ref }: PhpDtoModelArgs,
): PhpDtoDeclaration => {
  const written = toWrittenComponent({ context, ref })

  return written?.isRef() === true && !written.hasSiblings()
    ? new PhpDtoNoDeclaration(written)
    : toPhpDtoDeclarationValue(context.resolveSchemaRefOnce(ref))
}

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

type PhpDtoInlineIdentityArgs = {
  context: GenerateContextType
  /** The name of the parent declaration, with the words of the place of the object in it. */
  inlineName: PhpName
}

/**
 * The name and the file of the class of an inline object.
 *
 * The class takes the name of its parent first, as a hand-written SDK
 * names a nested type: the property `ship_to` of `Order` is `OrderShipTo`.
 * It has a file of its own, named after the class, as a model has. The
 * engine adds the suffix of generated files to the path of a model, and
 * this path gets the same one.
 *
 * The run gives the name: when a component has it, the class gets a
 * counter (`OrderShipTo2`) and the run adds a `DUPLICATE_NAME` warning.
 */
export class PhpDtoInlineIdentity {
  name: string
  path: string

  constructor({ context, inlineName }: PhpDtoInlineIdentityArgs) {
    const asked = inlineName.toClassName()

    this.name = context.claimInlineName({
      name: asked,
      destinationPath: toGeneratedPath(
        context,
        `@/${MODEL_FOLDER}/${asked}.php`,
      ),
      lang: php,
    })
    this.path = toGeneratedPath(context, `@/${MODEL_FOLDER}/${this.name}.php`)
  }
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

  // One file for each model, named after its class, as PSR-4 wants.
  toExportPath({ ref, enrichments, variant }): string {
    const name = this.toIdentifierName({ ref, enrichments, variant })

    return `@/${MODEL_FOLDER}/${name}.php`
  },
})
