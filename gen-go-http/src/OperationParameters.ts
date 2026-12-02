import type { OasOperation } from '@skmtc/core/OasOperation'
import type { OasParameter } from '@skmtc/core/OasParameter'
import { GoNameScope } from '@skmtc/lang-go'
import { RESERVED_NAMES, toOptionName, toParameterName } from './base.ts'

/** A parameter of the document with its name in the Go code. */
export type NamedParameter = {
  parameter: OasParameter
  name: string
}

/**
 * What the document says about the parameters of an operation, with one
 * Go name for each. The signature of a method, its options struct and its
 * request read the same names from it.
 *
 * - A path parameter is a parameter of the method: `petID`.
 * - A query parameter and a header are fields of the options struct of
 *   the method: `Limit`, `XRequestID`.
 *
 * Two parameters can give one Go name (`user-id` and `user_id`). Go
 * refuses two parameters or two fields of one name, so the second gets a
 * number.
 */
export class OperationParameters {
  path: NamedParameter[]
  query: NamedParameter[]
  header: NamedParameter[]

  constructor(operation: OasOperation) {
    const parameterNames = new GoNameScope(RESERVED_NAMES)
    const optionNames = new GoNameScope()

    this.path = operation.toParams(['path']).map((parameter) => ({
      parameter,
      name: parameterNames.claim(toParameterName(parameter.name)),
    }))

    this.query = operation.toParams(['query']).map((parameter) => ({
      parameter,
      name: optionNames.claim(toOptionName(parameter.name)),
    }))

    this.header = operation.toParams(['header']).map((parameter) => ({
      parameter,
      name: optionNames.claim(toOptionName(parameter.name)),
    }))
  }
}
