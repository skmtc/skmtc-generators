import { applyGeneratedSuffix } from '@skmtc/core/applyGeneratedSuffix'
import { isEmpty } from '@skmtc/core/isEmpty'
import { type RefParts, toModelName } from '@skmtc/core/refFns'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { StackTrail } from '@skmtc/core/StackTrail'
import type { ScalaIdentifierType } from '@skmtc/lang-scala/ScalaIdentifier'
import { ScalaName } from '@skmtc/lang-scala/ScalaName'
import { toInlineTypeName } from '@skmtc/lang-scala/toInlineTypeName'
import { toScalaModelProjectionBase } from '@skmtc/lang-scala/toScalaModelProjectionBase'
import denoJson from '../deno.json' with { type: 'json' }
import type { EnrichmentSchema } from './enrichments.ts'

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
  'Double',
  'Encoder',
  'Float',
  'Int',
  'Json',
  'JsonObject',
  'List',
  'LocalDate',
  'Long',
  'Map',
  'Method',
  'None',
  'OffsetDateTime',
  'Option',
  'Request',
  'Services',
  'Some',
  'String',
  'UUID',
  'Unit',
])

/** A type named as the generated files name another type gets the suffix `Model`. */
const toTypeName = (name: string): string => reservedNames.has(name) ? `${name}Model` : name

/**
 * The type name of an inline object, from where it is in the document:
 * `OrderShipTo`.
 */
export const toInlineClassName = (stackTrail: StackTrail): string =>
  toTypeName(toInlineTypeName(stackTrail))

/**
 * The file of an inline case class: one file for each, named after the
 * class, as a model has. Every file of the folder is one package, so the
 * class is declared once for each file that uses it. A component of the
 * same name has the same file, and the run then fails with a message
 * that names both schemas.
 *
 * The engine adds the suffix of generated files to the path of a model.
 * This path gets the same one.
 */
export const toInlineClassPath = (
  name: string,
  context: GenerateContextType,
): string =>
  applyGeneratedSuffix(
    `@/${name}.scala`,
    context.settings?.generatedSuffix ?? '.generated',
  )

/** The name of the case of an enum value: `shipped` is `Shipped`. */
export const toCaseName = (value: string): string => new ScalaName(value).toType()

/** The name of the field of a property: `ship_to` is `shipTo`. */
export const toFieldName = (key: string): string => new ScalaName(key).toTerm()

/**
 * The kind of a model's declaration. `toScalaCirceDeclaration` in
 * `ScalaCirce.ts` renders the value of that kind.
 *
 * - An object with properties is a case class.
 * - A string with values is an enum.
 * - Every other schema is a type alias, a second name of the Scala type:
 *   `type Tags = List[String]`. It has the codecs of that type.
 */
const toIdentifierType = (ref: RefParts, context: GenerateContextType): ScalaIdentifierType => {
  const schema = context.resolveSchemaRefOnce(ref)

  switch (schema.type) {
    case 'object':
      return { type: isEmpty(schema.properties ?? {}) ? 'type' : 'caseClass' }
    case 'string':
      // `null` is a member of an OpenAPI 3.1 enum. It is not a value of the enum.
      return { type: (schema.enums ?? []).some((value) => value !== null) ? 'enum' : 'type' }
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
  toExportPath({ ref, enrichments, variant }): string {
    const name = this.toIdentifierName({ ref, enrichments, variant })

    return `@/${name}.scala`
  },
})
