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
   * The response is JSON, or has no body. A binary download is not. A
   * media type with no schema says nothing about a body, so it is no body
   * too: a 204 can list one.
   */
  hasJsonResponse: boolean

  constructor(operation: OasOperation) {
    const body = operation.requestBody?.resolve()
    const response = operation.toSuccessResponse()?.resolve()

    this.hasMethod = METHODS.has(operation.method)
    this.hasJsonBody = body === undefined || body.toSchema() !== undefined

    const mediaTypes = Object.values(response?.content ?? {})

    this.hasJsonResponse = mediaTypes.every((mediaType) => mediaType.schema === undefined) ||
      response?.toSchema() !== undefined
  }

  /** Whether the operation gets a method. */
  get isSupported(): boolean {
    return this.hasMethod && this.hasJsonBody && this.hasJsonResponse
  }
}
