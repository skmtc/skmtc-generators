import { isEmpty } from '@skmtc/core/isEmpty'
import { type Maybe, nothing } from '@skmtc/core/Nothing'
import type { OasOperation } from '@skmtc/core/OasOperation'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'

/** One success response of the document. */
export type SuccessResponse = {
  /** The status as the document has it: `200`, `2XX` or `default`. The range is in upper case. */
  status: string
  hasBody: boolean
}

/**
 * What the document says about the success responses of an operation.
 * The return type of a method and its request read the same facts from
 * it.
 *
 * The success responses are each `2xx` status and the range `2XX`. An
 * operation with neither has `default` as its success response: core's
 * `toSuccessResponse` reads `default` in the same way. Beside a `2xx`
 * status, `default` is the response of an error.
 */
export class SuccessResponses {
  /** In the order that gives the type: each status from the lowest, then the range. */
  all: SuccessResponse[]
  /** The JSON schema of the first response that has one. */
  schema: Maybe<OasSchema | OasRef<'schema'>>
  /** A method returns a value for one status, and `None` for another one. */
  canBeEmpty: boolean
  /** Each success response is JSON, or has no body. A method can then return what the document says. */
  isJson: boolean

  constructor(operation: OasOperation) {
    const keys = Object.keys(operation.responses)

    const success = [
      ...keys.filter((key) => /^2\d\d$/.test(key)).toSorted()
        .map((key) => ({ key, status: key })),
      ...keys.filter((key) => /^2XX$/i.test(key))
        .map((key) => ({ key, status: '2XX' })),
    ]

    const responses = (success.length > 0
      ? success
      : keys.filter((key) => key === 'default')
        .map((key) => ({ key, status: key })))
      .map(({ key, status }) => ({
        status,
        response: operation.responses[key].resolve(),
      }))

    this.all = responses.map(({ status, response }) => ({
      status,
      hasBody: !isEmpty(response.content),
    }))

    this.isJson = responses.every(({ response }) =>
      isEmpty(response.content) || !response.toSchema().isNothing()
    )

    this.schema = responses
      .map(({ response }) => response.toSchema())
      .reduce<Maybe<OasRef<'schema'>>>((first, schema) => first.or(schema), nothing)
      .map((ref) => ref.origin === 'root' ? ref.resolve() : ref)

    this.canBeEmpty = !this.schema.isNothing() &&
      this.all.some(({ hasBody }) => !hasBody)
  }
}
