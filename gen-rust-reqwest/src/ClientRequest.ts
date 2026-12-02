import type { OasOperation } from '@skmtc/core/OasOperation'
import { RsAwait, RsChain } from '@skmtc/lang-rust/RsChain'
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
  /** One step for each parameter of the document, in the order of the arguments. */
  parameters: ParameterStep[]
  body: BodyStep | undefined
  /** A response with no JSON has no value to read. */
  read: FetchStep | SendStep
  /** The four parts as one chain of calls, with one call on each line. */
  chain: RsChain

  constructor({ operation, parameters }: ClientRequestArgs) {
    this.start = new RequestStart(operation)

    this.parameters = parameters.map((named) => new ParameterStep(named))

    this.body = operation.toRequestBody(({ contentType }) =>
      new BodyStep({ contentType, name: BODY_PARAMETER })
    )

    this.read = operation.toSuccessResponse()?.resolve().toSchema() === undefined
      ? new SendStep()
      : new FetchStep()

    this.chain = new RsChain({
      receiver: this.start,
      links: [...this.parameters, this.body, this.read, new RsAwait()],
    })
  }

  toString(): string {
    return `${this.chain}`
  }
}
