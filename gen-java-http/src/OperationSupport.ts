import { isEmpty } from '@skmtc/core/isEmpty'
import type { OasOperation } from '@skmtc/core/OasOperation'
import type { OasParameter } from '@skmtc/core/OasParameter'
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
  /**
   * No parameter is an object, or an array of objects. The form of an
   * object in a path, a query or a header depends on its `style`, which
   * the client does not write.
   */
  hasPlainParameters: boolean

  constructor(operation: OasOperation) {
    const body = operation.requestBody?.resolve()
    const response = operation.toSuccessResponse()?.resolve()

    const pathNames = new Set(
      operation.toParams(['path']).map(({ name }) => name),
    )

    this.hasMethod = METHODS.has(operation.method)
    this.hasJsonBody = body === undefined || body.toSchema() !== undefined

    this.hasJsonResponse = isEmpty(response?.content ?? {}) ||
      response?.toSchema() !== undefined

    this.hasDeclaredPath = new JavaPathTemplate(operation.path).placeholders
      .every((name) => pathNames.has(name))

    this.hasPlainParameters = operation
      .toParams(['path', 'query', 'header'])
      .every((parameter) => !new ParameterShape(parameter).hasObject)
  }

  /** Whether the operation gets a method. */
  get isSupported(): boolean {
    return this.hasMethod && this.hasJsonBody && this.hasJsonResponse &&
      this.hasDeclaredPath && this.hasPlainParameters
  }
}

/** What the schema of a parameter holds. */
class ParameterShape {
  /** Whether the parameter is an object, or an array of objects. */
  hasObject: boolean

  constructor(parameter: OasParameter) {
    const schema = parameter.toSchema().resolve()

    // This reads the structure for `isSupported`, and renders nothing: the
    // router of gen-java-jackson still chooses each producer.
    // deno-lint-ignore skmtc/single-dispatch
    const items = schema.type === 'array' ? schema.items.resolve() : schema

    // deno-lint-ignore skmtc/single-dispatch
    this.hasObject = items.type === 'object'
  }
}
