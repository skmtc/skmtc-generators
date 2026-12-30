import { type Maybe, nothing, Present } from '@skmtc/core/Nothing'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { OasOperation } from '@skmtc/core/OasOperation'
import type { OasParameter } from '@skmtc/core/OasParameter'
import { ErlangJsonType, toErlangJsonValue } from '@skmtc/gen-erlang-json'
import { ErlangParameter } from '@skmtc/lang-erlang/ErlangFunction'
import { ErlangRemoteType } from '@skmtc/lang-erlang/ErlangRemoteType'
import {
  BODY_VARIABLE,
  CLIENT_MODULE,
  CLIENT_VARIABLE,
  type OperationNames,
  OPTION_LOCATIONS,
  OPTIONS_VARIABLE,
  toPathVariable,
} from './base.ts'
import { OperationInputs } from './OperationInputs.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type ArgumentsArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  operation: OasOperation
  /** The names of the types of the function, for a schema with no name. */
  names: OperationNames
}

/**
 * The arguments of the function of an operation, each with its type:
 *
 * ```erlang
 * Client :: api_client:client(),
 * PetId :: integer(),
 * Body :: new_pet_model:t(),
 * Opts :: update_api_pets_pet_id_opts()
 * ```
 *
 * - `required`: the client, each path parameter, and the body when the
 *   operation has one. The caller gives each of them.
 * - `options`: one map with the query parameters and the headers, when
 *   the operation has one of them. It is the last argument.
 *
 * gen-erlang-json gives each type: the type of a model for a `$ref`, and
 * a type of the service for a body or an options map with no name.
 */
export class Arguments {
  required: ErlangParameter[]
  options: Maybe<ErlangParameter>

  constructor({ context, destinationPath, operation, names }: ArgumentsArgs) {
    const inputs = new OperationInputs(operation)

    const client = new ErlangParameter({
      name: CLIENT_VARIABLE,
      type: new ErlangRemoteType({ module: CLIENT_MODULE, name: 'client' }),
    })

    const path = inputs.path.map((parameter) =>
      new PathArgument({ context, destinationPath, parameter }).parameter
    )

    const body = operation.toRequestBody(({ schema }) =>
      new ErlangParameter({
        name: BODY_VARIABLE,
        type: new ErlangJsonType({
          context,
          destinationPath,
          schema: schema.origin === 'root' ? schema.resolve() : schema,
          fallbackName: names.body,
        }),
      })
    )

    // An operation with no body has no `Body`.
    this.required = [client, ...path, ...body.map((present) => [present]).valueOr([])]

    this.options = inputs.hasOptions
      ? new Present(
        new ErlangParameter({
          name: OPTIONS_VARIABLE,
          type: new ErlangJsonType({
            context,
            destinationPath,
            schema: operation.toParametersObject(OPTION_LOCATIONS),
            fallbackName: names.options,
          }),
        }),
      )
      : nothing
  }
}

type PathArgumentArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  parameter: OasParameter
}

/**
 * One path parameter as an argument of a function: `PetId :: integer()`.
 *
 * The router of gen-erlang-json renders the type in the spec, with no
 * type of its own in the module: a path parameter is a string or a number.
 */
class PathArgument {
  parameter: ErlangParameter

  constructor({ context, destinationPath, parameter }: PathArgumentArgs) {
    const name = toPathVariable(parameter.name)

    this.parameter = new ErlangParameter({
      name,
      type: toErlangJsonValue({
        context,
        destinationPath,
        schema: parameter.toSchema(),
        required: true,
        subject: name,
        depth: 0,
      }),
    })
  }
}
