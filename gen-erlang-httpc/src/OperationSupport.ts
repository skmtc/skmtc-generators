import type { OasOperation } from '@skmtc/core/OasOperation'
import { SuccessResponse } from './OperationResponses.ts'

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
 * function. A function is written only when it can do its job: an
 * operation that the client cannot send correctly gets no function, not a
 * function that sends the wrong request.
 */
export class OperationSupport {
  /** The method is one that the client sends. */
  hasMethod: boolean
  /** The body is JSON, or absent. A multipart upload is not. */
  hasJsonBody: boolean
  /** The response is JSON, with a schema or with none, or has no body. A binary download is not. */
  hasJsonResponse: boolean
  /** Whether the operation gets a function. */
  isSupported: boolean

  constructor(operation: OasOperation) {
    const response = new SuccessResponse(operation)

    this.hasMethod = METHODS.has(operation.method)
    this.hasJsonBody = operation.requestBody
      .map((body) => !body.resolve().toSchema().isNothing())
      .valueOr(true)
    this.hasJsonResponse = !response.hasBody || response.isJson

    this.isSupported = this.hasMethod && this.hasJsonBody &&
      this.hasJsonResponse
  }
}
