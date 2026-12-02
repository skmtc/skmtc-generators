import { toGeneratorOnlyKey } from '@skmtc/core/GeneratorKeys'
import type { OasString } from '@skmtc/core/OasString'
import { toModelName } from '@skmtc/core/refFns'
import { JavaName } from '@skmtc/lang-java/JavaName'
import { toJavaModelProjectionBase } from '@skmtc/lang-java/toJavaModelProjectionBase'
import denoJson from '../deno.json' with { type: 'json' }
import type { EnrichmentSchema } from './enrichments.ts'

// '@/' is the project's basePath: the folder of the Java package. Every
// generated file is in that one folder, because the files of one folder
// are one Java package and refer to each other with no import.

/** The key that says which generator made a snippet. */
export const GENERATOR_KEY = toGeneratorOnlyKey({ generatorId: denoJson.name })

/** The type of a string with no format, by its full name. */
export const STRING = 'java.lang.String'

/**
 * The string formats that are not a Java `String`, with the full name of
 * the type of each. Jackson reads and writes a `UUID` and a `URI` itself,
 * and the two types of `java.time` with its `JavaTimeModule`.
 */
export const FORMAT_TYPES: ReadonlyMap<string, string> = new Map([
  ['date-time', 'java.time.OffsetDateTime'],
  ['date', 'java.time.LocalDate'],
  ['uuid', 'java.util.UUID'],
  ['uri', 'java.net.URI'],
])

/**
 * The simple names that a generated file writes for a type of Java or of
 * Jackson. A model of one of these names would hide that type in its
 * package, and a file cannot import two types of one name.
 */
const reservedNames: ReadonlySet<string> = new Set([
  'Boolean',
  'Double',
  'Float',
  'Integer',
  'JsonCreator',
  'JsonEnumDefaultValue',
  'JsonIgnoreProperties',
  'JsonInclude',
  'JsonNode',
  'JsonProperty',
  'JsonValue',
  'List',
  'LocalDate',
  'Long',
  'Map',
  'Object',
  'OffsetDateTime',
  'String',
  'URI',
  'UUID',
  'Void',
])

/** The name of the one component of a value record. */
export const VALUE_NAME = 'value'

/**
 * The constant that every enum has last. Jackson reads a value that the
 * enum does not know as this constant, so a value that the API adds
 * later does not stop the read.
 */
export const UNDEFINED_NAME = 'UNDEFINED'

/** What the name of an inline schema adds for the items of an array: `OrderLinesItem`. */
export const ITEM = 'Item'

/** What the name of an inline schema adds for the values of a map: `OrderLabelsValue`. */
export const VALUE = 'Value'

/**
 * The values of a string enum that are strings. `null` is a member of an
 * OpenAPI 3.1 enum, and is not a string. A string schema with one value
 * or more is an enum.
 */
export class EnumValues {
  values: string[]

  constructor(schema: OasString) {
    this.values = (schema.enums ?? []).filter((value) => value !== null)
  }
}

export const JacksonBase = toJavaModelProjectionBase<EnrichmentSchema>({
  id: denoJson.name,

  // The type name, from the ref only. `toModelName` names a component by
  // its `refName`, and any other target by its whole pointer. A type
  // named as a type that the generated code reads gets the suffix `Model`.
  toIdentifierName({ ref }): string {
    const name = new JavaName(toModelName(ref)).toTypeName()

    return reservedNames.has(name) ? `${name}Model` : name
  },

  // A record and an enum are both a type at the top of a file.
  toIdentifierType: () => ({ type: 'type' }),

  // One file for each model, named after its type, at the top of the package.
  toExportPath({ ref, enrichments, variant }): string {
    const name = this.toIdentifierName({ ref, enrichments, variant })

    return `@/${name}.java`
  },
})
