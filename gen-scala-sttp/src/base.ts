// No own-path export in @skmtc/core: toEndpointName, withVariant.
import { toEndpointName, withVariant } from '@skmtc/core'
import type { OasOperation } from '@skmtc/core/oas'
import { ScalaName } from '@skmtc/lang-scala/ScalaName'

// '@/' is the project's basePath: the folder of the Scala package. Every
// generated file is in that one folder, with the hand-written
// `Client.scala` (`base-files/Client.scala` in this package is a copy to
// start from). The files of one folder are one package, and refer to each
// other with no import.

/** The file of the trait that holds one service for each tag. */
export const SERVICES_PATH = '@/Services.scala'

/** The trait that the hand-written `Client` extends: `client.pets`. */
export const SERVICES_NAME = 'Services'

/** The hand-written class that each service gets, and that makes each request. */
export const CLIENT_NAME = 'Client'

/** The name of the client in a service: the parameter of its constructor. */
export const CLIENT = 'client'

/** The name of the parameter that takes the request body. */
export const BODY = 'body'

/** The service of an operation: its first tag. */
export const toTag = (operation: OasOperation): string => operation.tags?.[0] ?? 'default'

/**
 * The members of the hand-written `Client` that a service of the same
 * name would hide.
 */
const clientMembers: ReadonlySet<string> = new Set(['baseUri', 'headers', 'request'])

/**
 * The member of `Services` that holds a service: `client.pets`. A tag
 * named as a member of the client gets the suffix `Api`:
 * `client.requestApi`.
 */
export const toAccessorName = (operation: OasOperation): string => {
  const name = new ScalaName(toTag(operation)).toTerm()

  return clientMembers.has(name) ? `${name}Api` : name
}

/**
 * The class of a service: `PetsService`. The suffix keeps it apart from a
 * model of the tag's name.
 */
export const toServiceName = (operation: OasOperation): string =>
  `${new ScalaName(toTag(operation)).toType()}Service`

/** The file of a service, which holds its class and its methods. */
export const toServicePath = (operation: OasOperation): string =>
  `@/${toServiceName(operation)}.scala`

/**
 * The method of an operation, from its method and path, never from
 * `operationId`: `GET /pets/{petId}` is `getApiPetsPetId`.
 */
export const toMethodName = (operation: OasOperation, variant: string): string =>
  new ScalaName(withVariant(toEndpointName(operation), variant)).toTerm()

/** The Scala name of a parameter of a method: `X-Request-Id` is `xRequestId`. */
export const toParameterName = (name: string): string => new ScalaName(name).toTerm()

/**
 * The names that a parameter of the document cannot have: the two names
 * that each method reads. A parameter named `client` would hide the
 * client of the service.
 */
export const RESERVED_NAMES: readonly string[] = [CLIENT, BODY]
