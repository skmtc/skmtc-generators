import type { GenerateContextType } from '@skmtc/core/generate'
import { isEmpty } from '@skmtc/core/isEmpty'
import { type RefParts, toModelName } from '@skmtc/core/refFns'
import type { StackTrail } from '@skmtc/core/StackTrail'
import type { RsIdentifierType } from '@skmtc/lang-rust/RsIdentifier'
import { RsName } from '@skmtc/lang-rust/RsName'
import { toInlineTypeName } from '@skmtc/lang-rust/toInlineTypeName'
import { toRsModelProjectionBase } from '@skmtc/lang-rust/toRsModelProjectionBase'
import denoJson from '../deno.json' with { type: 'json' }
import type { EnrichmentSchema } from './enrichments.ts'
import { StringEnum } from './StringEnum.ts'

// '@/' is the project's basePath: the folder of the Rust module that holds
// the models. Every generated file is in that one folder, because the
// files of one folder are the modules of one parent and refer to each
// other through `super`.

/**
 * The names that each generated file reads from the prelude of Rust, from
 * `std` and from serde. A model of one of these names would hide it in
 * its own file and in each file that uses the model.
 *
 * `ApiClient`, `ApiError` and `Result` are the names that a service of
 * `@skmtc/gen-rust-reqwest` reads beside its models.
 */
const reservedNames: ReadonlySet<string> = new Set([
  'ApiClient',
  'ApiError',
  'Box',
  'Deserialize',
  'HashMap',
  'Option',
  'Result',
  'Serialize',
  'String',
  'Vec',
])

/** A type named as generated code names one gets the suffix `Model`. */
const toTypeName = (name: string): string => reservedNames.has(name) ? `${name}Model` : name

/**
 * The type name of an inline object, enum or union, from where it is in
 * the document: `OrderShipTo`.
 */
export const toInlineName = (stackTrail: StackTrail): string =>
  toTypeName(toInlineTypeName(stackTrail))

/** The name of the field of a property: `shipTo` is `ship_to`. */
export const toFieldName = (key: string): string => new RsName(key).toSnake()

/** The name of a variant, from an enum value or from a member of a union: `in-transit` is `InTransit`. */
export const toVariantName = (text: string): string => new RsName(text).toPascal()

/** The name of the field that holds the properties that the schema does not name. */
export const ADDITIONAL_PROPERTIES_FIELD = 'additional_properties'

/**
 * The kind of a model's declaration. `toRsSerdeDeclaration` in
 * `RsSerde.ts` renders the value by the same rule.
 *
 * - An object with properties is a struct.
 * - A string with an `enum`, a `oneOf` and an `anyOf` are an enum.
 * - Every other schema is an alias, a second name of the Rust type:
 *   `pub type Tags = Vec<String>;`.
 */
const toIdentifierType = (ref: RefParts, context: GenerateContextType): RsIdentifierType => {
  const schema = context.resolveSchemaRefOnce(ref)

  switch (schema.type) {
    case 'object':
      return { type: isEmpty(schema.properties ?? {}) ? 'type' : 'struct' }
    case 'string':
      return { type: new StringEnum(schema).isEmpty ? 'type' : 'enum' }
    case 'union':
      return { type: 'enum' }
    default:
      return { type: 'type' }
  }
}

export const RsSerdeBase = toRsModelProjectionBase<EnrichmentSchema>({
  id: denoJson.name,

  // The type name, from the ref only, in upper camel case (`api_key` is
  // `ApiKey`). `toModelName` names a component by its `refName`, and any
  // other target by its whole pointer.
  toIdentifierName({ ref }): string {
    return toTypeName(new RsName(toModelName(ref)).toPascal())
  },

  toIdentifierType,

  // One file for each model, which is one module: `order.rs`.
  toExportPath({ ref, enrichments, variant }): string {
    const name = this.toIdentifierName({ ref, enrichments, variant })

    return `@/${new RsName(name).toModuleName()}.rs`
  },
})
