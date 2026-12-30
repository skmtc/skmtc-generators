import type { GenerateContextType } from '@skmtc/core/generate'
import { List } from '@skmtc/core/List'
import { type Maybe, nothing, Present } from '@skmtc/core/Nothing'
import type { OasOperation } from '@skmtc/core/OasOperation'
import type { OasOperationProjectionConstructorArgs } from '@skmtc/core/oasOperationTypes'
import type { Stringable } from '@skmtc/core/Stringable'
import { createModule } from '@skmtc/lang-erlang/createIdentifier'
import { ErlangCall } from '@skmtc/lang-erlang/ErlangCall'
import { ErlangDefinition } from '@skmtc/lang-erlang/ErlangDefinition'
import {
  ErlangFunction,
  type ErlangParameter,
} from '@skmtc/lang-erlang/ErlangFunction'
import { Arguments } from './Arguments.ts'
import { OperationNames, Service, ServiceFunctionBase } from './base.ts'
import type { EnrichmentSchema } from './enrichments.ts'
import { OperationInputs } from './OperationInputs.ts'
import { Request } from './Request.ts'
import { Response } from './Response.ts'
import { ServiceModule } from './ServiceModule.ts'

/**
 * The function of an operation, in the module of its service.
 *
 * ```erlang
 * -doc "Find a pet by its id.\n\nGET /pets/{petId}".
 * -spec get_api_pets_pet_id(Client, PetId) ->
 *     {ok, pet_model:t()} | ok | {error, api_client:error()}
 * when
 *     Client :: api_client:client(),
 *     PetId :: integer().
 * get_api_pets_pet_id(Client, PetId) ->
 *     Request = #{ … },
 *     api_client:request(Client, Request, fun pet_model:from_json/1, none).
 * ```
 *
 * The arguments are the client, each path parameter, the body, and one
 * map with the query parameters and the headers. The function gives the
 * value of the response when it has a body, or `ok`, or the error.
 *
 * When the caller can leave each option out, the service also has the
 * function with one argument less: `WithoutOptions`.
 */
export class ServiceFunction extends ServiceFunctionBase {
  description: Maybe<FunctionDoc>
  arguments: Arguments
  request: Request
  response: Response
  function: ErlangFunction

  constructor(args: OasOperationProjectionConstructorArgs<EnrichmentSchema>) {
    super(args)

    const { context, operation } = args
    const destinationPath = this.settings.exportPath
    const name = this.settings.identifier.name
    const names = new OperationNames(name)
    const service = new Service(operation)

    this.description = new Present(new FunctionDoc(operation))

    this.arguments = new Arguments({
      context,
      destinationPath,
      operation,
      names,
    })

    this.request = new Request(operation)
    this.response = new Response({ context, destinationPath, operation, names })

    this.function = new ErlangFunction({
      name,
      description: this.description,
      parameters: [
        ...this.arguments.required,
        ...this.arguments.options.map((options) => [options]).valueOr([]),
      ],
      result: this.response.result,
      expressions: [this.request, this.response],
    })

    const withoutOptions = new WithoutOptions({
      context,
      inputs: new OperationInputs(operation),
      name,
      description: this.description,
      parameters: this.arguments.required,
      result: this.response.result,
    })

    // The module of the service, for its `-moduledoc`. The file keeps the
    // first one that a function of the service registers.
    this.register({
      definitions: [
        new ErlangDefinition({
          context,
          identifier: createModule(service.name),
          value: new ServiceModule({ context, service }),
          description: nothing,
        }),
        ...withoutOptions.definitions,
      ],
    })
  }

  override toString(): string {
    return `${this.function}`
  }
}

type WithoutOptionsArgs = {
  context: GenerateContextType
  inputs: OperationInputs
  /** The name of the function of the operation. */
  name: string
  description: Maybe<Stringable>
  /** Each argument of the function of the operation but its options. */
  parameters: ErlangParameter[]
  /** The type that the function of the operation gives. */
  result: Stringable
}

/**
 * The function of an operation with no options: it has each argument but
 * the last, and calls the function of the operation with no option.
 *
 * ```erlang
 * -doc "List the pets.\n\nGET /pets".
 * -spec get_api_pets(Client) ->
 *     {ok, get_api_pets_response()} | ok | {error, api_client:error()}
 * when
 *     Client :: api_client:client().
 * get_api_pets(Client) ->
 *     get_api_pets(Client, #{}).
 * ```
 */
class WithoutOptions {
  function: ErlangFunction
  /** The function as a definition of the service, when the operation has options and requires none of them. */
  definitions: ErlangDefinition[]

  constructor(
    { context, inputs, name, description, parameters, result }:
      WithoutOptionsArgs,
  ) {
    this.function = new ErlangFunction({
      name,
      description,
      parameters,
      result,
      expressions: [
        new ErlangCall({
          function: name,
          arguments: [...parameters.map((parameter) => parameter.name), '#{}'],
        }),
      ],
    })

    this.definitions = inputs.hasOptionalOptions
      ? [
        new ErlangDefinition({
          context,
          identifier: this.function.identifier,
          value: this.function,
          // The function renders its own documentation.
          description: nothing,
        }),
      ]
      : []
  }
}

/**
 * The documentation of a function: the summary of the operation, and its
 * method and path as the document writes them.
 *
 * ```
 * Find a pet by its id.
 *
 * GET /pets/{petId}
 * ```
 */
class FunctionDoc {
  paragraphs: List

  constructor(operation: OasOperation) {
    this.paragraphs = new List<Stringable>([
      operation.summary.or(operation.description),
      new Route(operation),
    ], '\n\n')
  }

  toString(): string {
    return `${this.paragraphs}`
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
