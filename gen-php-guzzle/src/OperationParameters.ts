import type { OasOperation } from '@skmtc/core/OasOperation'
import type { OasParameter } from '@skmtc/core/OasParameter'
import { PhpNameScope } from '@skmtc/lang-php/PhpNameScope'
import { RESERVED_NAMES, toParameterName } from './base.ts'

/** A parameter of the document with its name in the PHP code. */
export type NamedParameter = {
  parameter: OasParameter
  /** The PHP name, with no `$`. */
  name: string
}

/**
 * What the document says about the parameters of an operation, with one
 * PHP name for each. The signature of a method and its request read the
 * same names from it.
 *
 * Each path parameter, query parameter and header is a parameter of the
 * method: `$petId`, `$limit`, `$xRequestId`.
 *
 * Two parameters can give one PHP name (`user-id` and `user_id`). PHP
 * refuses two parameters of one name, so the second gets a number.
 */
export class OperationParameters {
  path: NamedParameter[]
  query: NamedParameter[]
  header: NamedParameter[]

  constructor(operation: OasOperation) {
    const names = new PhpNameScope(RESERVED_NAMES)

    this.path = operation.toParams(['path']).map((parameter) => ({
      parameter,
      name: names.claim(toParameterName(parameter.name)),
    }))

    this.query = operation.toParams(['query']).map((parameter) => ({
      parameter,
      name: names.claim(toParameterName(parameter.name)),
    }))

    this.header = operation.toParams(['header']).map((parameter) => ({
      parameter,
      name: names.claim(toParameterName(parameter.name)),
    }))
  }
}
