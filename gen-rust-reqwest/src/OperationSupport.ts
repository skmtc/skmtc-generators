import { isEmpty } from '@skmtc/core/isEmpty'
import type { OasOperation } from '@skmtc/core/oas'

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

  constructor(operation: OasOperation) {
    const body = operation.requestBody?.resolve()
    const response = operation.toSuccessResponse()?.resolve()

    this.hasJsonBody = body === undefined || body.toSchema() !== undefined

    this.hasJsonResponse = isEmpty(response?.content ?? {}) ||
      response?.toSchema() !== undefined
  }

  /** Whether the operation gets a method. */
  get isSupported(): boolean {
    return this.hasJsonBody && this.hasJsonResponse
  }
}
