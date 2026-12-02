import type { OasOperation } from '@skmtc/core/OasOperation'
import { JavaName } from '@skmtc/lang-java/JavaName'

// '@/' is the project's basePath: the folder of the Java package. Every
// generated file is in that one folder, with the hand-written files of
// `base-files/` in this package (copies to start from). The files of one
// folder are one Java package, and refer to each other with no import.

/** The class that gives one service for each tag: `new Api(client).pets()`. */
export const API_NAME = 'Api'

/** The file of the class that gives the services. A public type is in the file of its name. */
export const API_PATH = `@/${API_NAME}.java`

/** The doc comment of the class that gives the services. */
export const API_DESCRIPTION = 'The services of the API: one for each tag.'

/** The hand-written class that sends each request. */
export const CLIENT_TYPE = 'ApiClient'

/** The hand-written class that a method describes its request with. */
export const REQUEST_TYPE = 'ApiRequest'

/** The type that tells Jackson what to read a response into, by its full name. */
export const TYPE_REFERENCE = 'com.fasterxml.jackson.core.type.TypeReference'

/** The annotation of a method that the document marks as deprecated. */
export const DEPRECATED = 'Deprecated'

/** The media type of a body that the request does not name. */
export const JSON_MEDIA_TYPE = 'application/json'

/** The tag of an operation that has none. */
export const DEFAULT_TAG = 'default'

/** What the name of a service adds to its tag: `PetsService`. It keeps a service apart from a model. */
export const SERVICE = 'Service'

/** What the name of an inline request body adds to its method: `CreateApiPetsBody`. */
export const BODY = 'Body'

/** What the name of an inline response adds to its method: `GetApiPetsResponse`. */
export const RESPONSE = 'Response'

/** The parameter of a method that holds its request body. */
export const BODY_NAME = 'body'

/** The local variable of a method that holds its request. */
export const REQUEST_NAME = 'request'

/** The field of a service that holds the client. */
export const CLIENT_NAME = 'client'

/**
 * The names that a parameter of the document cannot have: the names that
 * each method declares or reads.
 */
export const RESERVED_NAMES: readonly string[] = [
  BODY_NAME,
  REQUEST_NAME,
  CLIENT_NAME,
]

/**
 * The service of an operation, from its first tag: each name that the
 * tag gives.
 *
 * | Field | `pet store` |
 * |---|---|
 * | `accessorName` | `petStore`, the method of `Api` that gives the service |
 * | `serviceName` | `PetStoreService`, the class |
 * | `servicePath` | `@/PetStoreService.java`, the file of the class |
 */
export class ServiceTag {
  tag: string
  accessorName: string
  serviceName: string
  servicePath: string

  constructor(operation: OasOperation) {
    this.tag = operation.tags?.[0] ?? DEFAULT_TAG
    this.accessorName = new JavaName(this.tag).toMemberName()
    this.serviceName = new JavaName(this.tag, SERVICE).toTypeName()
    this.servicePath = `@/${this.serviceName}.java`
  }
}
