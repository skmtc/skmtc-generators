import { isEmpty } from '@skmtc/core'
import type { OasOperation, OasResponse } from '@skmtc/core'

/** A success of the document: its status (`200`, `2XX` or `default`) and its response. */
type SuccessResponse = {
  status: string
  response: OasResponse
  hasBody: boolean
}

/**
 * What the document says about the successes of an operation. The return
 * type of a method and its request read the same facts from it.
 *
 * - An exact status (`200`) is itself.
 * - `2XX` is each 2xx status that the document does not name.
 * - `default` is a success only when the operation has no 2xx status and
 *   no `2XX`, as in core's `toSuccessResponse`. Beside one of them, it is
 *   the response of the errors.
 */
export class SuccessResponses {
  /**
   * In the order of core's `toSuccessResponse`: the lowest status, then
   * `2XX`. JavaScript gives the keys that are numbers first, in order.
   */
  all: SuccessResponse[]
  /** The first one that has a body, which gives the type of the result. */
  withBody: OasResponse | undefined
  /** Some statuses have a body, and some have none. */
  isMixed: boolean

  constructor(operation: OasOperation) {
    const primary = operation.toSuccessResponseCode()

    this.all = Object.entries(operation.responses)
      .filter(([status]) => /^2(\d\d|XX)$/i.test(status) || status === primary)
      .map(([status, response]) => ({
        status: status.toUpperCase(),
        response: response.resolve(),
        hasBody: !isEmpty(response.resolve().content ?? {}),
      }))

    this.withBody = this.all.find(({ hasBody }) => hasBody)?.response
    this.isMixed = this.withBody !== undefined &&
      this.all.some(({ hasBody }) => !hasBody)
  }
}
