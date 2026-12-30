import { toModelName, toRefParts } from '@skmtc/core/refFns'
import { RsName } from '@skmtc/lang-rust/RsName'
import { toRsModelProjectionBase } from '@skmtc/lang-rust/toRsModelProjectionBase'
import { toRsParamsProjectionBase } from '@skmtc/lang-rust/toRsParamsProjectionBase'
import denoJson from '../deno.json' with { type: 'json' }
import type { EnrichmentSchema } from './enrichments.ts'
import { ObjectShape } from './ObjectShape.ts'
import { StringEnum } from './StringEnum.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

// '@/' is the project's basePath: the folder of the Rust module that holds
// the generated files. The models are in its `types` folder, one file for
// each, and the `mod.rs` of `types` makes each model public: a project
// reads `types::Order`.

/** The name of the field that holds the properties that the schema does not name. */
export const ADDITIONAL_PROPERTIES_FIELD = 'additional_properties'

/** The Rust name of a property of the document, as a field of a struct: `shipTo` is `ship_to`. */
export const toFieldName = (key: string): string => new RsName(key).toSnake()

/**
 * The Rust name of a variant of an enum, from a value of a string `enum`
 * (`in-transit` is `InTransit`) or from the name of a member of a union.
 */
export const toVariantName = (value: string): string => new RsName(value).toVariant()

/**
 * The name of the enum of an inline string with one value, from the
 * pointer of its place in the document. It is the name that a model at
 * that place has: `#/components/schemas/Cat/properties/kind` is
 * `CatPropertiesKind`.
 */
export const toInlineEnumName = (pointer: string): string =>
  new RsName(toModelName(toRefParts({ $ref: pointer }))).toPascal()

export const RsSerdeBase = toRsModelProjectionBase<EnrichmentSchema>({
  id: denoJson.name,

  // The type name, from the ref only, in upper camel case (`api_key` is
  // `ApiKey`). `toModelName` names a component by its `refName`, and any
  // other target by its whole pointer.
  toIdentifierName({ ref }): string {
    return new RsName(toModelName(ref)).toPascal()
  },

  // The kind of the declaration. An object with properties is a struct. A
  // string with an `enum`, a `oneOf` and an `anyOf` are an enum. Every
  // other schema is an alias, a second name of the Rust type:
  // `pub type Tags = Vec<String>;`. `ObjectShape` and `StringEnum` say
  // which form a schema has, to this function and to the class that
  // renders the declaration.
  toIdentifierType(ref, context) {
    const schema = context.resolveSchemaRefOnce(ref)

    switch (schema.type) {
      case 'object':
        return { type: new ObjectShape(schema).isStruct ? 'struct' : 'type' }
      case 'string':
        return { type: new StringEnum(schema).isEmpty ? 'type' : 'enum' }
      case 'union':
        return { type: 'enum' }
      default:
        return { type: 'type' }
    }
  },

  // One file for each model, which is one module: `types/order.rs`.
  toExportPath({ ref, enrichments, variant, toWorkspacePath }): WorkspacePath {
    const name = this.toIdentifierName({ ref, enrichments, variant })

    return toWorkspacePath(`@/types/${new RsName(name).toModuleName()}.rs`)
  },
})

/**
 * The base of the `mod.rs` of the `types` folder. It is never inserted: a
 * model reads its path. It has no subject, so the run knows it by one name,
 * `mod`. No model has that name: the name of a model is in upper camel case.
 */
export const RsSerdeModBase = toRsParamsProjectionBase({
  id: denoJson.name,
  toIdentifierName: () => 'mod',
  toIdentifierType: () => ({ type: 'type' }),
  toExportPath: ({ toWorkspacePath }) => toWorkspacePath('@/types/mod.rs', { suffix: false }),
})

/** The base of the `mod.rs` at the root of the generated files. A model reads its path too. */
export const RsSerdeRootModBase = toRsParamsProjectionBase({
  id: denoJson.name,
  toIdentifierName: () => 'mod',
  toIdentifierType: () => ({ type: 'type' }),
  toExportPath: ({ toWorkspacePath }) => toWorkspacePath('@/mod.rs', { suffix: false }),
})
