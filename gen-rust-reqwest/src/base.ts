// Core has no path of its own for `toEndpointName` and `withVariant`.
import { toEndpointName, withVariant } from '@skmtc/core'
import type { OasOperation } from '@skmtc/core/oas'
import { RsName } from '@skmtc/lang-rust/RsName'

// '@/' is the project's basePath: the folder of the Rust module that holds
// the SDK. Every generated file is in that one folder, with the
// hand-written `api_client.rs` (`base-files/api_client.rs` in this package
// is a copy to start from). The files of one folder are the modules of one
// parent, and refer to each other through `super`.

/** The hand-written file that holds the client and the error. */
export const CLIENT_PATH = '@/api_client.rs'

/** The hand-written client, which each service holds. */
export const CLIENT_NAME = 'ApiClient'

/** The hand-written error, which each method returns. */
export const ERROR_NAME = 'ApiError'

/** The service of an operation: its first tag. */
export const toTag = (operation: OasOperation): string =>
  operation.tags?.[0] ?? 'default'

/**
 * The type of a service: `PetsApi`. The suffix keeps it apart from a
 * model of the tag's name.
 */
export const toServiceName = (operation: OasOperation): string =>
  `${new RsName(toTag(operation)).toPascal()}Api`

/** The file of a service, which holds its type, its methods and their parameter structs. */
export const toServicePath = (operation: OasOperation): string =>
  `@/${new RsName(toServiceName(operation)).toModuleName()}.rs`

/**
 * The method of an operation, from its method and path, never from
 * `operationId`: `GET /pets/{petId}` is `get_api_pets_pet_id`.
 */
export const toMethodName = (
  operation: OasOperation,
  variant: string,
): string =>
  new RsName(withVariant(toEndpointName(operation), variant)).toSnake()

/** A method as a reader writes it in a comment: `PetsApi::get_api_pets`. */
export const toMethodPath = (
  operation: OasOperation,
  methodName: string,
): string => `${toServiceName(operation)}::${methodName}`

/** The struct of the query parameters of a method: `GetApiPetsQuery`. */
export const toQueryName = (methodName: string): string =>
  `${new RsName(methodName).toPascal()}Query`

/** The struct of the headers of a method: `GetApiPetsHeaders`. */
export const toHeadersName = (methodName: string): string =>
  `${new RsName(methodName).toPascal()}Headers`

/**
 * The Rust name of a parameter of a method, and of a field of a
 * parameters struct: `petId` is `pet_id`, `X-Request-Id` is `x_request_id`.
 */
export const toParameterName = (name: string): string =>
  new RsName(name).toSnake()

/** The parameter of a method that takes the body of the request. */
export const BODY_PARAMETER = 'body'

/** The parameter of a method that takes the struct of its query parameters. */
export const QUERY_PARAMETER = 'query'

/** The parameter of a method that takes the struct of its headers. */
export const HEADERS_PARAMETER = 'headers'

/** The names that a path parameter cannot have: the other parameters of a method. */
export const RESERVED_NAMES: readonly string[] = [
  'self',
  BODY_PARAMETER,
  QUERY_PARAMETER,
  HEADERS_PARAMETER,
]
