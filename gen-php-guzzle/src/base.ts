import { toEndpointName } from '@skmtc/core/naming'
import type { OasOperation } from '@skmtc/core/OasOperation'
import { withVariant } from '@skmtc/core/withVariant'
import { finalReadonlyClass } from '@skmtc/lang-php/createIdentifier'
import { PhpName } from '@skmtc/lang-php/PhpName'
import { toPhpIndexBase } from '@skmtc/lang-php/toPhpIndexBase'
import { toPhpOasOperationProjectionBase } from '@skmtc/lang-php/toPhpOasOperationProjectionBase'
import denoJson from '../deno.json' with { type: 'json' }
import type { EnrichmentSchema } from './enrichments.ts'
import type { Service } from './Service.ts'
import type { ServiceMethod } from './ServiceMethod.ts'

/** The id of this generator: the `name` in its `deno.json`. */
export const GENERATOR_ID = denoJson.name

// '@/' is the project's basePath. Every generated file of the SDK is in
// one folder below it, with the two hand-written files (`base-files/` in
// this package has a copy of each to start from). PSR-4 makes one folder
// one namespace, so the files of the SDK refer to each other with no `use`
// line.
const API_FOLDER = 'Api'

/** The class that has one method for each service: `$client->pets()`. */
export const CLIENT_NAME = 'Client'


/**
 * The hand-written class that sends each request. Its name starts with
 * `Api`, as the error does, so a model of the document is not likely to
 * have it.
 */
export const TRANSPORT_NAME = 'ApiTransport'

/** The file of the hand-written transport. */
export const TRANSPORT_PATH = `@/${API_FOLDER}/${TRANSPORT_NAME}.php`

/** The property of a service that holds the transport, with no `$`. */
export const TRANSPORT_PROPERTY = 'transport'

/** The method of the transport that sends a request. */
export const REQUEST_METHOD = 'request'

/** The static method of the transport that writes values into a path. */
export const EXPAND_PATH_METHOD = 'expandPath'

/** The parameters of {@link REQUEST_METHOD}, which each call names. */
export const REQUEST_ARGUMENTS = {
  method: 'method',
  path: 'path',
  query: 'query',
  headers: 'headers',
  body: 'body',
  contentType: 'contentType',
} as const

/** The hand-written error of a response with a status that is not 2xx. */
export const API_EXCEPTION_NAME = 'ApiException'

/** The file of the hand-written error. */
export const API_EXCEPTION_PATH = `@/${API_FOLDER}/${API_EXCEPTION_NAME}.php`

/** The error of Guzzle for a request that got no response, by its full name. */
export const GUZZLE_EXCEPTION = 'GuzzleHttp\\Exception\\GuzzleException'

/** The error of PHP for a body that is not JSON, by its full name. */
export const JSON_EXCEPTION = 'JsonException'

/** The parameter of a method that holds the body of the request, with no `$`. */
export const BODY_NAME = 'body'

/** The variable of a method that holds the decoded JSON of the response, with no `$`. */
export const DATA_NAME = 'data'

/**
 * The names that a parameter of the document cannot have: the names that
 * each method declares itself.
 */
export const RESERVED_NAMES: readonly string[] = [BODY_NAME, DATA_NAME]

/**
 * The service of a tag: what the tag gives to the class of the service,
 * to its file, and to the method of the client that returns it.
 *
 * The suffix `Service` keeps the class apart from the client and from the
 * two hand-written classes.
 */
export class OperationService {
  tag: string
  /** The class: `PetsService`. */
  className: string
  /** The file, named after the class, as PSR-4 wants. */
  path: string
  /** The method of the client: `$client->pets()`. */
  accessor: string

  constructor(tag: string) {
    this.tag = tag
    this.className = new PhpName(this.tag).with('service').toClassName()
    this.path = `@/${API_FOLDER}/${this.className}.php`
    this.accessor = new PhpName(this.tag).toVariableName()
  }
}

/** The tag of an operation: its first tag. An operation with no tag is in the service `default`. */
export const toTag = (operation: OasOperation): string => operation.tags[0] ?? 'default'

/** What says which service it is: the names that its tag gives. */
export type ServiceParams = {
  /** The class: `PetsService`. */
  className: string
  /** The method of the client: `$client->pets()`. */
  accessor: string
}

/** The service of an operation, as the entry asks for it. */
export const toServiceParams = (operation: OasOperation): ServiceParams => {
  const { className, accessor } = new OperationService(toTag(operation))

  return { className, accessor }
}

/**
 * The base of the service of a tag: the Index that holds the method of
 * each operation of the tag. `OperationService` has its name and its file.
 */
export const ServiceBase = toPhpIndexBase<ServiceMethod, ServiceParams>({
  id: GENERATOR_ID,
  toIdentifierName: ({ params }) => params.className,
  toIdentifierType: () => finalReadonlyClass,
  toExportPath: ({ params, toWorkspacePath }) =>
    toWorkspacePath(`@/${API_FOLDER}/${params.className}.php`),
})

/** The base of the client: the Index that holds the service of each tag. */
export const ClientBase = toPhpIndexBase<Service>({
  id: GENERATOR_ID,
  toIdentifierName: () => CLIENT_NAME,
  toIdentifierType: () => finalReadonlyClass,
  toExportPath: ({ toWorkspacePath }) => toWorkspacePath(`@/${API_FOLDER}/${CLIENT_NAME}.php`),
})

/**
 * The base of the method of an operation. It has no file of its own: the
 * entry inserts it into the service of its tag.
 *
 * The method is named from the HTTP method and the path, never from
 * `operationId`: `GET /pets/{petId}` is `getApiPetsPetId`.
 */
export const ServiceMethodBase = toPhpOasOperationProjectionBase<EnrichmentSchema>({
  id: GENERATOR_ID,
  toIdentifierName: ({ operation, variant }) =>
    new PhpName(withVariant(toEndpointName(operation), variant))
      .toVariableName(),
  toIdentifierType: () => ({ type: 'method', typeName: 'public' }),
})
