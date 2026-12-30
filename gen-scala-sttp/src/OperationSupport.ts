import type { OasOperation } from '@skmtc/core/OasOperation'

/** The HTTP methods that the client sends. */
const METHODS: ReadonlySet<string> = new Set(['get', 'post', 'put', 'patch', 'delete'])

/**
 * What the document says about an operation that decides if it gets a
 * method. The hand-written client sends JSON and reads JSON, so an
 * operation with another kind of body or of response gets no method. The
 * manifest lists it as `notSupported`.
 */
export class OperationSupport {
  /** The method is one that the client sends. */
  hasMethod: boolean
  /** The body is JSON, or absent. A multipart upload is not. */
  hasJsonBody: boolean
  /**
   * The response is JSON, or has no body. A binary download is not, even
   * with no schema. A JSON media type with no schema is no body: a 204 can
   * list one.
   */
  hasJsonResponse: boolean

  constructor(operation: OasOperation) {
    this.hasMethod = METHODS.has(operation.method)
    this.hasJsonBody = operation.requestBody.isNothing() ||
      !operation.toRequestBodySchema().isNothing()

    const mediaTypes = operation
      .toSuccessResponse()
      .map((response) => Object.keys(response.resolve().content))
      .valueOr([])

    this.hasJsonResponse = !operation.toSuccessSchema().isNothing() ||
      mediaTypes.every((mediaType) => /json/i.test(mediaType))
  }

  /** Whether the operation gets a method. */
  get isSupported(): boolean {
    return this.hasMethod && this.hasJsonBody && this.hasJsonResponse
  }
}
