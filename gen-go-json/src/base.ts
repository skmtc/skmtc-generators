import { applyGeneratedSuffix } from '@skmtc/core/applyGeneratedSuffix'
import { isEmpty } from '@skmtc/core/isEmpty'
import { toModelName, type RefParts } from '@skmtc/core/refFns'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { StackTrail } from '@skmtc/core/StackTrail'
import {
  go,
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

/** The Go type of a string format. */
export type FormatType = {
  name: string
  imports: string[]
  /** Whether `nil` is a value of the type, so that it is never a pointer. */
  nilable: boolean
}

/**
 * The string formats that are not a Go `string`: `time.Time` for a
 * date and time, and `[]byte` for base64 text. `encoding/json` reads and
 * writes both.
 *
 * A `[]byte` can be `nil`. A `time.Time` cannot: `encoding/json` reads
 * `null` into the zero time and writes the zero time as the year 1, so a
 * time that can be absent or `null` is a pointer, as a number is.
 */
export const FORMAT_TYPES: ReadonlyMap<string, FormatType> = new Map([
  ['date-time', { name: 'time.Time', imports: ['time'], nilable: false }],
  ['byte', { name: '[]byte', imports: [], nilable: true }],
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
 *
 * The run gives the name: when a component has it, the struct gets a
 * counter (`OrderShipTo2`) and the run adds a `DUPLICATE_NAME` warning.
 */
export const toInlineStructName = (context: GenerateContextType, stackTrail: StackTrail): string => {
  const name = toTypeName(toInlineTypeName(stackTrail))

  return context.claimInlineName({
    name,
    destinationPath: toInlineStructPath(name, context),
    lang: go
  })
}

/**
 * The file of an inline struct: one file for each, named after the
 * struct, as a model has. Every file of the folder is one Go package, so
 * the struct is declared once for each file that uses it. A component of
 * the same name has the same file, and the run then fails with a message
 * that names both schemas.
 *
 * The engine adds the suffix of generated files to the path of a model.
 * This path gets the same one.
 */
export const toInlineStructPath = (
  name: string,
  context: GenerateContextType,
): string =>
  applyGeneratedSuffix(
    `@/${new GoName(name).toFileName()}.go`,
    context.settings?.generatedSuffix ?? '.generated',
  )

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
 *   `type Tags = []string`, `type Timestamp = time.Time`. `time.Time` and
 *   `json.RawMessage` must be aliases: a new type does not have the
 *   methods that write their JSON. `GoJsonRef` decides the pointer of a
 *   reference to an alias.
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
