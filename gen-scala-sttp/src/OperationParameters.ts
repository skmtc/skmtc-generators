import type { OasOperation, OasParameter } from '@skmtc/core/oas'
import { ScalaNameScope } from '@skmtc/lang-scala/ScalaNameScope'
import { RESERVED_NAMES, toParameterName } from './base.ts'

/** A parameter of the document with its name in the Scala code. */
export type NamedParameter = {
  parameter: OasParameter
  name: string
}

/**
 * What the document says about the parameters of an operation, with one
 * Scala name for each. The signature of a method and its request read the
 * same names from it.
 *
 * A path parameter, a query parameter and a header are each a parameter
 * of the method: `petId`, `limit`, `xRequestId`.
 *
 * Two parameters can give one Scala name (`user-id` and `user_id`, or a
 * path parameter and a query parameter that are both `id`). Scala refuses
 * two parameters of one name, so the second gets a number.
 */
export class OperationParameters {
  path: NamedParameter[]
  query: NamedParameter[]
  header: NamedParameter[]

  constructor(operation: OasOperation) {
    const names = new ScalaNameScope(RESERVED_NAMES)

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
