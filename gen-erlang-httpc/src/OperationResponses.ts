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
  schema: OasSchema | OasRef<'schema'> | undefined
  /**
   * A success status of the operation has no body. When the response has
   * a body, that is another status: `200` with JSON, and `204`.
   */
  canBeEmpty: boolean

  constructor(operation: OasOperation) {
    const response = operation.toSuccessResponse()?.resolve()
    const json = response?.toJsonContent()

    // `content` can be absent: its copy is then an empty object.
    this.hasBody = !isEmpty({ ...response?.content })
    this.isJson = json !== undefined
    this.schema = json?.schema

    this.canBeEmpty = Object.entries(operation.responses).some((
      [status, other],
    ) => /^2/.test(status) && isEmpty({ ...other.resolve().content }))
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
  schema: OasSchema | OasRef<'schema'> | undefined

  constructor(operation: OasOperation) {
    const success = operation.toSuccessResponseCode()

    // `default` is the success response of an operation with no `2xx` status.
    const responses = Object.entries(operation.responses)
      .filter(([status]) => status !== success)

    const [error] = [
      ...responses.filter(([status]) => status === 'default'),
      ...responses.filter(([status]) => /^[45]/.test(status)),
    ]

    this.schema = error?.[1].resolve().toSchema()
  }
}
