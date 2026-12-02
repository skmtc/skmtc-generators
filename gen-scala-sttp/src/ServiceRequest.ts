import type { OasOperation } from '@skmtc/core/OasOperation'
import { ScalaList } from '@skmtc/lang-scala/ScalaList'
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
   * then the body, each on a line of its own. An operation with no input
   * has no step, and no line for it.
   */
  steps: ScalaList<StepLine>
  response: ResponseRead | ResponseDiscard

  constructor({ operation, parameters, response }: ServiceRequestArgs) {
    this.request = new RequestLine(operation)

    this.steps = new ScalaList([
      ...parameters.path.map((named) => new StepLine(new ParameterStep({ location: 'path', named }))),
      ...parameters.query.map((named) => new StepLine(new ParameterStep({ location: 'query', named }))),
      ...parameters.header.map((named) => new StepLine(new ParameterStep({ location: 'header', named }))),
      operation.toRequestBody(({ contentType }) => new StepLine(new BodyStep(contentType))),
    ], { separator: '' })

    this.response = response
  }

  toString(): string {
    return `${CLIENT}
  ${this.request}${this.steps}
  ${this.response}`
  }
}

/** One step of the request, on a line of its own below the line before it. */
class StepLine {
  step: ParameterStep | BodyStep

  constructor(step: ParameterStep | BodyStep) {
    this.step = step
  }

  toString(): string {
    return `
  ${this.step}`
  }
}
