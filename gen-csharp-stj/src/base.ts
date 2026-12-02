import { applyGeneratedSuffix } from '@skmtc/core/applyGeneratedSuffix'
import type { GenerateContextType } from '@skmtc/core/generate'
import { isEmpty } from '@skmtc/core/isEmpty'
import { type RefParts, toModelName } from '@skmtc/core/refFns'
import type { StackTrail } from '@skmtc/core/StackTrail'
import type { CsIdentifierType } from '@skmtc/lang-csharp/CsIdentifier'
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
 * The types in the signatures of the SDK (`gen-csharp-http`): its
 * hand-written classes, and the types of .NET that their public members
 * and the methods of a service take and return. The models are in the
 * same namespace, where a model of one of these names would hide the
 * type: a model named `Task` is the `Task` that a method returns.
 */
const reservedNames: ReadonlySet<string> = new Set([
  'ApiClient',
  'ApiException',
  'ApiRequest',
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

/** A type named as the SDK names one gets the suffix `Model`. */
const toTypeName = (name: string): string =>
  reservedNames.has(name) ? `${name}Model` : name

/**
 * The type name of an inline object, from where it is in the document:
 * `OrderShipTo`.
 */
export const toInlineRecordName = (stackTrail: StackTrail): string =>
  toTypeName(toInlineTypeName(stackTrail))

/**
 * The file of an inline record: one file for each, named after the
 * record, as a model has. A component of the same name has the same file,
 * and the run then fails with a message that names both schemas.
 *
 * The engine adds the suffix of generated files to the path of a model.
 * This path gets the same one.
 */
export const toInlineRecordPath = (
  name: string,
  context: GenerateContextType,
): string =>
  applyGeneratedSuffix(
    `@/${name}.cs`,
    context.settings?.generatedSuffix ?? '.generated',
  )

/** The name of the property of a key: `shipTo` is `ShipTo`. */
export const toPropertyName = (key: string): string =>
  new CsName(key).toPascal()

/** The name of the member of an enum value: `in_progress` is `InProgress`. */
export const toMemberName = (value: string): string =>
  new CsName(value).toPascal()

/**
 * The kind of a model's declaration. The router in `CsStj.ts` renders the
 * value by the same rule.
 *
 * - An object with properties is a record.
 * - A string with an `enum` is an enum.
 * - An array and an object with no properties are a class that extends a
 *   list or a dictionary: `class Tags : List<string>;`.
 * - Every other schema is an alias: `global using PetId = string;`. No
 *   class can extend a string, a number or a struct.
 */
const toIdentifierType = (
  ref: RefParts,
  context: GenerateContextType,
): CsIdentifierType => {
  const schema = context.resolveSchemaRefOnce(ref)

  switch (schema.type) {
    case 'object':
      return { type: isEmpty(schema.properties ?? {}) ? 'class' : 'record' }
    case 'array':
      return { type: 'class' }
    case 'string':
      return { type: schema.enums === undefined ? 'alias' : 'enum' }
    default:
      return { type: 'alias' }
  }
}

export const CsStjBase = toCsModelProjectionBase<EnrichmentSchema>({
  id: denoJson.name,

  // The type name, from the ref only, in Pascal case. `toModelName` names
  // a component by its `refName`, and any other target by its whole
  // pointer. A name that the SDK reads gets a suffix.
  toIdentifierName({ ref }): string {
    return toTypeName(new CsName(toModelName(ref)).toPascal())
  },

  toIdentifierType,

  // One file for each model, named after its type, at the top of the project.
  toExportPath({ ref, enrichments, variant }): string {
    return `@/${this.toIdentifierName({ ref, enrichments, variant })}.cs`
  },
})
