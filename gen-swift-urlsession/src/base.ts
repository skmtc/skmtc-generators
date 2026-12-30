import { toEndpointName } from '@skmtc/core/naming'
import type { OasOperation } from '@skmtc/core/OasOperation'
import { withVariant } from '@skmtc/core/withVariant'
import { toSwiftIndexBase } from '@skmtc/lang-swift/toSwiftIndexBase'
import { toSwiftOasOperationProjectionBase } from '@skmtc/lang-swift/toSwiftOasOperationProjectionBase'
import denoJson from '../deno.json' with { type: 'json' }
import type { EnrichmentSchema } from './enrichments.ts'
import type { ServiceMethod } from './ServiceMethod.ts'
import { SwiftName } from '@skmtc/lang-swift/SwiftName'

// '@/' is the project's basePath: the folder of the Swift module. Every
// generated file is in that module, with the hand-written
// `APIClient.swift` (`base-files/APIClient.swift` in this package is a
// copy to start from). The files of one module refer to each other with
// no import.

// The names of `APIClient.swift` that the generated code writes. A clone
// with another client changes them here.

/** The hand-written client that sends each request. */
export const CLIENT = 'APIClient'

/** The hand-written error that the client throws for a status outside 200 to 299. */
export const ERROR = 'APIError'

/** The hand-written request that a method gives to the client. */
export const REQUEST = 'APIRequest'

/** The label of the HTTP method in the initializer of the request. */
export const METHOD_LABEL = 'method'

/** The label of the path in the initializer of the request. */
export const PATH_LABEL = 'path'

/** The function of the client that sends a request and reads the response. */
export const SEND = 'send'

/** The function of the request that sets the body, and the parameter of a method that holds it. */
export const BODY = 'body'

/** The label of the media type in the function that sets the body. */
export const CONTENT_TYPE_LABEL = 'contentType'

/** The media type that the function that sets the body has as its default. */
export const JSON_CONTENT_TYPE = 'application/json'

/** The property of a service that holds the client, and its label in the initializer of the service. */
export const CLIENT_PROPERTY = 'client'

/** The client inside its own extension. */
export const SELF = 'self'

/** What a service inherits from. */
export const SERVICE_PROTOCOLS = ['Sendable']

/** The message of the attribute above a deprecated method. */
export const DEPRECATED_MESSAGE = 'Deprecated in the API document.'

/** The part of a type name for an inline body: `CreateApiPetsBody`. */
export const BODY_TYPE = 'Body'

/** The part of a type name for an inline error response: `GetApiPetsError`. */
export const ERROR_TYPE = 'Error'

/** The part of a type name for an inline response: `GetApiPetsResponse`. */
export const RESPONSE_TYPE = 'Response'

/** The service of an operation: its first tag. */
export const toTag = (operation: OasOperation): string =>
  operation.tags[0] ?? 'default'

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
const toAccessorName = (tag: string): string => {
  const name = new SwiftName(tag).toMember()

  return clientMembers.has(name) ? `${name}API` : name
}

/**
 * The type of a service: `PetsService`. The suffix keeps it apart from a
 * model of the tag's name. A tag that ends in `Service` gets the suffix
 * too (`EvaluationServiceService`): real documents have a model with the
 * name of such a tag, and one name for both fails the run.
 */
export const toServiceName = (tag: string): string => `${new SwiftName(tag).toType()}Service`

/** What says which service it is: the names that its tag gives. */
export type ServiceParams = {
  /** The type of the service: `PetsService`. */
  serviceName: string
  /** The property of the client that gives the service: `pets`. */
  accessorName: string
}

/** The service of an operation, as the entry asks for it. */
export const toServiceParams = (operation: OasOperation): ServiceParams => {
  const tag = toTag(operation)

  return { serviceName: toServiceName(tag), accessorName: toAccessorName(tag) }
}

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

/**
 * The name of a type that an inline schema of a method needs, from the
 * name of the method and the part that the schema is: `getApiPets` and
 * `status` give `GetApiPetsStatus`.
 *
 * The parser makes each inline object, union and enum of two values or
 * more a component, with a name of its own (`CreateApiPetsBody`,
 * `GetApiPetsStatusParam`), so the schema of a method has a `$ref` to
 * it. Only an enum of one value, alone or as the items of an array,
 * still needs a type that gen-swift-codable declares under this name.
 */
const toInlineTypeName = (methodName: string, part: string): string =>
  new SwiftName(`${methodName} ${part}`).toType()

/** The type of an inline response of a method: `GetApiPetsResponse`. */
export const toResponseTypeName = (methodName: string): string =>
  toInlineTypeName(methodName, RESPONSE_TYPE)

/**
 * The type of an inline error response of a method: `GetApiPetsError`.
 * The comment of a method names only an error response that is a
 * `$ref`, so no type of this name is declared. `SwiftCodableType` takes
 * a name for each schema, so the comment gives it this one.
 */
export const toErrorTypeName = (methodName: string): string =>
  toInlineTypeName(methodName, ERROR_TYPE)

/**
 * Whether a status of the document is one of an error response: `4XX`,
 * `404`, `5XX`, `500` or `default`.
 */
export const isErrorStatus = (status: string): boolean =>
  status === 'default' || /^[45]/.test(status)

/** The type of an inline body of a method: `CreateApiPetsBody`. */
export const toBodyTypeName = (methodName: string): string =>
  toInlineTypeName(methodName, BODY_TYPE)

/**
 * The type of an inline parameter of a method, from the Swift name of
 * the parameter: `GetApiPetsStatus`.
 */
export const toParameterTypeName = (
  methodName: string,
  parameterName: string,
): string => toInlineTypeName(methodName, parameterName)

/**
 * The names that a parameter of the document cannot have: the body, the
 * property that each method reads the client from, and the two names
 * that give a parameter the type name of the body or of the response.
 * The parser gives an inline body or response that name, so a parameter
 * named `response` with an enum of one value would declare it a second
 * time.
 */
export const RESERVED_NAMES: readonly string[] = [
  BODY,
  CLIENT_PROPERTY,
  toParameterName(BODY_TYPE),
  toParameterName(RESPONSE_TYPE),
]

// The Index of the methods of one tag. Its params say which tag.
export const ServiceBase = toSwiftIndexBase<ServiceMethod, ServiceParams>({
  id: denoJson.name,
  toIdentifierName: ({ params }) => params.serviceName,
  toIdentifierType: () => ({ type: 'struct' }),
  toExportPath: ({ params, toWorkspacePath }) => toWorkspacePath(`@/${params.serviceName}.swift`),
})

/** The base of the method of an operation. It has no file of its own: the entry inserts it into its service. */
export const ServiceMethodBase = toSwiftOasOperationProjectionBase<EnrichmentSchema>({
  id: denoJson.name,
  toIdentifierName: ({ operation, variant }) => toMethodName(operation, variant),
  toIdentifierType: () => ({ type: 'func' }),
})
