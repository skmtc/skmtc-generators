import { applyGeneratedSuffix } from '@skmtc/core/applyGeneratedSuffix'
import type { GenerateContextType } from '@skmtc/core/generate'
import { isEmpty } from '@skmtc/core/isEmpty'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import { toModelName } from '@skmtc/core/refFns'
import type { StackTrail } from '@skmtc/core/StackTrail'
import { csharp } from '@skmtc/lang-csharp/CsLang'
import { CsName } from '@skmtc/lang-csharp/CsName'
import { toCsModelProjectionBase } from '@skmtc/lang-csharp/toCsModelProjectionBase'
import { toInlineTypeName } from '@skmtc/lang-csharp/toInlineTypeName'
import denoJson from '../deno.json' with { type: 'json' }
import type { EnrichmentSchema } from './enrichments.ts'

// '@/' is the project's basePath: the folder of the C# project. Every
// generated file is in that one folder, and so in one namespace, where a
// file reads the types of another file with no `using`.

/**
 * A C# type with no type of its own inside it: a keyword (`string`,
 * `long`), or a type of .NET with its namespace (`System.Guid`).
 */
export type LeafType = {
  name: string
  /** `undefined` for a keyword, which needs no `using`. */
  namespace: string | undefined
}

export const STRING: LeafType = { name: 'string', namespace: undefined }
export const DOUBLE: LeafType = { name: 'double', namespace: undefined }
export const LONG: LeafType = { name: 'long', namespace: undefined }
export const BOOL: LeafType = { name: 'bool', namespace: undefined }

/**
 * Any JSON value, as `System.Text.Json` read it. It is the type of a
 * schema that says nothing about its value, and of a `oneOf` or `anyOf`.
 */
export const JSON_ELEMENT: LeafType = {
  name: 'JsonElement',
  namespace: 'System.Text.Json',
}

/**
 * The string formats that are not a C# `string`. `System.Text.Json` reads
 * and writes each of them: a `DateTimeOffset` and a `DateOnly` as ISO
 * 8601 text, a `Guid` as its 36 characters, and a `byte[]` as base64.
 */
export const STRING_FORMATS: ReadonlyMap<string, LeafType> = new Map([
  ['date-time', { name: 'DateTimeOffset', namespace: 'System' }],
  ['date', { name: 'DateOnly', namespace: 'System' }],
  ['uuid', { name: 'Guid', namespace: 'System' }],
  ['byte', { name: 'byte[]', namespace: undefined }],
])

/** The number formats that are not a `double`. */
export const NUMBER_FORMATS: ReadonlyMap<string, LeafType> = new Map([
  ['float', { name: 'float', namespace: undefined }],
])

/** The integer formats that are not a `long`. */
export const INTEGER_FORMATS: ReadonlyMap<string, LeafType> = new Map([
  ['int32', { name: 'int', namespace: undefined }],
])

/**
 * The types of .NET in the signatures of an SDK on `HttpClient`: what its
 * methods take and return. The models are in the namespace of the SDK,
 * where a model of one of these names hides the type: a model named
 * `Task` is the `Task` that a method returns. Real documents have such
 * models, so the name of one gets the suffix `Model`.
 */
const RESERVED_NAMES: ReadonlySet<string> = new Set([
  'CancellationToken',
  'Exception',
  'HttpClient',
  'HttpMethod',
  'HttpRequestMessage',
  'HttpResponseHeaders',
  'HttpStatusCode',
  'JsonSerializerOptions',
  'Task',
])

/**
 * The member of a record that holds each key of the JSON that the record
 * has no property for. A property of that name keeps it, and the member
 * gets a number.
 */
export const EXTENSION_DATA_NAME = 'AdditionalProperties'

/**
 * The declaration that C# has for a schema: a record for an object with
 * properties, an enum for a string with an `enum`, and none for any other
 * schema. It is the one place that decides which components are models,
 * and which objects are records.
 *
 * It renders nothing. It says what a schema is called before a value is
 * built, as the `toIdentifierType` of the base does, and the base, the
 * entry and the router read it.
 */
export const toIdentifierType = (
  schema: OasSchema | OasRef<'schema'>,
): 'record' | 'enum' | undefined => {
  switch (schema.type) {
    case 'object':
      return isEmpty(schema.properties ?? {}) ? undefined : 'record'
    case 'string':
      return schema.enums === undefined ? undefined : 'enum'
    default:
      return undefined
  }
}

/**
 * The name of the record of an inline object, from its place in the
 * document: the property `gift` of `Order` gives `OrderGift`.
 *
 * The run gives the name: when a component has it, the record gets a
 * counter (`OrderGift2`) and the run adds a `DUPLICATE_NAME` warning.
 */
export const toInlineRecordName = (
  context: GenerateContextType,
  stackTrail: StackTrail,
): string => {
  const name = toInlineTypeName(stackTrail)

  return context.claimInlineName({
    name,
    destinationPath: toInlineRecordPath(name, context),
    lang: csharp,
  })
}

/**
 * The file of the record of an inline object: one file for each record,
 * named after it, as a model has. The engine adds the suffix of generated
 * files to the path of a model, and this path gets the same one.
 */
export const toInlineRecordPath = (
  name: string,
  context: GenerateContextType,
): string =>
  applyGeneratedSuffix(
    `@/${name}.cs`,
    context.settings?.generatedSuffix ?? '.generated',
  )

/** The id of the generator: the name of its package. */
export const GENERATOR_ID = denoJson.name

export const CsStjBase = toCsModelProjectionBase<EnrichmentSchema>({
  id: GENERATOR_ID,

  // The type name, from the ref only, in Pascal case. `toModelName` names
  // a component by its `refName`, and any other target by its whole
  // pointer. A name that the SDK reads gets a suffix: `TaskModel`.
  toIdentifierName({ ref }): string {
    const name = new CsName(toModelName(ref)).toPascal()

    return RESERVED_NAMES.has(name) ? `${name}Model` : name
  },

  // Core asks for the kind before it builds the value, so the kind
  // cannot come from the value. `isSupported` of the entry leaves out a
  // component with no declaration, so the kind is never absent here.
  // `toIdentifierType` in the body is the function of this file.
  toIdentifierType(ref, context) {
    const kind = toIdentifierType(context.resolveSchemaRefOnce(ref))

    return { type: kind ?? 'record' }
  },

  // One file for each model, named after its type, at the top of the project.
  toExportPath({ ref, enrichments, variant }): string {
    return `@/${this.toIdentifierName({ ref, enrichments, variant })}.cs`
  },
})
