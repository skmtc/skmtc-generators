import type { OasOperation } from '@skmtc/core/OasOperation'
import type { OasParameter } from '@skmtc/core/OasParameter'
import { OPTION_LOCATIONS } from './base.ts'

/**
 * What the document says about the arguments of the function of an
 * operation. The identifier of the function and its value read the same
 * facts from it.
 *
 * A function takes the client, then each path parameter, then the body
 * when the operation has one, then one map with the query parameters and
 * the headers when the operation has one of them.
 */
export class OperationInputs {
  /** The path parameters, in the order of the document. */
  path: OasParameter[]
  /** The operation has a JSON body. */
  hasBody: boolean
  /** The operation has a query parameter or a header. */
  hasOptions: boolean
  /** The caller can leave the options out: the operation has them, and requires none of them. */
  hasOptionalOptions: boolean
  /** The number of arguments: Erlang knows a function by its name and this number. */
  arity: number

  constructor(operation: OasOperation) {
    const options = operation.toParams(OPTION_LOCATIONS)

    this.path = operation.toParams(['path'])
    this.hasBody = operation.toRequestBody(() => true) === true
    this.hasOptions = options.length > 0

    this.hasOptionalOptions = this.hasOptions &&
      options.every(({ required }) => required !== true)

    this.arity = 1 + this.path.length + Number(this.hasBody) +
      Number(this.hasOptions)
  }
}
