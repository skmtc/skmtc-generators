import type { OasOperationProjectionConstructorArgs } from '@skmtc/core/dsl'
import type { OasOperation } from '@skmtc/core/oas'
import { ErlangFunction } from '@skmtc/lang-erlang/ErlangFunction'
import { ErlangList } from '@skmtc/lang-erlang/ErlangList'
import { toErlangOasOperationProjectionBase } from '@skmtc/lang-erlang/toErlangOasOperationProjectionBase'
import denoJson from '../deno.json' with { type: 'json' }
import {
  CLIENT_MODULE,
  PARAMETER_LOCATIONS,
  toBodyName,
  toFunctionName,
  toParamsName,
  toResponseName,
} from './base.ts'
import type { EnrichmentSchema } from './enrichments.ts'
import { OperationInputs } from './OperationInputs.ts'
import { Request } from './Request.ts'
import { ResponseDecode, ResponseDiscard } from './Response.ts'
import { SchemaType } from './SchemaType.ts'
import { Service } from './Service.ts'

const ServiceFunctionBase = toErlangOasOperationProjectionBase<
  EnrichmentSchema
>({
  id: denoJson.name,
  toIdentifierName: ({ operation, variant }) =>
    toFunctionName(operation, variant),
  // Erlang knows a function by its name and the number of its arguments.
  toIdentifierType: (operation) => ({
    type: 'function',
    typeName: `${new OperationInputs(operation).arity}`,
  }),
  toIndex: () => Service,
})

/**
 * The function of an operation: a member of the module of its service.
 *
 * ```erlang
 * -doc "Find a pet by its id.\n\nGET /pets/{petId}".
 * -spec get_api_pets_pet_id(api_client:client(), get_api_pets_pet_id_params()) ->
 *     {ok, pet_model:t()} | {error, api_client:error()}.
 * get_api_pets_pet_id(Client, Params) ->
 *     Request = #{ … },
 *     api_client:request(Client, Request, fun(Json) ->
 *         pet_model:from_json(Json)
 *     end).
 * ```
 *
 * The arguments are the client, a map with each path parameter, query
 * parameter and header, and the body. The function gives the value of
 * the response when it has a body, or `ok`, or the error.
 */
export class ServiceFunction extends ServiceFunctionBase {
  value: ErlangFunction

  constructor(args: OasOperationProjectionConstructorArgs<EnrichmentSchema>) {
    super(args)

    const { context, operation } = args
    const destinationPath = this.settings.exportPath
    const name = this.settings.identifier.name

    const inputs = new OperationInputs(operation)

    const params = inputs.hasParameters
      ? new SchemaType({
        context,
        destinationPath,
        schema: operation.toParametersObject(PARAMETER_LOCATIONS),
        fallbackName: toParamsName(name),
      })
      : undefined

    const body = operation.toRequestBody(({ schema }) =>
      new SchemaType({
        context,
        destinationPath,
        schema,
        fallbackName: toBodyName(name),
      })
    )

    const responseSchema = operation.toSuccessResponse()?.resolve().toSchema()

    const response = responseSchema === undefined
      ? new ResponseDiscard()
      : new ResponseDecode({
        context,
        destinationPath,
        schema: responseSchema,
        fallbackName: toResponseName(name),
      })

    this.value = new ErlangFunction({
      name,
      description: `${
        ErlangList.toParagraphs([
          operation.summary ?? operation.description,
          new Route(operation),
        ])
      }`,
      parameters: [
        { name: 'Client', type: `${CLIENT_MODULE}:client()` },
        params === undefined ? undefined : { name: 'Params', type: params },
        body === undefined ? undefined : { name: 'Body', type: body },
      ],
      result: response.result,
      expressions: [new Request(operation), response],
    })
  }

  override toString(): string {
    return `${this.value}`
  }
}

/** The method and the path of an operation, as the document writes them: `GET /pets/{petId}`. */
class Route {
  method: string
  path: string

  constructor(operation: OasOperation) {
    this.method = operation.method.toUpperCase()
    this.path = operation.path
  }

  toString(): string {
    return `${this.method} ${this.path}`
  }
}
