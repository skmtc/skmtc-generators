import type { OasOperation } from '@skmtc/core/OasOperation'
import { PARAMETER_LOCATIONS } from './base.ts'

/**
 * What the document says about the arguments of the function of an
 * operation. The identifier of the function and its value read the same
 * facts from it.
 *
 * A function takes the client, then one map with every parameter when
 * the operation has one, then the body when the operation has one.
 */
export class OperationInputs {
  /** The operation has a path parameter, a query parameter or a header. */
  hasParameters: boolean
  /** The operation has a JSON body. */
  hasBody: boolean
  /** The number of arguments: Erlang knows a function by its name and this number. */
  arity: number

  constructor(operation: OasOperation) {
    this.hasParameters = operation.toParams(PARAMETER_LOCATIONS).length > 0
    this.hasBody = operation.toRequestBody(() => true) === true
    this.arity = 1 + Number(this.hasParameters) + Number(this.hasBody)
  }
}
