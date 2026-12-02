import { toEndpointName, withVariant } from '@skmtc/core'
import type { OasOperation } from '@skmtc/core/oas'
import { JavaName } from '@skmtc/lang-java/JavaName'

// '@/' is the project's basePath: the folder of the Java package. Every
// generated file is in that one folder, with the hand-written files of
// `base-files/` in this package (copies to start from). The files of one
// folder are one Java package, and refer to each other with no import.

/** The class that holds one service for each tag: `new Api(client).pets()`. */
export const API_NAME = 'Api'

/** The file of the class that holds the services. A public type is in the file of its name. */
export const API_PATH = `@/${API_NAME}.java`

/** The hand-written class that sends each request. */
export const CLIENT_TYPE = 'ApiClient'

/** The hand-written class that a method describes its request with. */
export const REQUEST_TYPE = 'ApiRequest'

/** The type that tells Jackson what to read a response into, by its full name. */
export const TYPE_REFERENCE = 'com.fasterxml.jackson.core.type.TypeReference'

/** The service of an operation: its first tag. */
export const toTag = (operation: OasOperation): string => operation.tags?.[0] ?? 'default'

/**
 * The method of `Api` that gives a service: `api.pets()`. A tag named as
 * a word of Java or as a method of `Object` gets a trailing underscore.
 */
export const toAccessorName = (operation: OasOperation): string =>
  new JavaName(toTag(operation)).toMemberName()

/**
 * The class of a service: `PetsService`. The suffix keeps it apart from a
 * model of the tag's name.
 */
export const toServiceName = (operation: OasOperation): string =>
  `${new JavaName(toTag(operation)).toTypeName()}Service`

/** The file of a service: the file of its name. */
export const toServicePath = (operation: OasOperation): string =>
  `@/${toServiceName(operation)}.java`

/**
 * The method of an operation, from its method and path, never from
 * `operationId`: `GET /pets/{petId}` is `getApiPetsPetId`.
 */
export const toMethodName = (operation: OasOperation, variant: string): string =>
  new JavaName(withVariant(toEndpointName(operation), variant)).toMemberName()

/** The record of the query parameters and headers of a method: `GetApiPetsOptions`. */
export const toOptionsName = (methodName: string): string =>
  `${new JavaName(methodName).toTypeName()}Options`

/** The file of an options record: the file of its name. */
export const toOptionsPath = (optionsName: string): string => `@/${optionsName}.java`

/**
 * The Java name of a parameter of a method, and of a component of an
 * options record: `pet_id` is `petId`, `X-Request-Id` is `xRequestId`.
 */
export const toParameterName = (name: string): string => new JavaName(name).toMemberName()

/** The parameter of a method that holds its request body. */
export const BODY_NAME = 'body'

/** The parameter of a method that holds its options record. */
export const OPTIONS_NAME = 'options'

/** The local variable of a method that holds its request. */
export const REQUEST_NAME = 'request'

/** The field of a service that holds the client. */
export const CLIENT_NAME = 'client'

/**
 * The names that a path parameter cannot have: the names that each method
 * declares or reads.
 */
export const RESERVED_NAMES: readonly string[] = [
  BODY_NAME,
  OPTIONS_NAME,
  REQUEST_NAME,
  CLIENT_NAME,
]
