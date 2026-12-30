import { type RefParts, toModelName } from '@skmtc/core/refFns'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { RunSettings } from '@skmtc/core/Settings'
import type { ScalaIdentifierType } from '@skmtc/lang-scala/ScalaIdentifier'
import { ScalaName } from '@skmtc/lang-scala/ScalaName'
import { toPackageName } from '@skmtc/lang-scala/toPackageName'
import { toScalaModelProjectionBase } from '@skmtc/lang-scala/toScalaModelProjectionBase'
import denoJson from '../deno.json' with { type: 'json' }
import type { EnrichmentSchema } from './enrichments.ts'
import { EnumValues, ObjectProperties, UnionMembers } from './SchemaFacts.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

// '@/' is the project's basePath: the folder of the Scala package. Every
// generated file is in that one folder, because the files of one folder
// are one package and refer to each other with no import.

/** The Scala type of a string format, and the package it is imported from. */
export type FormatType = {
  name: string
  module: string
}

/**
 * The string formats that are not a Scala `String`. circe reads and
 * writes each of these types.
 */
export const FORMAT_TYPES: ReadonlyMap<string, FormatType> = new Map([
  ['date-time', { name: 'OffsetDateTime', module: 'java.time' }],
  ['date', { name: 'LocalDate', module: 'java.time' }],
  ['uuid', { name: 'UUID', module: 'java.util' }],
])

/** The type of a value that the document says nothing about: the JSON as the API sent it. */
export const JSON_TYPE: FormatType = { name: 'Json', module: 'io.circe' }

/** The member of an enum that holds the value on the wire: `status.value`. */
export const ENUM_VALUE = 'value'

/** The name of the value that a decoder reads from. No value that it reads gets this name. */
export const CURSOR = 'cursor'

/**
 * The field of a case class that holds the keys that the class has no
 * property for: the `additionalProperties` of its schema.
 */
export const ADDITIONAL_PROPERTIES = 'additionalProperties'

/** The member of a companion that holds the keys of the declared properties. */
export const KNOWN_KEYS = 'knownKeys'

/** The field of a case of a union that holds the member: `Pet.Cat(value)`. */
export const UNION_VALUE = 'value'

/** The package that holds each package, for a file in no package. */
const ROOT_PACKAGE = '_root_'

/**
 * The package of a model, as a case of a union writes it before the name
 * of the model: `orders.Cat`. A case has the name of its model, so the
 * name alone is the case there.
 */
export const toPackageQualifier = (path: string, settings: RunSettings): string => {
  const name = toPackageName(path, settings)

  return name === '' ? ROOT_PACKAGE : name
}

/**
 * The names that the generated files write with no package: the types of
 * Scala, of circe and of the string formats, and the types that an SDK of
 * `@skmtc/gen-scala-sttp` has in the same package (`Client`, `ApiError`,
 * `ApiRequest`, `Services`, and `Request` and `Method` of sttp). The
 * models are in one package, where a model of one of these names would
 * hide the type in every file.
 */
const reservedNames: ReadonlySet<string> = new Set([
  'ApiError',
  'ApiRequest',
  'Boolean',
  'Client',
  'Decoder',
  'DecodingFailure',
  'Double',
  'Either',
  'Encoder',
  'Exception',
  'Float',
  'Int',
  'Json',
  'JsonObject',
  'Left',
  'List',
  'LocalDate',
  'Long',
  'Map',
  'Method',
  'Nil',
  'None',
  'OffsetDateTime',
  'Option',
  'Request',
  'Right',
  'Seq',
  'Services',
  'Some',
  'String',
  'UUID',
  'Unit',
])

/**
 * The names that the companion of an enum reads. A case of one of these
 * names would hide it there, so the case gets a number: `Encoder2`.
 */
export const ENUM_RESERVED_NAMES: readonly string[] = ['Decoder', 'Encoder']

/** The names that the companion of a union reads. */
export const UNION_RESERVED_NAMES: readonly string[] = [
  ...ENUM_RESERVED_NAMES,
  'DecodingFailure',
  'Left',
]

/** A type named as the generated files name another type gets the suffix `Model`. */
export const toTypeName = (name: string): string =>
  reservedNames.has(name) ? `${name}Model` : name

/**
 * The name of the enum of an inline property with one value, in the
 * companion of the class that has the property: `kind` is `Kind`, and
 * code writes `Cat.Kind`.
 */
export const toPropertyTypeName = (key: string): string => toTypeName(new ScalaName(key).toType())

/** The name of the type of the items of an array: the items of `Lines` are `LinesItem`. */
export const toItemTypeName = (name: string): string => `${name}Item`

/** The name of the type of the values of a map: the values of `Prices` are `PricesValue`. */
export const toValueTypeName = (name: string): string => `${name}Value`

/** The name of the case of an enum value: `shipped` is `Shipped`. */
export const toCaseName = (value: string): string => new ScalaName(value).toType()

/** The name of the field of a property: `ship_to` is `shipTo`. */
export const toFieldName = (key: string): string => new ScalaName(key).toTerm()

/**
 * The kind of a model's declaration. The producers in `ScalaCirce.ts`
 * render the value of that kind.
 *
 * - An object with properties is a case class.
 * - A string with values is an enum.
 * - A union that a discriminator decides is an enum with a case for each
 *   member.
 * - Every other schema is a type alias, a second name of the Scala type:
 *   `type Tags = List[String]`. It has the codecs of that type.
 */
const toIdentifierType = (ref: RefParts, context: GenerateContextType): ScalaIdentifierType => {
  const schema = context.resolveSchemaRefOnce(ref)

  switch (schema.type) {
    case 'object':
      return { type: new ObjectProperties(schema).hasProperties ? 'caseClass' : 'type' }
    case 'string':
      return { type: new EnumValues(schema).hasValues ? 'enum' : 'type' }
    case 'union':
      return { type: new UnionMembers(schema).isTagged ? 'enum' : 'type' }
    default:
      return { type: 'type' }
  }
}

export const ScalaCirceBase = toScalaModelProjectionBase<EnrichmentSchema>({
  id: denoJson.name,

  // The type name, from the ref only, in upper camel case. `toModelName`
  // names a component by its `refName`, and any other target by its whole
  // pointer.
  toIdentifierName({ ref }): string {
    return toTypeName(new ScalaName(toModelName(ref)).toType())
  },

  toIdentifierType,

  // One file for each model, named after the model, at the top of the package.
  toExportPath({ ref, enrichments, variant, toWorkspacePath }): WorkspacePath {
    const name = this.toIdentifierName({ ref, enrichments, variant })

    return toWorkspacePath(`@/${name}.scala`)
  },
})
