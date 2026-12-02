import { toEndpointName } from '@skmtc/core/naming'
import type { OasOperation } from '@skmtc/core/OasOperation'
import type { OasParameterLocation } from '@skmtc/core/OasParameterTypes'
import { withVariant } from '@skmtc/core/withVariant'
import { ErlangName } from '@skmtc/lang-erlang/ErlangName'
import { toErlangOasOperationProjectionBase } from '@skmtc/lang-erlang/toErlangOasOperationProjectionBase'
import denoJson from '../deno.json' with { type: 'json' }
import type { EnrichmentSchema } from './enrichments.ts'
import { OperationInputs } from './OperationInputs.ts'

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

/**
 * The service of an operation: the module of its first tag.
 *
 * Erlang has one space of module names, so the suffix `_api` keeps the
 * module apart from a model (`pets_model`) and from a module of OTP.
 */
export class Service {
  /** The tag, as the document writes it. An operation with no tag is in `default`. */
  tag: string
  /** The module: `pets_api`. */
  name: string
  /** The file of the module. The name of the file is the name of the module. */
  path: string

  constructor(operation: OasOperation) {
    this.tag = operation.tags?.[0] ?? 'default'
    this.name = `${new ErlangName(this.tag).toAtom()}_api`
    this.path = `@/${this.name}.erl`
  }
}

/**
 * The names of the types of a function, when the document gives the
 * schema none: `get_api_pets_params`, `create_api_pets_body`,
 * `get_api_pets_response`.
 */
export class OperationNames {
  params: string
  body: string
  response: string

  constructor(functionName: string) {
    this.params = `${functionName}_params`
    this.body = `${functionName}_body`
    this.response = `${functionName}_response`
  }
}

export const ServiceFunctionBase = toErlangOasOperationProjectionBase<
  EnrichmentSchema
>({
  id: denoJson.name,

  // The function of an operation, from its method and path, never from
  // `operationId`: `GET /pets/{petId}` is `get_api_pets_pet_id`.
  toIdentifierName: ({ operation, variant }) =>
    new ErlangName(withVariant(toEndpointName(operation), variant)).toAtom(),

  // Erlang knows a function by its name and the number of its arguments.
  toIdentifierType: (operation) => ({
    type: 'function',
    typeName: `${new OperationInputs(operation).arity}`,
  }),

  // Each function of a service is in the file of that service.
  toExportPath: ({ operation }) => new Service(operation).path,
})
