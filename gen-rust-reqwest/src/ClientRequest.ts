import { List } from '@skmtc/core/List'
import type { Maybe } from '@skmtc/core/Nothing'
import type { OasOperation } from '@skmtc/core/OasOperation'
import { BODY_PARAMETER } from './base.ts'
import type { NamedParameter } from './OperationParameters.ts'
import { BodyStep, FetchStep, ParameterStep, RequestStart, SendStep } from './RequestSteps.ts'

type ClientRequestArgs = {
  operation: OasOperation
  parameters: NamedParameter[]
}

/**
 * The request of a method: what the method does with its arguments.
 *
 * ```rust
 * self.request(reqwest::Method::PUT, "/pets/{petId}")     start
 *     .path("petId", pet_id)                               parameters
 *     .query("dryRun", dry_run)
 *     .body("application/json", body)                      body
 *     .fetch()                                             read
 *     .await
 * ```
 *
 * It has four parts. To change one, change its field: `read` is what the
 * method does with the response.
 */
export class ClientRequest {
  start: RequestStart
  /** One step for each parameter of the document, in the order of the arguments, each on its own line. */
  parameters: List<ParameterStep>
  body: Maybe<BodyStep>
  /** A response with no JSON has no value to read. */
  read: FetchStep | SendStep

  constructor({ operation, parameters }: ClientRequestArgs) {
    this.start = new RequestStart(operation)

    this.parameters = new List(parameters.map((named) => new ParameterStep(named)), '')

    this.body = operation.toRequestBody(({ contentType }) =>
      new BodyStep({ contentType, name: BODY_PARAMETER })
    )

    this.read = operation
      .toSuccessSchema()
      .map(() => new FetchStep())
      .valueOrElse(() => new SendStep())
  }

  toString(): string {
    return `${this.start}${this.parameters}${this.body}
    ${this.read}
    .await`
  }
}
