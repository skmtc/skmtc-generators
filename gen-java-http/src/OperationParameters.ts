import type { OasOperation } from '@skmtc/core/OasOperation'
import type { OasParameter } from '@skmtc/core/OasParameter'
import { JavaName } from '@skmtc/lang-java/JavaName'
import { JavaNameScope } from '@skmtc/lang-java/JavaNameScope'
import { RESERVED_NAMES } from './base.ts'

/** A parameter of the document with its name in the Java code. */
export class NamedParameter {
  parameter: OasParameter
  /** `pet_id` is `petId`, and `X-Request-Id` is `xRequestId`. */
  name: string

  constructor(parameter: OasParameter, names: JavaNameScope) {
    this.parameter = parameter
    this.name = names.claim(new JavaName(parameter.name).toMemberName())
  }
}

/**
 * What the document says about the parameters of an operation, with one
 * Java name for each. The signature of a method, its doc comment and its
 * request read the same names from it.
 *
 * Each parameter of the document is a parameter of the method: the path
 * parameters first, then the query parameters, then the headers.
 *
 * Two parameters can give one Java name (`user-id` and `user_id`). Java
 * refuses two parameters of one name, so the second gets a number.
 */
export class OperationParameters {
  path: NamedParameter[]
  query: NamedParameter[]
  header: NamedParameter[]
  /** Every parameter, in the order of the signature. */
  all: NamedParameter[]

  constructor(operation: OasOperation) {
    const names = new JavaNameScope(RESERVED_NAMES)

    this.path = operation.toParams(['path']).map((parameter) =>
      new NamedParameter(parameter, names)
    )

    this.query = operation.toParams(['query']).map((parameter) =>
      new NamedParameter(parameter, names)
    )

    this.header = operation.toParams(['header']).map((parameter) =>
      new NamedParameter(parameter, names)
    )

    this.all = [...this.path, ...this.query, ...this.header]
  }
}
