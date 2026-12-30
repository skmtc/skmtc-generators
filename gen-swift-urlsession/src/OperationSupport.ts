import { isEmpty } from '@skmtc/core/isEmpty'
import type { OasOperation } from '@skmtc/core/OasOperation'

/** The HTTP methods that the client sends. */
const METHODS: ReadonlySet<string> = new Set([
  'get',
  'post',
  'put',
  'patch',
  'delete',
])

/**
 * What the document says about an operation that decides if it gets a
 * method. A method is written only when it can do its job: an operation
 * that the client cannot send correctly gets no method, not a method that
 * sends the wrong request.
 */
export class OperationSupport {
  /** The method is one that the client sends. */
  hasMethod: boolean
  /** The body is JSON, or absent. A multipart upload is not. */
  hasJsonBody: boolean
  /** The response is JSON, or has no body. A binary download is not. */
  hasJsonResponse: boolean

  constructor(operation: OasOperation) {
    this.hasMethod = METHODS.has(operation.method)

    this.hasJsonBody = operation.requestBody
      .map((body) => !body.resolve().toSchema().isNothing())
      .valueOr(true)

    this.hasJsonResponse = operation.toSuccessResponse()
      .map((response) => response.resolve())
      .map((response) =>
        isEmpty(response.content) || !response.toSchema().isNothing()
      )
      .valueOr(true)
  }

  /** Whether the operation gets a method. */
  get isSupported(): boolean {
    return this.hasMethod && this.hasJsonBody && this.hasJsonResponse
  }
}
