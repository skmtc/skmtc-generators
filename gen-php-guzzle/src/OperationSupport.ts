import { isEmpty } from '@skmtc/core/isEmpty'
import type { Maybe } from '@skmtc/core/Nothing'
import type { OasOperation } from '@skmtc/core/OasOperation'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import { PhpPathFormat } from '@skmtc/lang-php/PhpPathFormat'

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
 *
 * No rule here reads the schema of a parameter. The hand-written
 * transport sends each value in the default form of OpenAPI: see
 * `base-files/ApiTransport.php`.
 */
export class OperationSupport {
  /** The method is one that the client sends. */
  hasMethod: boolean
  /** The body is JSON, or absent. A multipart upload is not. */
  hasJsonBody: boolean
  /**
   * The response is JSON, or has no body. A binary download is not. JSON
   * with no schema is JSON: the method then returns the decoded value.
   */
  hasJsonResponse: boolean
  /**
   * Each `{name}` of the path is a parameter of the operation. A method
   * has no value for a name that the operation does not declare.
   */
  hasDeclaredPath: boolean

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
        isEmpty(response.content) || !response.toJsonContent().isNothing()
      )
      .valueOr(true)

    this.hasDeclaredPath = new PhpPathFormat(operation.path).placeholders
      .every((name) => pathNames.has(name))
  }

  /** Whether the operation gets a method. */
  get isSupported(): boolean {
    return this.hasMethod && this.hasJsonBody && this.hasJsonResponse &&
      this.hasDeclaredPath
  }
}

/**
 * What the document says about the result of an operation: the schema of
 * its success response, and whether that response has a body.
 *
 * A JSON response with no schema has a body and no schema. The document
 * says nothing about the value, so the method returns it as it is.
 */
export class OperationResult {
  schema: Maybe<OasSchema | OasRef<'schema'>>
  hasBody: boolean

  constructor(operation: OasOperation) {
    const content = operation.toSuccessResponse()
      .map((response) => response.resolve().toJsonContent())

    this.schema = content.map(({ schema }) => schema)
    this.hasBody = !content.isNothing()
  }
}
