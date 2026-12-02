import { applyGeneratedSuffix } from '@skmtc/core/applyGeneratedSuffix'
import type { GenerateContextType } from '@skmtc/core/generate'
import { isEmpty } from '@skmtc/core/isEmpty'
import { type RefParts, toModelName, toRefPointer } from '@skmtc/core/refFns'
import type { StackTrail } from '@skmtc/core/StackTrail'
import type { PhpIdentifierType } from '@skmtc/lang-php/PhpIdentifier'
import { PhpName } from '@skmtc/lang-php/PhpName'
import { toInlineTypeName } from '@skmtc/lang-php/toInlineTypeName'
import { toPhpModelProjectionBase } from '@skmtc/lang-php/toPhpModelProjectionBase'
import denoJson from '../deno.json' with { type: 'json' }
import type { EnrichmentSchema } from './enrichments.ts'

/** The id of this generator: the `name` in its `deno.json`. */
export const GENERATOR_ID = denoJson.name

// '@/' is the project's basePath. Every generated file is in one folder
// below it, and PSR-4 makes one folder one namespace, so a model refers to
// another one with no `use` line.
const MODEL_FOLDER = 'Model'

/** The modifiers of each generated class, as its head writes them. */
export const CLASS_MODIFIERS = 'final readonly'

/** The declaration of an object with properties. */
const CLASS: PhpIdentifierType = { type: 'class', typeName: CLASS_MODIFIERS }

/** The declaration of a string with an enum. */
const ENUM: PhpIdentifierType = { type: 'enum' }

/**
 * The classes of PHP that a generated file names with a `use` line, in
 * lower case: PHP reads the name of a class in any case. A model of one
 * of these names would be declared twice in its file.
 */
const reservedNames: ReadonlySet<string> = new Set(['jsonserializable'])

/** A class named as a class of PHP that the files use gets the suffix `Model`. */
const toTypeName = (name: string): string =>
  reservedNames.has(name.toLowerCase()) ? `${name}Model` : name

/**
 * The class name of an inline object, from where it is in the document:
 * `OrderShipTo`.
 */
export const toInlineClassName = (stackTrail: StackTrail): string =>
  toTypeName(toInlineTypeName(stackTrail))

/**
 * The file of an inline class: one file for each, named after the class,
 * as a model has. A component of the same name has the same file, and the
 * run then fails with a message that names both schemas.
 *
 * The engine adds the suffix of generated files to the path of a model.
 * This path gets the same one.
 */
export const toInlineClassPath = (
  name: string,
  context: GenerateContextType,
): string =>
  applyGeneratedSuffix(
    `@/${MODEL_FOLDER}/${name}.php`,
    context.settings?.generatedSuffix ?? '.generated',
  )

/** The name of the case of an enum value: `in_transit` is `InTransit`. */
export const toCaseName = (value: string): string =>
  new PhpName(value).toCaseName()

/** The name of the property of a key, with no `$`: `ship_to` is `shipTo`. */
export const toPropertyName = (key: string): string =>
  new PhpName(key).toVariableName()

/**
 * The kind of a model's declaration, or `undefined` for a schema that PHP
 * has no declaration for. `toPhpDtoDeclarationValue` in `PhpDto.ts`
 * renders the value by the same rule.
 *
 * - An object with properties is a class.
 * - A string with an enum is a backed enum.
 * - PHP has no second name for a type, so every other schema (a scalar,
 *   an array, a map, a union) has no declaration. Its type is written at
 *   each place that refers to it.
 */
const toIdentifierType = (
  ref: RefParts,
  context: GenerateContextType,
): PhpIdentifierType | undefined => {
  const schema = context.resolveSchemaRefOnce(ref)

  switch (schema.type) {
    case 'object':
      return isEmpty(schema.properties ?? {}) ? undefined : CLASS
    case 'string':
      return (schema.enums ?? []).some((value) => value !== null)
        ? ENUM
        : undefined
    default:
      return undefined
  }
}

type IsSupportedArgs = {
  ref: RefParts
  context: GenerateContextType
}

/**
 * Whether a model has a declaration: a file of its own, and a name that a
 * reference to it writes. The entry and each `$ref` ask here.
 */
export const isSupported = ({ ref, context }: IsSupportedArgs): boolean =>
  toIdentifierType(ref, context) !== undefined

export const PhpDtoBase = toPhpModelProjectionBase<EnrichmentSchema>({
  id: GENERATOR_ID,

  // The class name, from the ref only. `toModelName` names a component by
  // its `refName`, and any other target by its whole pointer.
  toIdentifierName({ ref }): string {
    return toTypeName(new PhpName(toModelName(ref)).toClassName())
  },

  toIdentifierType(ref, context): PhpIdentifierType {
    const identifierType = toIdentifierType(ref, context)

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
