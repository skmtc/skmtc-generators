import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import { toModelName } from '@skmtc/core/refFns'
import type { StackTrail } from '@skmtc/core/StackTrail'
import { swiftStandardTypes } from '@skmtc/lang-swift/keywords'
import { SwiftName } from '@skmtc/lang-swift/SwiftName'
import { toSwiftModelProjectionBase } from '@skmtc/lang-swift/toSwiftModelProjectionBase'
import { toInlineTypeName } from '@skmtc/lang-swift/toInlineTypeName'
import denoJson from '../deno.json' with { type: 'json' }
import type { EnrichmentSchema } from './enrichments.ts'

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

/** The type of a string with no format, or with a format that Swift has no type for. */
export const STRING_TYPE: FormatType = { name: 'String', imports: [] }

/** The Swift type of each integer format. */
export const INTEGER_TYPES: ReadonlyMap<string, string> = new Map([
  ['int32', 'Int32'],
  ['int64', 'Int64'],
])

/** The protocols of each generated struct and enum. */
export const PROTOCOLS = ['Codable', 'Hashable', 'Sendable']

/** What a string enum inherits from: its raw type, then the protocols. */
export const ENUM_PROTOCOLS = ['String', ...PROTOCOLS, 'CaseIterable']

/**
 * The type that holds any JSON, from `base-files/JSONValue.swift`: the
 * type of a schema that says nothing about its value, and of a union.
 */
export const JSON_VALUE = 'JSONValue'

/** The type that holds a model of its own cycle, from `base-files/Indirect.swift`. */
export const INDIRECT = 'Indirect'

/** The line in the comment of a property that the document marks `deprecated`. */
export const DEPRECATION_NOTE = '- Important: Deprecated in the API document.'

/** The enum of keys that each struct declares inside itself. */
export const CODING_KEYS = 'CodingKeys'

/** What the enum of keys inherits from. */
export const CODING_KEY_PROTOCOLS = ['String', 'CodingKey']

/** The part of a type name for the items of an array: `LinesItem`. */
export const ITEM = 'Item'

/** The part of a type name for the values of a dictionary: `LabelsValue`. */
export const VALUE = 'Value'

/** The part of a type name for the body of a request: `PetsPostBody`. */
export const BODY = 'Body'

/** The part of a type name for a response: `PetsGetResponse200`. */
export const RESPONSE = 'Response'

/** The part of a type name for a member of a union that is no `$ref`: `Member2`. */
export const MEMBER = 'Member'

/**
 * The names that a type cannot have: the types that Swift and Foundation
 * declare, `Indirect` of `base-files/`, and the enum of keys that each
 * struct declares inside itself. A type with one of these names would
 * hide the other type where both are read.
 *
 * `JSONValue` of `base-files/` is not here. `SwiftName` writes a model of
 * that name as `JsonValue`, so the two names are never the same.
 */
const reservedNames: ReadonlySet<string> = new Set([
  ...swiftStandardTypes,
  INDIRECT,
  CODING_KEYS,
])

/**
 * The name of a type, from any text: `ship_to` is `ShipTo`. A type named
 * as a reserved name gets the suffix `Model`: `DateModel`.
 */
export const toTypeName = (text: string): string => {
  const name = new SwiftName(text).toType()

  return reservedNames.has(name) ? `${name}Model` : name
}

/**
 * The name of the type of an inline schema that has no parent type to
 * be declared in, from where it is in the document: the items of
 * `paths/~1pets/get/responses/200/…/schema` are `PetsGetResponse200Item`.
 */
export const toInlineName = (stackTrail: StackTrail): string =>
  toInlineTypeName(stackTrail, {
    item: ITEM,
    value: VALUE,
    body: BODY,
    response: RESPONSE,
  })

/**
 * What names a member of a union: the model of a `$ref`, and the number
 * of any other member (`Member 2`). The case and a type that the member
 * needs both get their name from it.
 */
export const toUnionMemberPart = (
  member: OasSchema | OasRef<'schema'>,
  index: number,
): string => member.isRef() ? member.refName : `${MEMBER} ${index + 1}`

/** The name of a property, a parameter or an enum case: `shipTo`. */
export const toMemberName = (text: string): string =>
  new SwiftName(text).toMember()

export const SwiftCodableBase = toSwiftModelProjectionBase<EnrichmentSchema>({
  id: denoJson.name,

  // The type name, from the ref only. `toModelName` names a component by
  // its `refName`, and any other target by its whole pointer.
  toIdentifierName({ ref }): string {
    return toTypeName(toModelName(ref))
  },

  // The kind before the value exists. The projection sets the kind of its
  // value with `declareAs`: a struct, an enum or a type alias.
  toIdentifierType: () => ({ type: 'typealias' }),

  // One file for each model, named after its type.
  toExportPath({ ref, enrichments, variant }): string {
    return `@/${this.toIdentifierName({ ref, enrichments, variant })}.swift`
  },
})
