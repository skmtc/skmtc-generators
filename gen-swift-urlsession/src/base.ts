// No own-path export in core for toEndpointName and withVariant.
import { toEndpointName, withVariant } from '@skmtc/core'
import type { OasOperation } from '@skmtc/core/oas'
import { SwiftName } from '@skmtc/lang-swift/SwiftName'

// '@/' is the project's basePath: the folder of the Swift module. Every
// generated file is in that module, with the hand-written
// `APIClient.swift` (`base-files/APIClient.swift` in this package is a
// copy to start from). The files of one module refer to each other with
// no import.

/** The hand-written client that sends each request. */
export const CLIENT = 'APIClient'

/** The hand-written request that a method gives to the client. */
export const REQUEST = 'APIRequest'

/** The service of an operation: its first tag. */
export const toTag = (operation: OasOperation): string =>
  operation.tags?.[0] ?? 'default'

/**
 * The members of the hand-written `APIClient`, which a service of the
 * same name would declare a second time.
 */
const clientMembers: ReadonlySet<string> = new Set([
  'baseURL',
  'session',
  'headers',
  'authorized',
  'send',
  'data',
  'urlRequest',
  'encoder',
  'decoder',
])

/**
 * The property of the client that gives a service: `client.pets`. A tag
 * named as a member of the client gets the suffix `API`:
 * `client.sessionAPI`.
 */
export const toAccessorName = (operation: OasOperation): string => {
  const name = new SwiftName(toTag(operation)).toMember()

  return clientMembers.has(name) ? `${name}API` : name
}

/**
 * The type of a service: `PetsService`. The suffix keeps it apart from a
 * model of the tag's name.
 */
export const toServiceName = (operation: OasOperation): string =>
  `${new SwiftName(toTag(operation)).toType()}Service`

/** The file of a service, which holds its struct, its methods and its property of the client. */
export const toServicePath = (operation: OasOperation): string =>
  `@/${toServiceName(operation)}.swift`

/**
 * The method of an operation, from its method and path, never from
 * `operationId`: `GET /pets/{petId}` is `getApiPetsPetId`.
 */
export const toMethodName = (
  operation: OasOperation,
  variant: string,
): string =>
  new SwiftName(withVariant(toEndpointName(operation), variant)).toMember()

/** The Swift name of a parameter of a method: `X-Request-Id` is `xRequestId`. */
export const toParameterName = (name: string): string =>
  new SwiftName(name).toMember()

/** The parameter of a method that holds the request body. */
export const BODY = 'body'

/**
 * The names that a parameter of the document cannot have: the body, and
 * the property that each method reads the client from.
 */
export const RESERVED_NAMES: readonly string[] = [BODY, 'client']
