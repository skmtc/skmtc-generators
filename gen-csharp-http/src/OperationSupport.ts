import { isEmpty } from '@skmtc/core/isEmpty'
import type { OasOperation } from '@skmtc/core/OasOperation'
import type { OasParameter } from '@skmtc/core/OasParameter'
import type { OasSchema } from '@skmtc/core/OasSchema'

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
  /** The client writes each path parameter, query parameter and header as the document asks. */
  hasPlainParameters: boolean
  /** No cookie is required. The client sends no cookie, so an optional one is left out. */
  hasNoRequiredCookie: boolean

  constructor(operation: OasOperation) {
    const hasResponseBody = operation
      .toSuccessResponse()
      .map((response) => !isEmpty(response.resolve().content))
      .valueOr(false)

    this.hasMethod = METHODS.has(operation.method)
    this.hasJsonBody = operation.requestBody.isNothing() ||
      !operation.toRequestBodySchema().isNothing()

    this.hasJsonResponse = !hasResponseBody ||
      !operation.toSuccessSchema().isNothing()

    this.hasPlainParameters = operation
      .toParams(['path', 'query', 'header'])
      .every((parameter) => new ParameterSupport(parameter).isSupported)

    this.hasNoRequiredCookie = operation
      .toParams(['cookie'])
      .every((parameter) => !parameter.required)
  }

  /** Whether the operation gets a method. */
  get isSupported(): boolean {
    return this.hasMethod && this.hasJsonBody && this.hasJsonResponse &&
      this.hasPlainParameters && this.hasNoRequiredCookie
  }
}

/**
 * The `style` that a parameter has when the document states none. The
 * hand-written `ApiRequest` writes these forms only.
 */
const DEFAULT_STYLES: ReadonlyMap<string, string> = new Map([
  ['path', 'simple'],
  ['query', 'form'],
  ['header', 'simple'],
])

/**
 * What the document says about one parameter that decides if the client
 * writes it correctly.
 *
 * The hand-written `ApiRequest` writes a value as one text, and a list as
 * one query parameter for each item, or with commas in a path and in a
 * header. Those are the forms of the default `style` with the default
 * `explode`. Any other form gets no method.
 */
class ParameterSupport {
  /** The schema of the value, with its `$ref` resolved. */
  schema: OasSchema
  /** The `style` is the default of the place of the parameter. */
  hasDefaultStyle: boolean
  /** A list is one query parameter for each item, or is not in the query. */
  hasRepeatedList: boolean

  constructor(parameter: OasParameter) {
    const defaultStyle = DEFAULT_STYLES.get(parameter.location)

    this.schema = parameter.toSchema().resolve()
    this.hasDefaultStyle = parameter.style.valueOr(defaultStyle) === defaultStyle

    // `explode: false` puts the items of a list in one query parameter.
    this.hasRepeatedList = parameter.location !== 'query' || parameter.explode
  }

  /**
   * Whether the client writes the parameter: one text (a string, a number,
   * a boolean), or a list of texts. It renders nothing: the router of
   * gen-csharp-stj writes the type of each parameter.
   */
  get isSupported(): boolean {
    switch (this.schema.type) {
      case 'object':
        return false
      case 'array': {
        const items = this.schema.items.resolve()

        return this.hasDefaultStyle && this.hasRepeatedList &&
          items.type !== 'object' && items.type !== 'array'
      }
      default:
        return this.hasDefaultStyle
    }
  }
}
