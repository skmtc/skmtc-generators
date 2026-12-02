import type { OasOperation, OasParameter } from '@skmtc/core/oas'
import { SwiftNameScope } from '@skmtc/lang-swift/SwiftNameScope'
import { RESERVED_NAMES, toParameterName } from './base.ts'

/** A parameter of the document with its name in the Swift code. */
export type NamedParameter = {
  parameter: OasParameter
  name: string
}

/**
 * What the document says about the parameters of an operation, with one
 * Swift name for each. The signature of a method and its request read
 * the same names from it.
 *
 * Each parameter of the document is a parameter of the method: `petId`,
 * `limit`, `xRequestId`.
 *
 * Two parameters can give one Swift name (`id` in the path and `id` in
 * the query). Swift refuses two parameters of one name, so the second
 * gets a number.
 */
export class OperationParameters {
  path: NamedParameter[]
  query: NamedParameter[]
  header: NamedParameter[]

  constructor(operation: OasOperation) {
    const names = new SwiftNameScope(RESERVED_NAMES)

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
