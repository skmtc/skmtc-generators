import type { OasOperation } from '@skmtc/core/OasOperation'
import type { OasOperationProjectionConstructorArgs } from '@skmtc/core/oasOperationTypes'
import { ErlangJsonType } from '@skmtc/gen-erlang-json'
import { createModule } from '@skmtc/lang-erlang/createIdentifier'
import { ErlangDefinition } from '@skmtc/lang-erlang/ErlangDefinition'
import {
  ErlangFunction,
  ErlangParameter,
} from '@skmtc/lang-erlang/ErlangFunction'
import { ErlangList } from '@skmtc/lang-erlang/ErlangList'
import { ErlangRemoteType } from '@skmtc/lang-erlang/ErlangRemoteType'
import {
  CLIENT_MODULE,
  OperationNames,
  PARAMETER_LOCATIONS,
  Service,
  ServiceFunctionBase,
} from './base.ts'
import type { EnrichmentSchema } from './enrichments.ts'
import { OperationInputs } from './OperationInputs.ts'
import { Request } from './Request.ts'
import { ResponseDecode, ResponseDiscard } from './Response.ts'
import { ServiceModule } from './ServiceModule.ts'

/**
 * The function of an operation, in the module of its service.
 *
 * ```erlang
 * -doc "Find a pet by its id.\n\nGET /pets/{petId}".
 * -spec get_api_pets_pet_id(Client, Params) ->
 *     {ok, pet_model:t()} | {error, api_client:error()}
 * when
 *     Client :: api_client:client(),
 *     Params :: get_api_pets_pet_id_params().
 * get_api_pets_pet_id(Client, Params) ->
 *     Request = #{ … },
 *     api_client:request(Client, Request, fun pet_model:from_json/1).
 * ```
 *
 * The arguments are the client, a map with each path parameter, query
 * parameter and header, and the body. The function gives the value of
 * the response when it has a body, or `ok`, or the error.
 */
export class ServiceFunction extends ServiceFunctionBase {
  description: ErlangList
  params: ErlangJsonType | undefined
  body: ErlangJsonType | undefined
  request: Request
  response: ResponseDecode | ResponseDiscard
  function: ErlangFunction

  constructor(args: OasOperationProjectionConstructorArgs<EnrichmentSchema>) {
    super(args)

    const { context, operation } = args
    const destinationPath = this.settings.exportPath
    const name = this.settings.identifier.name
    const names = new OperationNames(name)
    const service = new Service(operation)
    const responseSchema = operation.toSuccessResponse()?.resolve().toSchema()

    this.description = ErlangList.toParagraphs([
      operation.summary ?? operation.description,
      new Route(operation),
    ])

    this.params = new OperationInputs(operation).hasParameters
      ? new ErlangJsonType({
        context,
        destinationPath,
        schema: operation.toParametersObject(PARAMETER_LOCATIONS),
        fallbackName: names.params,
      })
      : undefined

    this.body = operation.toRequestBody(({ schema }) =>
      new ErlangJsonType({
        context,
        destinationPath,
        schema,
        fallbackName: names.body,
      })
    )

    this.request = new Request(operation)

    this.response = responseSchema === undefined
      ? new ResponseDiscard()
      : new ResponseDecode({
        context,
        destinationPath,
        schema: responseSchema,
        fallbackName: names.response,
      })

    this.function = new ErlangFunction({
      name,
      description: this.description,
      parameters: [
        new ErlangParameter({
          name: 'Client',
          type: new ErlangRemoteType({ module: CLIENT_MODULE, name: 'client' }),
        }),
        this.params &&
        new ErlangParameter({ name: 'Params', type: this.params }),
        this.body && new ErlangParameter({ name: 'Body', type: this.body }),
      ],
      result: this.response.result,
      expressions: [this.request, this.response],
    })

    // The module of the service, for its `-moduledoc`. The file keeps the
    // first one that a function of the service registers.
    this.register({
      definitions: [
        new ErlangDefinition({
          context,
          identifier: createModule(service.name),
          value: new ServiceModule({ context, service }),
        }),
      ],
    })
  }

  override toString(): string {
    return `${this.function}`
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
