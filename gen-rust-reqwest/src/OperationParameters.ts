import type { OasOperation, OasParameter } from '@skmtc/core/oas'
import { RsNameScope } from '@skmtc/lang-rust/RsNameScope'
import { RESERVED_NAMES, toParameterName } from './base.ts'

/** A parameter of the document with its name in the Rust code. */
export type NamedParameter = {
  parameter: OasParameter
  name: string
}

/**
 * What the document says about the parameters of an operation, with one
 * Rust name for each. The signature of a method, its parameter structs
 * and its request read the same names from it.
 *
 * - A path parameter is a parameter of the method: `pet_id`.
 * - A query parameter is a field of the query struct of the method.
 * - A header is a field of the headers struct of the method.
 *
 * Two parameters can give one Rust name (`user-id` and `user_id`). Rust
 * refuses two parameters or two fields of one name, so the second gets a
 * number.
 */
export class OperationParameters {
  path: NamedParameter[]
  query: NamedParameter[]
  header: NamedParameter[]

  constructor(operation: OasOperation) {
    const pathNames = new RsNameScope(RESERVED_NAMES)
    const queryNames = new RsNameScope()
    const headerNames = new RsNameScope()

    this.path = operation.toParams(['path']).map((parameter) => ({
      parameter,
      name: pathNames.claim(toParameterName(parameter.name)),
    }))

    this.query = operation.toParams(['query']).map((parameter) => ({
      parameter,
      name: queryNames.claim(toParameterName(parameter.name)),
    }))

    this.header = operation.toParams(['header']).map((parameter) => ({
      parameter,
      name: headerNames.claim(toParameterName(parameter.name)),
    }))
  }
}
