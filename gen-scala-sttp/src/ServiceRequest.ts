import type { OasOperation } from '@skmtc/core/OasOperation'
import { ScalaChain } from '@skmtc/lang-scala/ScalaChain'
import type { ScalaListItem } from '@skmtc/lang-scala/ScalaList'
import { CLIENT } from './base.ts'
import type { OperationParameters } from './OperationParameters.ts'
import { BodyStep, ParameterStep, RequestLine } from './RequestSteps.ts'
import type { ResponseDiscard, ResponseRead } from './ResponseSteps.ts'

type ServiceRequestArgs = {
  operation: OasOperation
  /** The inputs of the operation, with the Scala name of each. */
  parameters: OperationParameters
  response: ResponseRead | ResponseDiscard
}

/**
 * The body of a method: the request that the hand-written client makes.
 *
 * ```scala
 * client
 *   .request(Method.GET, "/pets/{petId}")     the request line
 *   .path("petId", petId)                     a step for each input
 *   .as[Pet]                                  the read of the response
 * ```
 *
 * A new kind of input is a new step class, and one line in `steps`.
 */
export class ServiceRequest {
  request: RequestLine
  /**
   * One step for each path parameter, query parameter and header, and
   * then the body. An operation with no body has an absent last item.
   */
  steps: ScalaListItem<ParameterStep | BodyStep>[]
  response: ResponseRead | ResponseDiscard
  // The calls on the client, one on each line: the language layer writes a chain.
  value: ScalaChain

  constructor({ operation, parameters, response }: ServiceRequestArgs) {
    this.request = new RequestLine(operation)

    this.steps = [
      ...parameters.path.map((named) => new ParameterStep({ location: 'path', named })),
      ...parameters.query.map((named) => new ParameterStep({ location: 'query', named })),
      ...parameters.header.map((named) => new ParameterStep({ location: 'header', named })),
      operation.toRequestBody(({ contentType }) => new BodyStep(contentType)),
    ]

    this.response = response

    this.value = new ScalaChain({
      receiver: CLIENT,
      calls: [this.request, ...this.steps, this.response],
    })
  }

  toString(): string {
    return `${this.value}`
  }
}
