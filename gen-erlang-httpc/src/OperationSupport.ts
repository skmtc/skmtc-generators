import { isEmpty } from '@skmtc/core/isEmpty'
import type { OasOperation, OasParameter } from '@skmtc/core/oas'
import { PARAMETER_LOCATIONS } from './base.ts'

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
  /** The response is JSON, or has no body. A binary download is not. */
  hasJsonResponse: boolean
  /**
   * No parameter is an object, or an array of objects. The form of an
   * object in a path, a query or a header depends on its `style`, which
   * the client does not write.
   */
  hasPlainParameters: boolean

  constructor(operation: OasOperation) {
    const body = operation.requestBody?.resolve()
    const response = operation.toSuccessResponse()?.resolve()

    this.hasMethod = METHODS.has(operation.method)
    this.hasJsonBody = body === undefined || body.toSchema() !== undefined

    this.hasJsonResponse = isEmpty(response?.content ?? {}) ||
      response?.toSchema() !== undefined

    this.hasPlainParameters = operation
      .toParams(PARAMETER_LOCATIONS)
      .every((parameter) => !new ParameterShape(parameter).hasObject)
  }

  /** Whether the operation gets a function. */
  get isSupported(): boolean {
    return this.hasMethod && this.hasJsonBody && this.hasJsonResponse &&
      this.hasPlainParameters
  }
}

/** What the schema of a parameter holds. */
class ParameterShape {
  /** Whether the parameter is an object, or an array of objects. */
  hasObject: boolean

  constructor(parameter: OasParameter) {
    const schema = parameter.toSchema().resolve()

    // An object and a map have `properties`, and an array has `items`.
    const items = 'items' in schema ? schema.items.resolve() : schema

    this.hasObject = 'properties' in schema || 'properties' in items
  }
}
