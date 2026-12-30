import type { GenerateContextType } from '@skmtc/core/generate'
import { toEndpointName } from '@skmtc/core/naming'
import { Maybe } from '@skmtc/core/Nothing'
import type { OasOperation } from '@skmtc/core/OasOperation'
import { withVariant } from '@skmtc/core/withVariant'
import { CsName } from '@skmtc/lang-csharp/CsName'
import { toCsIndexBase } from '@skmtc/lang-csharp/toCsIndexBase'
import { toCsOasOperationProjectionBase } from '@skmtc/lang-csharp/toCsOasOperationProjectionBase'
import denoJson from '../deno.json' with { type: 'json' }
import type { EnrichmentSchema } from './enrichments.ts'
import type { Service } from './Service.ts'
import type { ServiceMethod } from './ServiceMethod.ts'

// '@/' is the project's basePath: the folder of the C# project. Every
// generated file is in that one folder, with the hand-written files of
// the client (`base-files/` in this package has copies to start from).
// The files of one folder are one namespace, and read each other with no
// `using`.

/** The hand-written class of the client, which is partial: a generated file adds the services. */
export const CLIENT_NAME = 'ApiClient'

/** The file of the generated part of the client: one property for each service. */
const CLIENT_SERVICES_PATH = '@/ApiClientServices.cs'


/** The hand-written class of a request, which each method makes. */
export const REQUEST_NAME = 'ApiRequest'

/** The parameter of the constructor of a service, which each method reads. */
export const CLIENT_PARAMETER = 'client'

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

/**
 * A tag, and each name that comes from it. The class of a service, its
 * file and its property of the client read the same names from here.
 */
export class OperationTag {
  /** The tag as the document writes it: `pets`. */
  name: string
  /** The property of the client that gives the service: `Pets`. */
  accessorName: string
  /**
   * The field of the client that keeps the service: `_petsService`. It is
   * named after the service, so a tag such as `httpClient` does not give
   * the name of a field of the hand-written client.
   */
  fieldName: string
  /** The class of the service: `PetsService`. */
  serviceName: string
  /** The file of the service, which holds its class and its methods. */
  servicePath: string

  constructor(name: string) {
    this.name = name
    this.accessorName = new CsName(this.name).toPascal()
    this.serviceName = `${this.accessorName}Service`
    this.fieldName = new CsName(this.serviceName).toField()
    this.servicePath = `@/${this.serviceName}.cs`
  }
}

/** The tag of an operation: its first tag. */
export const toTag = (operation: OasOperation): string => operation.tags[0] ?? 'default'

/** What says which service it is: the names that its tag gives. */
export type ServiceParams = {
  /** The class of the service: `PetsService`. */
  serviceName: string
  /** The property of the client that gives the service: `Pets`. */
  accessorName: string
  /** The field of the client that keeps the service: `_petsService`. */
  fieldName: string
}

/** The service of an operation, as the entry asks for it. */
export const toServiceParams = (operation: OasOperation): ServiceParams => {
  const { serviceName, accessorName, fieldName } = new OperationTag(toTag(operation))

  return { serviceName, accessorName, fieldName }
}

type TagDescriptionArgs = {
  context: GenerateContextType
  params: ServiceParams
}

/**
 * The description that the document gives a tag: the text of the comment
 * above the class of a service, and above its property of the client. It
 * renders nothing: the service reads `text`.
 */
export class TagDescription {
  text: Maybe<string>

  constructor({ context, params }: TagDescriptionArgs) {
    this.text = Maybe.fromUndefined(
      context.document.value.tags.find(({ name }) => new OperationTag(name).serviceName === params.serviceName),
    ).map((found) => found.description)
  }
}

/**
 * The base of a service: the class of a tag, which gets one method for
 * each of its operations.
 */
export const ServiceBase = toCsIndexBase<ServiceMethod, ServiceParams>({
  id: denoJson.name,
  toIdentifierName: ({ params }) => params.serviceName,
  toIdentifierType: () => ({ type: 'class' }),
  toExportPath: ({ params, toWorkspacePath }) => toWorkspacePath(`@/${params.serviceName}.cs`),
})

/**
 * The base of the generated part of the client: an Index that holds the
 * service of each tag.
 */
export const ClientServicesBase = toCsIndexBase<Service>({
  id: denoJson.name,
  toIdentifierName: () => CLIENT_NAME,
  toIdentifierType: () => ({ type: 'class' }),
  toExportPath: ({ toWorkspacePath }) => toWorkspacePath(CLIENT_SERVICES_PATH),
})

/**
 * The base of the method of an operation. It has no file of its own: the
 * entry inserts it into the service of its tag.
 */
export const ServiceMethodBase = toCsOasOperationProjectionBase<EnrichmentSchema>({
  id: denoJson.name,
  // The method of an operation, from its method and path, never from
  // `operationId`: `GET /pets/{petId}` is `GetApiPetsPetIdAsync`. A
  // method that returns a task has the suffix `Async`.
  toIdentifierName: ({ operation, variant }) =>
    `${
      new CsName(withVariant(toEndpointName(operation), variant)).toPascal()
    }Async`,
  toIdentifierType: () => ({ type: 'method' }),
})
