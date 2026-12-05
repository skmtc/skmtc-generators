import type { GenerateContextType } from '@skmtc/core/generate'
import { toGeneratorOnlyKey } from '@skmtc/core/GeneratorKeys'
import { toModelName } from '@skmtc/core/refFns'
import { JavaName } from '@skmtc/lang-java/JavaName'
import { claimNestedName } from '@skmtc/lang-java/register'
import { toJavaModelProjectionBase } from '@skmtc/lang-java/toJavaModelProjectionBase'
import denoJson from '../deno.json' with { type: 'json' }
import type { EnrichmentSchema } from './enrichments.ts'
import { SealedUnions } from './SealedUnions.ts'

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
  'JsonAnyGetter',
  'JsonAnySetter',
  'JsonCreator',
  'JsonEnumDefaultValue',
  'JsonIgnoreProperties',
  'JsonInclude',
  'JsonNode',
  'JsonProperty',
  'JsonSubTypes',
  'JsonTypeInfo',
  'JsonTypeName',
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

/**
 * The component of a record that holds each property the record has no
 * component for: the `additionalProperties` of its schema.
 */
export const ADDITIONAL_PROPERTIES_NAME = 'additionalProperties'

/**
 * The nested record of a sealed interface that Jackson reads a value into
 * when the interface has no type for its discriminator: `Pet.Unknown`.
 */
export const UNKNOWN_NAME = 'Unknown'

/** What the name of an inline schema adds for the items of an array: `LinesItem`. */
export const ITEM = 'Item'

/** What the name of an inline schema adds for the values of a map: `LabelsValue`. */
export const VALUE = 'Value'

/**
 * The type name of a model, from the name of its schema: `pet_owner` is
 * `PetOwner`. A type named as a type that the generated code reads gets
 * the suffix `Model`.
 */
export const toTypeName = (schemaName: string): string => {
  const name = new JavaName(schemaName).toTypeName()

  return reservedNames.has(name) ? `${name}Model` : name
}

/**
 * The name that an inline schema asks for: its place in the type that
 * holds it. The record of a file holds `ShipTo` and `LinesItem`. A nested
 * record adds its own name, because the nested types of a file are in one
 * body: `ShipToAddress`.
 */
export const toInlineName = (holder: string, place: string): string =>
  new JavaName(holder, place).toTypeName()

/** The names of each document that a nested type cannot have. */
const hiddenNames = new WeakMap<object, ReadonlySet<string>>()

/**
 * The simple names that a nested type cannot have: each type of Java and
 * of Jackson that the generated code reads, and each model of the
 * document. A nested type hides a type of its package that has its name,
 * and a `$ref` in the same file would then read the nested type.
 */
const toHiddenNames = (context: GenerateContextType): ReadonlySet<string> => {
  const document = context.document.value

  const names = hiddenNames.get(document) ?? new Set([
    ...reservedNames,
    ...Object.keys(document.components?.schemas ?? {}).map(toTypeName),
  ])

  hiddenNames.set(document, names)

  return names
}

/**
 * Takes the name of a nested type in the file at `destinationPath`: the
 * name that the inline schema asks for, or that name with a number when
 * the file has it, or when it would hide another type.
 */
export const toNestedName = (
  context: GenerateContextType,
  destinationPath: string,
  inlineName: string,
): string =>
  claimNestedName(context, {
    destinationPath,
    name: inlineName,
    hidden: toHiddenNames(context),
  })

/** The sealed unions of each document. */
const sealedUnions = new WeakMap<object, SealedUnions>()

/**
 * The unions of the document that are sealed interfaces, and the models
 * that implement them. A member can be built before its union, so the
 * document is read once, for the first model that asks.
 */
export const toSealedUnions = (context: GenerateContextType): SealedUnions => {
  const document = context.document.value
  const unions = sealedUnions.get(document) ?? new SealedUnions(document)

  sealedUnions.set(document, unions)

  return unions
}

export const JacksonBase = toJavaModelProjectionBase<EnrichmentSchema>({
  id: denoJson.name,

  // The type name, from the ref only. `toModelName` names a component by
  // its `refName`, and any other target by its whole pointer.
  toIdentifierName: ({ ref }): string => toTypeName(toModelName(ref)),

  // A record, an enum and an interface are each a type at the top of a file.
  toIdentifierType: () => ({ type: 'type' }),

  // One file for each model, named after its type, at the top of the
  // package. `name` is the name that the run gave the model, with its
  // counter when two schemas ask for one type (`PetStatus2`).
  toExportPath: ({ name }): string => `@/${name}.java`,
})
