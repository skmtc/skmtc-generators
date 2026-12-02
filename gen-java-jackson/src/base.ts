import { applyGeneratedSuffix } from '@skmtc/core/applyGeneratedSuffix'
import { toModelName } from '@skmtc/core/refFns'
import type { RefParts } from '@skmtc/core/refFns'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { OasString } from '@skmtc/core/oas'
import type { StackTrail } from '@skmtc/core/StackTrail'
import type { JavaIdentifierType } from '@skmtc/lang-java/JavaIdentifier'
import { JavaName } from '@skmtc/lang-java/JavaName'
import { toInlineTypeName } from '@skmtc/lang-java/toInlineTypeName'
import { toJavaModelProjectionBase } from '@skmtc/lang-java/toJavaModelProjectionBase'
import denoJson from '../deno.json' with { type: 'json' }
import type { EnrichmentSchema } from './enrichments.ts'

// '@/' is the project's basePath: the folder of the Java package. Every
// generated file is in that one folder, because the files of one folder
// are one Java package and refer to each other with no import.

/**
 * The string formats that are not a Java `String`, with the full name of
 * the type of each. Jackson reads and writes a `UUID` itself, and the two
 * types of `java.time` with its `JavaTimeModule`.
 */
export const FORMAT_TYPES: ReadonlyMap<string, string> = new Map([
  ['date-time', 'java.time.OffsetDateTime'],
  ['date', 'java.time.LocalDate'],
  ['uuid', 'java.util.UUID'],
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
  'UUID',
  'Void',
])

/** A type named as a type that the generated code reads gets the suffix `Model`. */
const toTypeName = (name: string): string => reservedNames.has(name) ? `${name}Model` : name

/**
 * The name of the one component of a value record, and of the field of
 * an enum that holds the value on the wire.
 */
export const VALUE_NAME = 'value'

/**
 * The type name of an inline object, from where it is in the document:
 * `OrderShipTo`.
 */
export const toInlineRecordName = (stackTrail: StackTrail): string =>
  toTypeName(toInlineTypeName(stackTrail))

/**
 * The file of an inline record: one file for each, named after the
 * record, as a model has. A public type is in the file of its name. A
 * component of the same name has the same file, and the run then fails
 * with a message that names both schemas.
 *
 * The engine adds the suffix of generated files to the path of a model.
 * This path gets the same one.
 */
export const toInlineRecordPath = (
  name: string,
  context: GenerateContextType,
): string =>
  applyGeneratedSuffix(
    `@/${name}.java`,
    context.settings?.generatedSuffix ?? '.generated',
  )

/** The name of the constant of an enum value: `in progress` is `IN_PROGRESS`. */
export const toConstantName = (value: string): string => new JavaName(value).toConstantName()

/** The name of the component of a property: `ship_to` is `shipTo`. */
export const toComponentName = (key: string): string => new JavaName(key).toMemberName()

/**
 * The values of a string enum that are strings. `null` is a member of an
 * OpenAPI 3.1 enum, and is not a string. A string schema with one value
 * or more is declared as an enum.
 */
export class EnumValues {
  values: string[]

  constructor(schema: OasString) {
    this.values = (schema.enums ?? []).filter((value) => value !== null)
  }
}

/**
 * The kind of a model's declaration. `toJacksonDeclaredValue` in
 * `Jackson.ts` renders the value by the same rule.
 *
 * - A string with an enum is an enum.
 * - Every other schema is a record: with a component for each property,
 *   or with the one component `value` for a schema that is not an object
 *   with properties. Java has no alias.
 */
const toIdentifierType = (ref: RefParts, context: GenerateContextType): JavaIdentifierType => {
  const schema = context.resolveSchemaRefOnce(ref)

  switch (schema.type) {
    case 'string':
      return { type: new EnumValues(schema).values.length > 0 ? 'enum' : 'record' }
    default:
      return { type: 'record' }
  }
}

export const JacksonBase = toJavaModelProjectionBase<EnrichmentSchema>({
  id: denoJson.name,

  // The type name, from the ref only. `toModelName` names a component by
  // its `refName`, and any other target by its whole pointer.
  toIdentifierName({ ref }): string {
    return toTypeName(new JavaName(toModelName(ref)).toTypeName())
  },

  toIdentifierType,

  // One file for each model, named after its type, at the top of the package.
  toExportPath({ ref, enrichments, variant }): string {
    const name = this.toIdentifierName({ ref, enrichments, variant })

    return `@/${name}.java`
  },
})
