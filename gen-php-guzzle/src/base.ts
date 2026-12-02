import type { GenerateContextType } from '@skmtc/core/generate'
import { toEndpointName } from '@skmtc/core/naming'
import type { OasOperation } from '@skmtc/core/OasOperation'
import type { OasOperationIndexProjection } from '@skmtc/core/oasOperationTypes'
import { withVariant } from '@skmtc/core/withVariant'
import { finalReadonlyClass } from '@skmtc/lang-php/createIdentifier'
import { PhpName } from '@skmtc/lang-php/PhpName'
import { toGeneratedPath } from '@skmtc/lang-php/toGeneratedPath'
import { toPhpOasOperationIndexBase } from '@skmtc/lang-php/toPhpOasOperationIndexBase'
import { toPhpOasOperationProjectionBase } from '@skmtc/lang-php/toPhpOasOperationProjectionBase'
import denoJson from '../deno.json' with { type: 'json' }
import type { EnrichmentSchema } from './enrichments.ts'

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
 * The file of the client. The engine adds the suffix of generated files to
 * the path of a service, and `toGeneratedPath` adds it to this one.
 */
export const toClientPath = (context: GenerateContextType): string =>
  toGeneratedPath(context, `@/${API_FOLDER}/${CLIENT_NAME}.php`)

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

/** The name of the class of an inline body, from the name of its method: `CreateApiPetsBody`. */
export const toBodyClassName = (methodName: string): PhpName =>
  new PhpName(methodName).with('body')

/** The name of the class of an inline response, from the name of its method: `GetApiPetsResponse`. */
export const toResponseClassName = (methodName: string): PhpName =>
  new PhpName(methodName).with('response')

/**
 * The name of the class of an inline object or enum of a parameter, from
 * the name of its method and the name of the parameter: `GetApiPetsFilter`.
 */
export const toParameterClassName = (
  methodName: string,
  parameterName: string,
): PhpName => new PhpName(methodName).with(parameterName)

/**
 * The service of an operation: what its first tag gives to the class of
 * the service, to its file, and to the method of the client that returns
 * it. An operation with no tag is in the service `default`.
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

  constructor(operation: OasOperation) {
    this.tag = operation.tags?.[0] ?? 'default'
    this.className = new PhpName(this.tag).with('service').toClassName()
    this.path = `@/${API_FOLDER}/${this.className}.php`
    this.accessor = new PhpName(this.tag).toVariableName()
  }
}

/**
 * The base of the service of a tag: the Index that holds the method of
 * each operation of the tag. `OperationService` has its name and its file.
 */
export const ServiceBase = toPhpOasOperationIndexBase<EnrichmentSchema>({
  id: GENERATOR_ID,
  toIdentifierName: ({ operation }) =>
    new OperationService(operation).className,
  toIdentifierType: () => finalReadonlyClass,
  toExportPath: ({ operation }) => new OperationService(operation).path,
})

/**
 * The base of the method of an operation, as a member of `index`.
 *
 * The method is named from the HTTP method and the path, never from
 * `operationId`: `GET /pets/{petId}` is `getApiPetsPetId`.
 *
 * It takes the Index as an argument, so this file does not import the
 * class of the service, which is built on `ServiceBase` above.
 */
export const toServiceMethodBase = (index: OasOperationIndexProjection) =>
  toPhpOasOperationProjectionBase<EnrichmentSchema>({
    id: GENERATOR_ID,
    toIdentifierName: ({ operation, variant }) =>
      new PhpName(withVariant(toEndpointName(operation), variant))
        .toVariableName(),
    toIdentifierType: () => ({ type: 'method', typeName: 'public' }),
    toIndex: () => index,
  })
