import type { GenerateContextType } from '@skmtc/core/generate'
import { isEmpty } from '@skmtc/core/isEmpty'
import type { SchemaType } from '@skmtc/core/TypeSystem'
import { toModelName, toRefPointer } from '@skmtc/core/refFns'
import { finalReadonlyClass } from '@skmtc/lang-php/createIdentifier'
import type { PhpIdentifierType } from '@skmtc/lang-php/PhpIdentifier'
import { PhpName } from '@skmtc/lang-php/PhpName'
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

/** The declaration of a string with an enum. */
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

/** What an inline object in an array adds to the name of its class: `OrderLinesItem`. */
export const ITEM_WORD = 'item'

/** What an inline object in a map adds to the name of its class: `OrderLabelsValue`. */
export const VALUE_WORD = 'value'

/**
 * What the document says about the declaration of a schema: its kind, or
 * `undefined` for a schema that PHP has no declaration for.
 *
 * - An object with properties is a class.
 * - A string with an enum is a backed enum.
 * - PHP has no second name for a type, so every other schema (a scalar,
 *   an array, a map, a union, a `$ref`) has no declaration. Its type is
 *   written at each place that refers to it.
 *
 * The entry, the base and the router of values all read the rule from
 * {@link toPhpDtoDeclarationValue}.
 */
export class PhpDtoDeclaration {
  identifierType: PhpIdentifierType | undefined
  /** Whether the schema says `nullable` itself. A declaration has no place for that. */
  isNullable: boolean

  constructor(schema: SchemaType, identifierType?: PhpIdentifierType) {
    this.identifierType = identifierType
    this.isNullable = 'nullable' in schema && schema.nullable === true
  }
}

/**
 * The router for the declaration of a schema: one switch on the type of
 * the schema, as each router is.
 */
export const toPhpDtoDeclarationValue = (
  schema: SchemaType,
): PhpDtoDeclaration => {
  switch (schema.type) {
    case 'object':
      return new PhpDtoDeclaration(
        schema,
        isEmpty(schema.properties ?? {}) ? undefined : finalReadonlyClass,
      )
    case 'string':
      return new PhpDtoDeclaration(
        schema,
        // `null` is a member of an OpenAPI 3.1 enum. It is not a case.
        (schema.enums ?? []).some((value) => value !== null) ? ENUM : undefined,
      )
    case 'custom':
    case 'ref':
    case 'array':
    case 'union':
    case 'intersection':
    case 'number':
    case 'integer':
    case 'boolean':
    case 'void':
    case 'unknown':
      return new PhpDtoDeclaration(schema)
    // A variant that core adds fails to compile here until it has a case.
    default: {
      const _exhaustive: never = schema
      throw new Error(
        `Unhandled schema type: ${Reflect.get(_exhaustive, 'type')}`,
      )
    }
  }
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
 */
export class PhpDtoInlineIdentity {
  name: string
  path: string

  constructor({ context, inlineName }: PhpDtoInlineIdentityArgs) {
    this.name = inlineName.toClassName()
    this.path = toGeneratedPath(context, `@/${MODEL_FOLDER}/${this.name}.php`)
  }
}

export const PhpDtoBase = toPhpModelProjectionBase<EnrichmentSchema>({
  id: GENERATOR_ID,

  // The class name, from the ref only. `toModelName` names a component by
  // its `refName`, and any other target by its whole pointer.
  toIdentifierName({ ref }): string {
    return new PhpName(toModelName(ref)).toClassName()
  },

  toIdentifierType(ref, context): PhpIdentifierType {
    const { identifierType } = toPhpDtoDeclarationValue(
      context.resolveSchemaRefOnce(ref),
    )

    if (identifierType === undefined) {
      throw new Error(
        `${
          toRefPointer(ref)
        } has no PHP declaration: it is not an object with properties and not a string with an enum.`,
      )
    }

    return identifierType
  },

  // One file for each model, named after its class, as PSR-4 wants.
  toExportPath({ ref, enrichments, variant }): string {
    const name = this.toIdentifierName({ ref, enrichments, variant })

    return `@/${MODEL_FOLDER}/${name}.php`
  },
})
