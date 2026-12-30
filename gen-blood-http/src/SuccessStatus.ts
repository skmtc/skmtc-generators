import { type Maybe, nothing, Present } from '@skmtc/core/Nothing'
import type { OasOperation } from '@skmtc/core/OasOperation'
import { BloodNamedArgument } from '@skmtc/lang-blood/BloodAttribute'

/**
 * What the document says about the status of a success: the lowest one that
 * the operation has.
 */
export class SuccessStatus {
  /** `status: 201`. `200`, a range and `default` are the status that a route has with none. */
  argument: Maybe<BloodNamedArgument>
  /** Whether HTTP gives the response no body: `204`, `205`, and each answer to `HEAD`. */
  isEmpty: boolean

  constructor(operation: OasOperation) {
    const code = operation.toSuccessResponseCode().valueOr('default')

    this.argument = /^2\d\d$/.test(code) && code !== '200'
      ? new Present(new BloodNamedArgument({ name: 'status', value: code }))
      : nothing

    this.isEmpty = operation.method === 'head' || code === '204' || code === '205'
  }
}
