import { toModelName } from '@skmtc/core/refFns'
import { CsName } from '@skmtc/lang-csharp/CsName'
import { toCsModelProjectionBase } from '@skmtc/lang-csharp/toCsModelProjectionBase'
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
 * same namespace, where a model of one of these names hides the type: a
 * model named `Task` is the `Task` that a method returns. Real documents
 * have such models, so the name of one gets the suffix `Model`.
 */
const RESERVED_NAMES: ReadonlySet<string> = new Set([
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

export const CsStjBase = toCsModelProjectionBase<EnrichmentSchema>({
  id: denoJson.name,

  // The type name, from the ref only, in Pascal case. `toModelName` names
  // a component by its `refName`, and any other target by its whole
  // pointer. A name that the SDK reads gets a suffix: `TaskModel`.
  toIdentifierName({ ref }): string {
    const name = new CsName(toModelName(ref)).toPascal()

    return RESERVED_NAMES.has(name) ? `${name}Model` : name
  },

  // A model is an object with properties or a string with an `enum`:
  // `isSupported` of the entry leaves out every other component. Core
  // asks for the kind before it builds the value, so the kind cannot come
  // from the value.
  toIdentifierType(ref, context) {
    return {
      type: context.resolveSchemaRefOnce(ref).type === 'string'
        ? 'enum'
        : 'record',
    }
  },

  // One file for each model, named after its type, at the top of the project.
  toExportPath({ ref, enrichments, variant }): string {
    return `@/${this.toIdentifierName({ ref, enrichments, variant })}.cs`
  },
})
