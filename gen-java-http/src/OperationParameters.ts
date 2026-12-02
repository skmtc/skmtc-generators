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
 * Each parameter of the path, of the query and of the headers is a
 * parameter of the method, in the order of the document: the parameters
 * of the path item first, then the parameters of the operation.
 *
 * Two parameters can give one Java name (`user-id` and `user_id`). Java
 * refuses two parameters of one name, so the second gets a number.
 */
export class OperationParameters {
  /** The names of the parameters of the method. The request body takes its name here too. */
  names: JavaNameScope
  /** Every parameter, in the order of the signature. */
  all: NamedParameter[]

  constructor(operation: OasOperation) {
    this.names = new JavaNameScope(RESERVED_NAMES)

    this.all = operation
      .toParams(['path', 'query', 'header'])
      .map((parameter) => new NamedParameter(parameter, this.names))
  }
}
