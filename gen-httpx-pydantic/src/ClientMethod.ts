import { OasVoid } from '@skmtc/core'
import type {
  GenerateContextType,
  OasOperation,
  TypeSystemValue,
} from '@skmtc/core'
import { toPydanticType } from '@skmtc/gen-pydantic'
import {
  PyFunctionValue,
  PyParameter,
  PyParameters,
  PySnippet,
} from '@skmtc/lang-python'
import type { Flavor } from './base.ts'
import { BodyParameter } from './BodyParameter.ts'
import { MethodParameter } from './MethodParameter.ts'
import { OperationParameters } from './OperationParameters.ts'
import { RequestCall } from './RequestCall.ts'

type ClientMethodArgs = {
  context: GenerateContextType
  operation: OasOperation
  destinationPath: string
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
 * body are passed by name. The body is the model or a dict of its keys.
 */
export class ClientMethod extends PySnippet {
  parameters: PyParameters
  responseType: TypeSystemValue
  request: RequestCall
  value: PyFunctionValue

  constructor(
    { context, operation, destinationPath, flavor }: ClientMethodArgs,
  ) {
    super({ context })

    const parameters = new OperationParameters(operation)

    const body = operation.toRequestBody(({ schema, requestBody }) =>
      new BodyParameter({
        context,
        destinationPath,
        schema,
        required: requestBody.required === true,
      })
    )

    this.parameters = new PyParameters({
      positional: [
        new PyParameter({ name: 'self' }),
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
            required: parameter.required === true,
          })
        ),
        body,
      ],
    })

    this.responseType = toPydanticType({
      schema: operation.toSuccessResponse()?.resolve().toSchema() ??
        OasVoid.empty(),
      required: true,
      destinationPath,
      context,
    })

    this.request = new RequestCall({
      context,
      operation,
      parameters,
      returns: flavor.returns,
      hasBody: body !== undefined,
      responseType: this.responseType,
    })

    this.value = new PyFunctionValue({
      parameters: this.parameters,
      returnType: this.responseType,
      description: operation.summary ?? operation.description,
      statements: [this.request],
    })
  }

  override toString(): string {
    return `${this.value}`
  }
}
