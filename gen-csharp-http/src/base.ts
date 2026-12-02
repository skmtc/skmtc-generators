// No own-path export in core: toEndpointName, withVariant.
import { toEndpointName, withVariant } from '@skmtc/core'
import { applyGeneratedSuffix } from '@skmtc/core/applyGeneratedSuffix'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { OasOperation } from '@skmtc/core/oas'
import { CsName } from '@skmtc/lang-csharp/CsName'

// '@/' is the project's basePath: the folder of the C# project. Every
// generated file is in that one folder, with the hand-written files of
// the client (`base-files/` in this package has copies to start from).
// The files of one folder are one namespace, and read each other with no
// `using`.

/** The hand-written class of the client, which is partial: a generated file adds the services. */
export const CLIENT_NAME = 'ApiClient'

/** The hand-written class of a request, which each method makes. */
export const REQUEST_NAME = 'ApiRequest'

/** The parameter of the constructor of a service, which each method reads. */
export const CLIENT_PARAMETER = 'client'

/**
 * The file of the generated part of the client: one property for each
 * service. It gets the suffix of generated files, as the file of a
 * service does.
 */
export const toClientServicesPath = (context: GenerateContextType): string =>
  applyGeneratedSuffix(
    `@/${CLIENT_NAME}Services.cs`,
    context.settings?.generatedSuffix ?? '.generated',
  )

/** The service of an operation: its first tag. */
export const toTag = (operation: OasOperation): string =>
  operation.tags?.[0] ?? 'default'

/** The name of the tag of an operation in Pascal case: `Pets`. */
const toTagName = (operation: OasOperation): string =>
  new CsName(toTag(operation)).toPascal()

/**
 * The names that a property of the client cannot have: the client itself,
 * its hand-written method, and the members of every C# object.
 */
const clientMembers: ReadonlySet<string> = new Set([
  CLIENT_NAME,
  'SendAsync',
  'Equals',
  'GetHashCode',
  'GetType',
  'MemberwiseClone',
  'ToString',
])

/**
 * The property of the client that gives a service: `client.Pets`. A tag
 * named as a member of the client gets the suffix `Api`:
 * `client.ToStringApi`.
 */
export const toAccessorName = (operation: OasOperation): string => {
  const name = toTagName(operation)

  return clientMembers.has(name) ? `${name}Api` : name
}

/**
 * The class of a service: `PetsService`. The suffix keeps it apart from
 * a model of the tag's name.
 */
export const toServiceName = (operation: OasOperation): string =>
  `${toTagName(operation)}Service`

/** The file of a service, which holds its class and its methods. */
export const toServicePath = (operation: OasOperation): string =>
  `@/${toServiceName(operation)}.cs`

/**
 * The method of an operation, from its method and path, never from
 * `operationId`: `GET /pets/{petId}` is `GetApiPetsPetIdAsync`. A method
 * that returns a task has the suffix `Async`.
 */
export const toMethodName = (
  operation: OasOperation,
  variant: string,
): string =>
  `${
    new CsName(withVariant(toEndpointName(operation), variant)).toPascal()
  }Async`

/** The C# name of a parameter of a method: `X-Request-Id` is `xRequestId`. */
export const toParameterName = (name: string): string =>
  new CsName(name).toCamel()

/** The parameter of the request body. */
export const BODY_PARAMETER = 'body'

/** The parameter that stops a request, which each method takes last. */
export const CANCELLATION_PARAMETER = 'cancellationToken'

/** The local variable of the request. */
export const REQUEST_VARIABLE = 'request'

/**
 * The names that a parameter of the document cannot have: the names that
 * each method declares or reads.
 */
export const RESERVED_NAMES: readonly string[] = [
  CLIENT_PARAMETER,
  BODY_PARAMETER,
  CANCELLATION_PARAMETER,
  REQUEST_VARIABLE,
]
