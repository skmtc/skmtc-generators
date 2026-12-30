import { Maybe } from '@skmtc/core/Nothing'
import { isEmpty } from '@skmtc/core/isEmpty'
import type { OasOperation } from '@skmtc/core/OasOperation'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'

/**
 * What the document says about the success response of an operation: the
 * response that core's `toSuccessResponse` gives. The support of an
 * operation and the response of its function read the same facts from it.
 */
export class SuccessResponse {
  /** The response has a body. */
  hasBody: boolean
  /** The body is JSON. */
  isJson: boolean
  /** The schema of the JSON. A JSON body can have none: the document then says nothing about its value. */
  schema: Maybe<OasSchema | OasRef<'schema'>>

  constructor(operation: OasOperation) {
    const response = operation.toSuccessResponse().map((response) => response.resolve())

    this.hasBody = response.map(({ content }) => !isEmpty(content)).valueOr(false)
    this.isJson = !response.map((present) => present.toJsonContent()).isNothing()
    this.schema = operation.toSuccessSchema()
      .map((ref) => ref.origin === 'root' ? ref.resolve() : ref)
  }
}

/**
 * What the document says about the body of an error of an operation.
 *
 * The response of an error is `default`, when the operation has it beside
 * a success status. With no `default`, it is the first `4xx` or `5xx`
 * status of the document. The client reads the body of each error with
 * this one schema, and gives the body as JSON when it has another shape.
 */
export class ErrorResponse {
  /** The schema of the JSON of the body, when the document gives one. */
  schema: Maybe<OasSchema | OasRef<'schema'>>

  constructor(operation: OasOperation) {
    const success = operation.toSuccessResponseCode()

    // `default` is the success response of an operation with no `2xx` status.
    const responses = Object.entries(operation.responses)
      .filter(([status]) => success.map((code) => status !== code).valueOr(true))

    const [error] = [
      ...responses.filter(([status]) => status === 'default'),
      ...responses.filter(([status]) => /^[45]/.test(status)),
    ]

    this.schema = Maybe.fromUndefined(error)
      .map(([_status, response]) => response.resolve().toSchema())
      .map((ref) => ref.origin === 'root' ? ref.resolve() : ref)
  }
}
