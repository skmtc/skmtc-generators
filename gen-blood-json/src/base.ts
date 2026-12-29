import { toModelName, toRefParts } from '@skmtc/core/refFns'
import { BloodName } from '@skmtc/lang-blood/BloodName'
import { toBloodModelProjectionBase } from '@skmtc/lang-blood/toBloodModelProjectionBase'
import denoJson from '../deno.json' with { type: 'json' }
import type { EnrichmentSchema } from './enrichments.ts'
import { StringEnum } from './StringEnum.ts'

// '@/' is the project's basePath: the folder of the Blood namespace that
// holds the generated files. Each model is in a file of its own there.

/** The Blood name of a property of the document: `recipeNotes` is `recipe_notes`. */
export const toFieldName = (key: string): string => new BloodName(key).toField()

/**
 * The Blood name of a variant of an enum, from a value of a string `enum`
 * (`red-velvet` is `RedVelvet`) or from the name of a member of a union.
 */
export const toVariantName = (value: string): string => new BloodName(value).toVariant()

/**
 * The name of the enum of an inline string with one value, from the pointer
 * of its place in the document. It is the name that a model at that place
 * has: `#/components/schemas/Topper/properties/kind` is
 * `TopperPropertiesKind`.
 */
export const toInlineEnumName = (pointer: string): string =>
  new BloodName(toModelName(toRefParts({ $ref: pointer }))).toType()

export const BloodJsonBase = toBloodModelProjectionBase<EnrichmentSchema>({
  id: denoJson.name,

  // The type name, from the ref only. `toModelName` names a component by its
  // `refName`, and any other target by its whole pointer.
  toIdentifierName({ ref }): string {
    return new BloodName(toModelName(ref)).toType()
  },

  // The kind of the declaration. A string with an `enum`, a `oneOf` and an
  // `anyOf` are an enum. Every other schema is a struct.
  toIdentifierType(ref, context) {
    const schema = context.resolveSchemaRefOnce(ref)

    switch (schema.type) {
      case 'string':
        return { type: new StringEnum(schema).isDeclared ? 'enum' : 'struct' }
      case 'union':
        return { type: 'enum' }
      default:
        return { type: 'struct' }
    }
  },

  toExportPath({ ref }): string {
    return `@/${new BloodName(toModelName(ref)).toFileName()}.blood`
  },
})
