import { isEmpty } from '@skmtc/core/isEmpty'
import type { OasOperation } from '@skmtc/core/OasOperation'
import type { OasParameter } from '@skmtc/core/OasParameter'
import type { OasRef } from '@skmtc/core/OasRef'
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
    const body = operation.requestBody?.resolve()
    const response = operation.toSuccessResponse()?.resolve()

    this.hasMethod = METHODS.has(operation.method)
    this.hasJsonBody = body === undefined || body.toSchema() !== undefined

    this.hasJsonResponse = isEmpty(response?.content ?? {}) ||
      response?.toSchema() !== undefined

    this.hasPlainParameters = operation
      .toParams(['path', 'query', 'header'])
      .every((parameter) => new ParameterSupport(parameter).isSupported)

    this.hasNoRequiredCookie = operation
      .toParams(['cookie'])
      .every((parameter) => parameter.required !== true)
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
  isSupported: boolean

  constructor(parameter: OasParameter) {
    const value = new ParameterValue(parameter.toSchema())
    const defaultStyle = DEFAULT_STYLES.get(parameter.location)

    const hasDefaultStyle = (parameter.style ?? defaultStyle) === defaultStyle

    // `explode: false` puts the items of a list in one query parameter.
    const hasRepeatedList = parameter.location !== 'query' ||
      parameter.explode !== false

    this.isSupported = hasDefaultStyle &&
      (value.isText || (value.isTextList && hasRepeatedList))
  }
}

/** What the schema of a parameter says about the form of its value. */
class ParameterValue {
  /** The value is one text: a string, a number, a boolean. */
  isText: boolean
  /** The value is a list of texts. */
  isTextList: boolean

  constructor(schema: OasSchema | OasRef<'schema'>) {
    const resolved = schema.resolve()

    // This switch decides if an operation gets a method, as `isSupported`
    // of the entry does. It renders nothing: the router of
    // gen-csharp-stj writes the type of each parameter.
    // deno-lint-ignore skmtc/single-dispatch
    switch (resolved.type) {
      case 'object':
        this.isText = false
        this.isTextList = false
        break
      case 'array':
        this.isText = false
        this.isTextList = new ParameterValue(resolved.items).isText
        break
      default:
        this.isText = true
        this.isTextList = false
    }
  }
}
