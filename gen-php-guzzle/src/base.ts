// No own-path export in core: toEndpointName, withVariant.
import { toEndpointName, withVariant } from '@skmtc/core'
import { applyGeneratedSuffix } from '@skmtc/core/applyGeneratedSuffix'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { OasOperation } from '@skmtc/core/oas'
import { PhpName } from '@skmtc/lang-php/PhpName'

// '@/' is the project's basePath. Every generated file of the SDK is in
// one folder below it, with the two hand-written files (`base-files/` in
// this package has a copy of each to start from). PSR-4 makes one folder
// one namespace, so the files of the SDK refer to each other with no `use`
// line.
const API_FOLDER = 'Api'

/** The class that has one method for each service: `$client->pets()`. */
export const CLIENT_NAME = 'Client'

/**
 * The file of the client. The engine adds the suffix of generated files to
 * the path of a service. This path gets the same one.
 */
export const toClientPath = (context: GenerateContextType): string =>
  applyGeneratedSuffix(
    `@/${API_FOLDER}/${CLIENT_NAME}.php`,
    context.settings?.generatedSuffix ?? '.generated',
  )

/** The hand-written class that sends each request. */
export const TRANSPORT_NAME = 'Transport'

/** The file of the hand-written transport. */
export const TRANSPORT_PATH = `@/${API_FOLDER}/${TRANSPORT_NAME}.php`

/** The property of a service that holds the transport, with no `$`. */
export const TRANSPORT_PROPERTY = 'transport'

/** The hand-written error of a response with a status that is not 2xx. */
export const API_EXCEPTION_NAME = 'ApiException'

/** The file of the hand-written error. */
export const API_EXCEPTION_PATH = `@/${API_FOLDER}/${API_EXCEPTION_NAME}.php`

/** The error of Guzzle for a request that got no response, by its full name. */
export const GUZZLE_EXCEPTION = 'GuzzleHttp\\Exception\\GuzzleException'

/** The service of an operation: its first tag. */
export const toTag = (operation: OasOperation): string =>
  operation.tags?.[0] ?? 'default'

/**
 * The class of a service: `PetsService`. The suffix keeps it apart from
 * the client and from the two hand-written classes.
 */
export const toServiceName = (operation: OasOperation): string =>
  new PhpName(`${toTag(operation)} service`).toClassName()

/** The file of a service, named after its class, as PSR-4 wants. */
export const toServicePath = (operation: OasOperation): string =>
  `@/${API_FOLDER}/${toServiceName(operation)}.php`

/** The method of the client that gives a service: `$client->pets()`. */
export const toAccessorName = (operation: OasOperation): string =>
  new PhpName(toTag(operation)).toVariableName()

/**
 * The method of an operation, from its method and path, never from
 * `operationId`: `GET /pets/{petId}` is `getApiPetsPetId`.
 */
export const toMethodName = (
  operation: OasOperation,
  variant: string,
): string =>
  new PhpName(withVariant(toEndpointName(operation), variant)).toVariableName()

/** The PHP name of a parameter of a method, with no `$`: `X-Request-Id` is `xRequestId`. */
export const toParameterName = (name: string): string =>
  new PhpName(name).toVariableName()

/** The parameter of a method that holds the body of the request, with no `$`. */
export const BODY_NAME = 'body'

/** The variable of a method that holds the decoded JSON of the response, with no `$`. */
export const DATA_NAME = 'data'

/**
 * The names that a parameter of the document cannot have: the names that
 * each method declares itself.
 */
export const RESERVED_NAMES: readonly string[] = [BODY_NAME, DATA_NAME]
