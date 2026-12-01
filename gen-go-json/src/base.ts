import { isEmpty, toModelName } from '@skmtc/core'
import type { GenerateContextType, RefParts, StackTrail } from '@skmtc/core'
import {
  type GoIdentifierType,
  GoName,
  toGoModelProjectionBase,
  toInlineTypeName,
} from '@skmtc/lang-go'
import denoJson from '../deno.json' with { type: 'json' }
import type { EnrichmentSchema } from './enrichments.ts'

// '@/' is the project's basePath: the folder of the Go package. Every
// generated file is in that one folder, because the files of one folder
// are one Go package and refer to each other with no import.

/**
 * The string formats that are not a Go `string`: `time.Time` for a
 * date and time, and `[]byte` for base64 text. `encoding/json` reads and
 * writes both. Neither is written as a pointer: a zero `time.Time` and a
 * `nil` slice are the absent values.
 */
export const FORMAT_TYPES: ReadonlyMap<string, { name: string; imports: string[] }> = new Map([
  ['date-time', { name: 'time.Time', imports: ['time'] }],
  ['byte', { name: '[]byte', imports: [] }],
])

/**
 * The exported names of the hand-written file of the SDK
 * (`gen-go-http/base-files/client.go`). The models are in the same
 * package, where a model of one of these names would be declared twice.
 */
const reservedNames: ReadonlySet<string> = new Set([
  'CheckResponse',
  'Client',
  'ClientOption',
  'ErrorResponse',
  'NewClient',
  'Ptr',
  'RequestOption',
  'Response',
  'Services',
  'WithAuthToken',
  'WithHTTPClient',
  'WithHeader',
  'WithUserAgent',
])

/** A type named as the hand-written file names one gets the suffix `Model`. */
const toTypeName = (name: string): string => reservedNames.has(name) ? `${name}Model` : name

/**
 * The type name of an inline object, from where it is in the document:
 * `OrderShipTo`.
 */
export const toInlineStructName = (stackTrail: StackTrail): string =>
  toTypeName(toInlineTypeName(stackTrail))

/** The name of the constant of an enum value: `PetStatusAvailable`. */
export const toConstantName = (typeName: string, value: string): string =>
  new GoName(`${typeName} ${value}`).toExported()

/** The exported name of the field of a property: `shipTo` is `ShipTo`. */
export const toFieldName = (key: string): string => new GoName(key).toExported()

/**
 * The kind of a model's declaration. `toGoJsonDeclaration` in `GoJson.ts`
 * renders the value by the same rule.
 *
 * - A struct, an enum and a scalar are a type of their own:
 *   `type Pet struct { … }`, `type PetStatus string`.
 * - Every other schema is an alias, a second name of the Go type:
 *   `type Tags = []string`, `type Timestamp = time.Time`. The types that
 *   an alias names can be `nil` or have a zero value that means absent, so
 *   a reference to an alias is never a pointer. `time.Time` and
 *   `json.RawMessage` must be aliases: a new type does not have the
 *   methods that write their JSON.
 * - A schema that is a `$ref` is declared as its target is.
 */
const toIdentifierType = (ref: RefParts, context: GenerateContextType): GoIdentifierType => {
  const schema = context.resolveSchemaRefOnce(ref)

  switch (schema.type) {
    case 'ref':
      return toIdentifierType(schema, context)
    case 'object':
      return { type: isEmpty(schema.properties ?? {}) ? 'alias' : 'type' }
    case 'string':
      return { type: FORMAT_TYPES.has(schema.format ?? '') ? 'alias' : 'type' }
    case 'number':
    case 'integer':
    case 'boolean':
      return { type: 'type' }
    default:
      return { type: 'alias' }
  }
}

export const GoJsonBase = toGoModelProjectionBase<EnrichmentSchema>({
  id: denoJson.name,

  // The type name, from the ref only: exported, with Go's initialisms
  // (`ApiKey` is `APIKey`). `toModelName` names a component by its
  // `refName`, and any other target by its whole pointer.
  toIdentifierName({ ref }): string {
    return toTypeName(new GoName(toModelName(ref)).toExported())
  },

  toIdentifierType,

  // One file for each model, at the top of the package.
  toExportPath({ ref, enrichments, variant }): string {
    const name = this.toIdentifierName({ ref, enrichments, variant })

    return `@/${new GoName(name).toFileName()}.go`
  },
})
