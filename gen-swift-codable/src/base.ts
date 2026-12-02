import { applyGeneratedSuffix } from '@skmtc/core/applyGeneratedSuffix'
import type { GenerateContextType } from '@skmtc/core/generate'
import { isEmpty } from '@skmtc/core/isEmpty'
import { type RefParts, toModelName } from '@skmtc/core/refFns'
import type { StackTrail } from '@skmtc/core/StackTrail'
import { swiftStandardTypes } from '@skmtc/lang-swift/keywords'
import type { SwiftIdentifierType } from '@skmtc/lang-swift/SwiftIdentifier'
import { SwiftName } from '@skmtc/lang-swift/SwiftName'
import { toInlineTypeName } from '@skmtc/lang-swift/toInlineTypeName'
import { toSwiftModelProjectionBase } from '@skmtc/lang-swift/toSwiftModelProjectionBase'
import denoJson from '../deno.json' with { type: 'json' }
import type { EnrichmentSchema } from './enrichments.ts'
import { EnumValues } from './EnumValues.ts'

// '@/' is the project's basePath: the folder of the Swift module. Every
// file of a module reads each type of the module with no import.

/** The Swift type of a string format, and the module that declares it. */
export type FormatType = {
  name: string
  imports: string[]
}

/**
 * The string formats that are not a Swift `String`: `Date` for a date
 * and time, and `Data` for base64 text. `Codable` reads and writes both.
 */
export const FORMAT_TYPES: ReadonlyMap<string, FormatType> = new Map([
  ['date-time', { name: 'Date', imports: ['Foundation'] }],
  ['byte', { name: 'Data', imports: ['Foundation'] }],
])

/** The protocols of each generated struct and enum. */
export const PROTOCOLS = ['Codable', 'Hashable', 'Sendable']

/**
 * The type that holds any JSON, from `base-files/JSONValue.swift`: the
 * type of a schema that says nothing about its value, and of a union.
 */
export const JSON_VALUE = 'JSONValue'

/** The type that holds a model of its own cycle, from `base-files/Indirect.swift`. */
export const INDIRECT = 'Indirect'

/**
 * The names that a model cannot have: the types that Swift and Foundation
 * declare, the two types of `base-files/`, and the enum of keys that each
 * struct declares inside itself. A model with one of these names would
 * hide the type in the whole module.
 */
const reservedNames: ReadonlySet<string> = new Set([
  ...swiftStandardTypes,
  JSON_VALUE,
  INDIRECT,
  'CodingKeys',
])

/** A type named as a reserved name gets the suffix `Model`. */
const toTypeName = (name: string): string => reservedNames.has(name) ? `${name}Model` : name

/**
 * The type name of an inline object, from where it is in the document:
 * `OrderShipTo`.
 */
export const toInlineName = (stackTrail: StackTrail): string =>
  toTypeName(toInlineTypeName(stackTrail))

/**
 * The file of an inline struct: one file for each, named after the
 * struct, as a model has. A component of the same name has the same file, and the
 * run then fails with a message that names both schemas.
 *
 * The engine adds the suffix of generated files to the path of a model.
 * This path gets the same one.
 */
export const toInlinePath = (name: string, context: GenerateContextType): string =>
  applyGeneratedSuffix(`@/${name}.swift`, context.settings?.generatedSuffix ?? '.generated')

/** The name of a property, a parameter or an enum case: `shipTo`. */
export const toMemberName = (text: string): string => new SwiftName(text).toMember()

/**
 * The kind of a model's declaration. `toSwiftCodableDeclaration` in
 * `SwiftCodable.ts` renders the value by the same rule.
 *
 * - An object with properties is a struct.
 * - A string with an `enum` is an enum.
 * - Every other schema is a type alias, a second name of the Swift type:
 *   `typealias Tags = [String]`.
 * - A schema that is a `$ref` is declared as a type alias of its target.
 */
const toIdentifierType = (ref: RefParts, context: GenerateContextType): SwiftIdentifierType => {
  const schema = context.resolveSchemaRefOnce(ref)

  switch (schema.type) {
    case 'object':
      return { type: isEmpty(schema.properties ?? {}) ? 'typealias' : 'struct' }
    case 'string':
      return { type: new EnumValues(schema).isEmpty ? 'typealias' : 'enum' }
    default:
      return { type: 'typealias' }
  }
}

export const SwiftCodableBase = toSwiftModelProjectionBase<EnrichmentSchema>({
  id: denoJson.name,

  // The type name, from the ref only. `toModelName` names a component by
  // its `refName`, and any other target by its whole pointer.
  toIdentifierName({ ref }): string {
    return toTypeName(new SwiftName(toModelName(ref)).toType())
  },

  toIdentifierType,

  // One file for each model, named after its type.
  toExportPath({ ref, enrichments, variant }): string {
    return `@/${this.toIdentifierName({ ref, enrichments, variant })}.swift`
  },
})
