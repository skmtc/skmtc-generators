import type { OasOperation, OasParameter } from '@skmtc/core/oas'
import { JavaNameScope } from '@skmtc/lang-java/JavaNameScope'
import { RESERVED_NAMES, toParameterName } from './base.ts'

/** A parameter of the document with its name in the Java code. */
export type NamedParameter = {
  parameter: OasParameter
  name: string
}

/**
 * What the document says about the parameters of an operation, with one
 * Java name for each. The signature of a method, its options record and
 * its request read the same names from it.
 *
 * - A path parameter is a parameter of the method: `petId`.
 * - A query parameter and a header are components of the options record
 *   of the method: `limit`, `xRequestId`.
 *
 * Two parameters can give one Java name (`user-id` and `user_id`). Java
 * refuses two parameters or two components of one name, so the second
 * gets a number.
 */
export class OperationParameters {
  path: NamedParameter[]
  query: NamedParameter[]
  header: NamedParameter[]
  /** The query parameters and the headers, as the options record lists them. */
  options: NamedParameter[]

  constructor(operation: OasOperation) {
    const parameterNames = new JavaNameScope(RESERVED_NAMES)
    const optionNames = new JavaNameScope()

    this.path = operation.toParams(['path']).map((parameter) => ({
      parameter,
      name: parameterNames.claim(toParameterName(parameter.name)),
    }))

    this.query = operation.toParams(['query']).map((parameter) => ({
      parameter,
      name: optionNames.claim(toParameterName(parameter.name)),
    }))

    this.header = operation.toParams(['header']).map((parameter) => ({
      parameter,
      name: optionNames.claim(toParameterName(parameter.name)),
    }))

    this.options = [...this.query, ...this.header]
  }
}
