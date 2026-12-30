import { isEmpty } from '@skmtc/core/isEmpty'
import type { OasOperation } from '@skmtc/core/OasOperation'
import { JavaPathTemplate } from '@skmtc/lang-java/JavaPathTemplate'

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
  /**
   * Each `{name}` of the path is a parameter of the operation. A method
   * has no value for a name that the operation does not declare.
   */
  hasDeclaredPath: boolean

  constructor(operation: OasOperation) {
    const hasResponseBody = operation
      .toSuccessResponse()
      .map((response) => !isEmpty(response.resolve().content))
      .valueOr(false)

    const pathNames = new Set(
      operation.toParams(['path']).map(({ name }) => name),
    )

    this.hasMethod = METHODS.has(operation.method)
    this.hasJsonBody = operation.requestBody.isNothing() ||
      !operation.toRequestBodySchema().isNothing()

    this.hasJsonResponse = !hasResponseBody ||
      !operation.toSuccessSchema().isNothing()

    this.hasDeclaredPath = new JavaPathTemplate(operation.path).placeholders
      .every((name) => pathNames.has(name))
  }

  /** Whether the operation gets a method. */
  get isSupported(): boolean {
    return this.hasMethod && this.hasJsonBody && this.hasJsonResponse &&
      this.hasDeclaredPath
  }
}
