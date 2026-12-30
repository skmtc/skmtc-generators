import type { GenerateContextType } from '@skmtc/core/generate'
import { toEndpointName } from '@skmtc/core/naming'
import type { OasOperation } from '@skmtc/core/OasOperation'
import { withVariant } from '@skmtc/core/withVariant'
import { JavaName } from '@skmtc/lang-java/JavaName'
import { toJavaIndexBase } from '@skmtc/lang-java/toJavaIndexBase'
import { toJavaOasOperationProjectionBase } from '@skmtc/lang-java/toJavaOasOperationProjectionBase'
import invariant from 'tiny-invariant'
import denoJson from '../deno.json' with { type: 'json' }
import type { EnrichmentSchema } from './enrichments.ts'
import type { Service } from './Service.ts'
import type { ServiceMethod } from './ServiceMethod.ts'

// '@/' is the project's basePath: the folder of the Java package. Every
// generated file is in that one folder, with the hand-written files of
// `base-files/` in this package (copies to start from). The files of one
// folder are one Java package, and refer to each other with no import.

/** The class that gives one service for each tag: `new Api(client).pets()`. */
export const API_NAME = 'Api'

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

/** The parameter of a method that holds a request body that is not a model. */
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

/**
 * The parameter of a method that holds a request body that is a model,
 * from the name of the model: `Pet` is `pet`.
 */
export const toBodyParameterName = (modelName: string): string =>
  new JavaName(modelName).toMemberName()

/**
 * The service of a tag: each name that the tag gives.
 *
 * | Field | `pet store` |
 * |---|---|
 * | `accessorName` | `petStore`, the method of `Api` that gives the service |
 * | `serviceName` | `PetStoreService`, the class |
 */
export class ServiceTag {
  tag: string
  accessorName: string
  serviceName: string

  constructor(tag: string) {
    this.tag = tag
    this.accessorName = new JavaName(this.tag).toMemberName()
    this.serviceName = new JavaName(this.tag, SERVICE).toTypeName()
  }
}

/** The tag of an operation: its first tag. */
export const toTag = (operation: OasOperation): string => operation.tags[0] ?? DEFAULT_TAG

/** What says which service it is: the class that its tag gives. Two tags can give one class. */
export type ServiceParams = {
  /** The class of the service: `PetStoreService`. */
  serviceName: string
}

/** The service of an operation, as the entry asks for it. */
export const toServiceParams = (operation: OasOperation): ServiceParams => ({
  serviceName: new ServiceTag(toTag(operation)).serviceName,
})

type ToAccessorNameArgs = {
  context: GenerateContextType
  serviceName: string
}

/**
 * The accessor of a service: the one of the first tag of the document that
 * gives the service. The tags `DNSSEC` and `DNS SEC` both give
 * `DNSSECService`, and their accessors are `dnssec` and `dnsSEC`.
 */
export const toServiceAccessorName = ({ context, serviceName }: ToAccessorNameArgs): string => {
  const tag = context.document.value.operations
    .map(toTag)
    .find((tag) => new ServiceTag(tag).serviceName === serviceName)

  invariant(tag !== undefined, `No tag of the document gives the service '${serviceName}'`)

  return new ServiceTag(tag).accessorName
}

/** The base of the class that gives the services: an Index that holds the service of each tag. */
export const ApiBase = toJavaIndexBase<Service>({
  id: denoJson.name,
  toIdentifierName: () => API_NAME,
  toIdentifierType: () => ({ type: 'type' }),
  // A public type is in the file of its name, so the file gets no suffix.
  toExportPath: ({ name, toWorkspacePath }) => toWorkspacePath(`@/${name}.java`, { suffix: false }),
})

/** The base of the service of a tag: an Index, a class that holds a method for each operation. */
export const ServiceBase = toJavaIndexBase<ServiceMethod, ServiceParams>({
  id: denoJson.name,
  toIdentifierName: ({ params }) => params.serviceName,
  toIdentifierType: () => ({ type: 'type' }),
  toExportPath: ({ name, toWorkspacePath }) => toWorkspacePath(`@/${name}.java`),
})

/**
 * The base of the method of an operation. It has no file of its own: the
 * entry inserts it into the service of its tag.
 */
export const ServiceMethodBase = toJavaOasOperationProjectionBase<EnrichmentSchema>({
  id: denoJson.name,
  toIdentifierName: ({ operation, variant }) => toMethodName(operation, variant),
  toIdentifierType: () => ({ type: 'method' }),
})
