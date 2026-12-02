import { toEndpointName } from '@skmtc/core/naming'
import type { OasOperation } from '@skmtc/core/OasOperation'
import type { OasOperationIndexProjection } from '@skmtc/core/oasOperationTypes'
import { withVariant } from '@skmtc/core/withVariant'
import { JavaName } from '@skmtc/lang-java/JavaName'
import { toJavaOasOperationIndexBase } from '@skmtc/lang-java/toJavaOasOperationIndexBase'
import { toJavaOasOperationProjectionBase } from '@skmtc/lang-java/toJavaOasOperationProjectionBase'
import denoJson from '../deno.json' with { type: 'json' }
import type { EnrichmentSchema } from './enrichments.ts'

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

/**
 * The exceptions that each method can throw, by their full names. The
 * `HttpClient` of Java throws both, and the hand-written `ApiException`
 * for a failed status is an `IOException`.
 */
export const EXCEPTIONS: readonly string[] = [
  'java.io.IOException',
  'java.lang.InterruptedException',
]

/** The annotation of a method that the document marks as deprecated. */
export const DEPRECATED = 'Deprecated'

/** The media type of a body that the request does not name. */
export const JSON_MEDIA_TYPE = 'application/json'

/** The tag of an operation that has none. */
export const DEFAULT_TAG = 'default'

/** What the name of a service adds to its tag: `PetsService`. It keeps a service apart from a model. */
export const SERVICE = 'Service'

/** The parameter of a method that holds an inline request body. */
export const BODY_NAME = 'body'

/** The local variable of a method that holds its request. */
export const REQUEST_NAME = 'request'

/** The field of a service that holds the client. */
export const CLIENT_NAME = 'client'

/** What a method returns, in its doc comment, when the response has no description. */
export const RETURN_DESCRIPTION = 'The response.'

/**
 * The names that a parameter of a method cannot have: the names that
 * each method declares or reads.
 */
export const RESERVED_NAMES: readonly string[] = [REQUEST_NAME, CLIENT_NAME]

/**
 * The method of an operation, from its method and path, never from
 * `operationId`: `GET /pets/{petId}` is `getApiPetsPetId`.
 */
export const toMethodName = (
  operation: OasOperation,
  variant: string,
): string =>
  new JavaName(withVariant(toEndpointName(operation), variant)).toMemberName()

// An inline schema of a method is a nested type of the service. Each of
// the three names ends with the role of the schema, so a parameter named
// `body` or `response` asks for another name than the body or the
// response of its method.

/** The name that an inline request body asks for: `CreateApiPetsBody`. */
export const toBodyTypeName = (methodName: string): string =>
  new JavaName(methodName, 'Body').toTypeName()

/** The name that an inline response asks for: `GetApiPetsResponse`. */
export const toResponseTypeName = (methodName: string): string =>
  new JavaName(methodName, 'Response').toTypeName()

/** The name that an inline parameter asks for: `GetApiPetsStatusParam`. */
export const toParameterTypeName = (
  methodName: string,
  parameterName: string,
): string => new JavaName(methodName, parameterName, 'Param').toTypeName()

/**
 * The parameter of a method that holds a request body that is a model,
 * from the name of the model: `Pet` is `pet`.
 */
export const toBodyParameterName = (modelName: string): string =>
  new JavaName(modelName).toMemberName()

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

/** The base of the service of a tag: an Index, a class that holds a method for each operation. */
export const ServiceBase = toJavaOasOperationIndexBase<EnrichmentSchema>({
  id: denoJson.name,
  toIdentifierName: ({ operation }) => new ServiceTag(operation).serviceName,
  toIdentifierType: () => ({ type: 'type' }),
  toExportPath: ({ operation }) => new ServiceTag(operation).servicePath,
})

/**
 * The base of the method of an operation: a member of `index`, the
 * service of its tag. The service class is an argument because its file
 * reads this one.
 */
export const toServiceMethodBase = (index: OasOperationIndexProjection) =>
  toJavaOasOperationProjectionBase<EnrichmentSchema>({
    id: denoJson.name,
    toIdentifierName: ({ operation, variant }) =>
      toMethodName(operation, variant),
    toIdentifierType: () => ({ type: 'method' }),
    toIndex: () => index,
  })
