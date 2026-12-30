import { isEmpty } from '@skmtc/core/isEmpty'
import type { OasOperation } from '@skmtc/core/OasOperation'
import type { OasSchema } from '@skmtc/core/OasSchema'
import { RubyPathTemplate } from '@skmtc/lang-ruby/RubyPathTemplate'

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
  /**
   * The schema of each parameter, and of its items for an array. None
   * can be an object: the form of an object in a path, a query or a
   * header depends on its `style`, which the client does not write.
   */
  parameterSchemas: OasSchema[]

  constructor(operation: OasOperation) {

    const pathNames = new Set(
      operation.toParams(['path']).map(({ name }) => name),
    )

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

    this.hasDeclaredPath = new RubyPathTemplate({ path: operation.path })
      .placeholders.every((name) => pathNames.has(name))

    this.parameterSchemas = operation
      .toParams(['path', 'query', 'header'])
      .map((parameter) => parameter.toSchema().resolve())
  }

  /** Whether the operation gets a method. */
  get isSupported(): boolean {
    return this.hasMethod && this.hasJsonBody && this.hasJsonResponse &&
      this.hasDeclaredPath &&
      this.parameterSchemas
        .map((schema) =>
          schema.type === 'array' ? schema.items.resolve() : schema
        )
        .every((schema) => schema.type !== 'object')
  }
}
