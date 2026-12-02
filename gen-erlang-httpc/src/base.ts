// Core has no path of its own for these three.
import { toEndpointName, withVariant } from '@skmtc/core'
import type { OasParameterLocation } from '@skmtc/core'
import type { OasOperation } from '@skmtc/core/oas'
import { ErlangName } from '@skmtc/lang-erlang/ErlangName'

// '@/' is the project's basePath: the `src` folder of the Erlang
// application. Every generated file is in that one folder, with the
// hand-written `api_client.erl` (`base-files/api_client.erl` in this
// package is a copy to start from).

/**
 * The hand-written module that sends each request. A generated function
 * reads its types (`api_client:client()`) and calls its `request`.
 */
export const CLIENT_MODULE = 'api_client'

/** Where a parameter of a generated function can be: a cookie is not sent. */
export const PARAMETER_LOCATIONS: OasParameterLocation[] = [
  'path',
  'query',
  'header',
]

/** The service of an operation: its first tag. */
export const toTag = (operation: OasOperation): string =>
  operation.tags?.[0] ?? 'default'

/**
 * The module of a service: `pets_api`. Erlang has one space of module
 * names, so the suffix keeps the module apart from a model
 * (`pets_model`) and from a module of OTP.
 */
export const toServiceName = (operation: OasOperation): string =>
  `${new ErlangName(toTag(operation)).toAtom()}_api`

/** The file of a service. The name of the file is the name of the module. */
export const toServicePath = (operation: OasOperation): string =>
  `@/${toServiceName(operation)}.erl`

/**
 * The function of an operation, from its method and path, never from
 * `operationId`: `GET /pets/{petId}` is `get_api_pets_pet_id`.
 */
export const toFunctionName = (
  operation: OasOperation,
  variant: string,
): string =>
  new ErlangName(withVariant(toEndpointName(operation), variant)).toAtom()

/** The type of the parameters of a function: `get_api_pets_params`. */
export const toParamsName = (functionName: string): string =>
  `${functionName}_params`

/** The type of the body of a function, when the document gives it no name: `create_api_pets_body`. */
export const toBodyName = (functionName: string): string =>
  `${functionName}_body`

/** The type of the value of a function, when the document gives it no name: `get_api_pets_response`. */
export const toResponseName = (functionName: string): string =>
  `${functionName}_response`
