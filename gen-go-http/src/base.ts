import { toEndpointName } from '@skmtc/core/naming'
import { withVariant } from '@skmtc/core/withVariant'
import type { OasOperation } from '@skmtc/core/OasOperation'
import { GoName, toGoParamsProjectionBase } from '@skmtc/lang-go'
import denoJson from '../deno.json' with { type: 'json' }
import type { OperationParameters } from './OperationParameters.ts'

// '@/' is the project's basePath: the folder of the Go package. Every
// generated file is in that one folder, with the hand-written
// `client.go` (`base-files/client.go` in this package is a copy to start
// from). The files of one folder are one Go package, and refer to each
// other with no import.

/** The file of the struct that holds one service for each tag. */
export const SERVICES_PATH = '@/services.go'

/** The struct that the hand-written `Client` embeds: `client.Pets`. */
export const SERVICES_NAME = 'Services'

/** The hand-written type that each service is declared from. */
export const SERVICE_BASE = 'service'

/** The service of an operation: its first tag. */
export const toTag = (operation: OasOperation): string => operation.tags[0] ?? 'default'

/** The exported name of a tag: `Pets`. */
export const toTagName = (tag: string): string => new GoName(tag).toExported()

/** What says which service it is: the exported name of its tag. */
export type ServiceParams = {
  /** The exported name of the tag: `Pets`. */
  name: string
}

/** The service of an operation, as the entry asks for it. */
export const toServiceParams = (operation: OasOperation): ServiceParams => ({
  name: toTagName(toTag(operation)),
})

/**
 * The members of the hand-written `Client` that a field of `Services`
 * would hide, or that would hide it: the embedded struct and the three
 * methods.
 */
const clientMembers: ReadonlySet<string> = new Set([
  'BaseURL',
  'Do',
  'NewRequest',
  'Services',
])

/**
 * The field of `Services` that holds a service: `client.Pets`. A tag
 * named as a member of the client gets the suffix `API`:
 * `client.ServicesAPI`.
 */
export const toAccessorName = (name: string): string =>
  clientMembers.has(name) ? `${name}API` : name

/**
 * The type of a service: `PetsService`. The suffix keeps it apart from a
 * model of the tag's name.
 */
export const toServiceName = (name: string): string => `${name}Service`

/** The file of a service, which holds its type, its methods and their options. */
export const toServicePath = (name: string): string =>
  `@/${new GoName(toServiceName(name)).toFileName()}.go`

/**
 * The method of an operation, from its method and path, never from
 * `operationId`: `GET /pets/{petId}` is `GetAPIPetsPetID`.
 */
export const toMethodName = (operation: OasOperation, variant: string): string =>
  new GoName(withVariant(toEndpointName(operation), variant)).toExported()

/** The struct of the query parameters and headers of a method: `GetAPIPetsOptions`. */
export const toOptionsName = (methodName: string): string => `${methodName}Options`

/** What says which options struct it is. */
export type RequestOptionsParams = {
  /** The service of the method. */
  service: ServiceParams
  /** The name of the method in the run: `GetAPIPets`. */
  methodName: string
  parameters: OperationParameters
}

/** The base of the options struct of a method, in the file of its service. */
export const RequestOptionsBase = toGoParamsProjectionBase<RequestOptionsParams>({
  id: denoJson.name,
  toIdentifierName: ({ params }) => toOptionsName(params.methodName),
  toIdentifierType: () => ({ type: 'type' }),
  toExportPath: ({ params, toWorkspacePath }) =>
    toWorkspacePath(toServicePath(params.service.name)),
})

/** The Go name of a parameter of a method: `petId` is `petID`. */
export const toParameterName = (name: string): string => new GoName(name).toUnexported()

/** The exported name of a field of an options struct: `X-Request-Id` is `XRequestID`. */
export const toOptionName = (name: string): string => new GoName(name).toExported()

/**
 * The names that a path parameter cannot have: the names that each
 * method declares, and the packages and the hand-written functions that a
 * method can read. A parameter named `json` would hide the package of
 * `json.RawMessage`.
 */
export const RESERVED_NAMES: readonly string[] = [
  's',
  'ctx',
  'body',
  'opts',
  'u',
  'req',
  'resp',
  'err',
  'result',
  'context',
  'json',
  'time',
  'addOptions',
  'expandPath',
  'requiredBody',
  'setHeader',
  'withContentType',
]
