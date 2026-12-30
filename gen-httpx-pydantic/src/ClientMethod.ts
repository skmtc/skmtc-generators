import { nothing } from '@skmtc/core/Nothing'
import { OasVoid } from '@skmtc/core/OasVoid'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { OasOperation } from '@skmtc/core/OasOperation'
import type { TypeSystemValue } from '@skmtc/core/TypeSystem'
import { toPydanticType } from '@skmtc/gen-pydantic'
import {
  PyFunctionValue,
  PyParameter,
  PyParameters,
  PySnippet,
} from '@skmtc/lang-python'
import type { Flavor } from './base.ts'
import { MethodParameter } from './MethodParameter.ts'
import { OperationParameters } from './OperationParameters.ts'
import { RequestCall } from './RequestCall.ts'
import { SuccessResponses } from './SuccessResponses.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type ClientMethodArgs = {
  context: GenerateContextType
  operation: OasOperation
  destinationPath: WorkspacePath
  flavor: Flavor
}

/**
 * What a method of a resource renders after its name.
 *
 * ```python
 * def get_api_pets_pet_id(self, pet_id: int, *, verbose: bool | None = None) -> Pet:
 *     """Find a pet by its id."""
 *     return self._client.request("get", "/pets/{petId}", ...)
 * ```
 *
 * A path parameter is positional. A query parameter, a header and the
 * body are passed by name.
 *
 * The return type is the type of the first success response with a
 * body. When another success response has no body, the method can return
 * `None` for it, and the return type says so: `Pet | None`.
 */
export class ClientMethod extends PySnippet {
  parameters: PyParameters
  /** The type that a response body is parsed into. */
  responseType: TypeSystemValue
  /** `responseType`, with `| None` when a success status has no body. */
  returnType: TypeSystemValue
  request: RequestCall
  value: PyFunctionValue

  constructor(
    { context, operation, destinationPath, flavor }: ClientMethodArgs,
  ) {
    super({ context })

    const parameters = new OperationParameters(operation)

    const body = operation.toRequestBody(({ schema, requestBody }) =>
      new MethodParameter({
        context,
        destinationPath,
        name: 'body',
        schema: schema.origin === 'root' ? schema.resolve() : schema,
        required: requestBody.required,
      })
    )

    this.parameters = new PyParameters({
      positional: [
        new PyParameter({ name: 'self', type: nothing, defaultValue: nothing }),
        ...parameters.in('path').map(({ parameter, name }) =>
          new MethodParameter({
            context,
            destinationPath,
            name,
            schema: parameter.toSchema(),
            required: true,
          })
        ),
      ],
      keywordOnly: [
        ...parameters.in('query').concat(parameters.in('header')).map((
          { parameter, name },
        ) =>
          new MethodParameter({
            context,
            destinationPath,
            name,
            schema: parameter.toSchema(),
            required: parameter.required,
          })
        ),
        body,
      ],
    })

    const responses = new SuccessResponses(operation)

    this.responseType = toPydanticType({
      schema: responses.schema.valueOrElse(() => OasVoid.empty()),
      required: true,
      destinationPath,
      context,
    })

    // A JSON `null` is a body. It is valid only when the schema allows
    // it, so the type of the body does not get the `None` of an empty one.
    this.returnType = toPydanticType({
      schema: responses.schema.valueOrElse(() => OasVoid.empty()),
      required: !responses.canBeEmpty,
      destinationPath,
      context,
    })

    this.request = new RequestCall({
      context,
      operation,
      parameters,
      returns: flavor.returns,
      body,
      responseType: this.responseType,
      responses,
    })

    this.value = new PyFunctionValue({
      parameters: this.parameters,
      returnType: this.returnType,
      description: operation.summary.or(operation.description),
      statements: [this.request],
    })
  }

  override toString(): string {
    return `${this.value}`
  }
}
