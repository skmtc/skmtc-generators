import type { OasOperation } from '@skmtc/core/OasOperation'
import type { OasParameter } from '@skmtc/core/OasParameter'
import { ScalaNameScope } from '@skmtc/lang-scala/ScalaNameScope'
import { BODY, CLIENT, toParameterName } from './base.ts'

/** A parameter of the document with its name in the Scala code. */
export type NamedParameter = {
  parameter: OasParameter
  name: string
}

/**
 * What the document says about the inputs of an operation, with one
 * Scala name for each. The signature of a method and its request read the
 * same names from it.
 *
 * The body, a path parameter, a query parameter and a header are each a
 * parameter of the method: `body`, `petId`, `limit`, `xRequestId`.
 *
 * Two parameters can give one Scala name (`user-id` and `user_id`, or a
 * path parameter and a query parameter that are both `id`). Scala refuses
 * two parameters of one name, so the second gets a number. A parameter
 * named `client` would hide the client of the service, and one named
 * `body` would hide the body of an operation that has one.
 */
export class OperationParameters {
  path: NamedParameter[]
  query: NamedParameter[]
  header: NamedParameter[]

  constructor(operation: OasOperation) {
    const names = new ScalaNameScope([CLIENT])

    // The parameter that takes the body is always `body`: it has the name
    // first, so a parameter of the document with that name gets a number.
    operation.toRequestBody(() => names.claim(BODY))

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
