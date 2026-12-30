import { isEmpty } from '@skmtc/core/isEmpty'
import type { OasOperation } from '@skmtc/core/OasOperation'

/**
 * What the document says about an operation that decides if it gets a
 * method. A method is written only when it can do its job: an operation
 * that the client cannot send correctly gets no method, not a method that
 * sends the wrong request.
 */
export class OperationSupport {
  /** The body is JSON, or absent. A multipart upload is not. */
  hasJsonBody: boolean
  /** The response is JSON, or has no body. A binary download is not. */
  hasJsonResponse: boolean
  /** reqwest has a constant for the method. It has none for `QUERY` of OpenAPI 3.2. */
  hasKnownMethod: boolean

  constructor(operation: OasOperation) {
    this.hasJsonBody = operation.requestBody
      .map((body) => !body.resolve().toSchema().isNothing())
      .valueOr(true)

    this.hasJsonResponse = operation.toSuccessResponse()
      .map((response) => response.resolve())
      .map((response) => isEmpty(response.content) || !response.toSchema().isNothing())
      .valueOr(true)

    this.hasKnownMethod = operation.method !== 'query'
  }

  /** Whether the operation gets a method. */
  get isSupported(): boolean {
    return this.hasJsonBody && this.hasJsonResponse && this.hasKnownMethod
  }
}
