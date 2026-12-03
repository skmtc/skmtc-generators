import type { OasOperation } from '@skmtc/core/OasOperation'
import type { OasParameter } from '@skmtc/core/OasParameter'
import { CsName } from '@skmtc/lang-csharp/CsName'
import { CsNameScope } from '@skmtc/lang-csharp/CsNameScope'
import { RESERVED_NAMES } from './base.ts'

/** A parameter of the document with its name in the C# code. */
export class NamedParameter {
  parameter: OasParameter
  /** The C# name: `X-Request-Id` is `xRequestId`. It is unique in its method. */
  name: string

  constructor(parameter: OasParameter, names: CsNameScope) {
    this.parameter = parameter
    this.name = names.claim(new CsName(parameter.name).toCamel())
  }
}

/**
 * What the document says about the parameters of an operation, with one
 * C# name for each. The signature of a method and its request read the
 * same names from it.
 *
 * Each path parameter, query parameter and header is a parameter of the
 * method: `petId`, `limit`, `xRequestId`.
 *
 * Two parameters can give one C# name (`user-id` and `user_id`). C#
 * refuses two parameters of one name, so the second gets a number.
 */
export class OperationParameters {
  path: NamedParameter[]
  query: NamedParameter[]
  header: NamedParameter[]

  constructor(operation: OasOperation) {
    const names = new CsNameScope(RESERVED_NAMES)

    this.path = operation
      .toParams(['path'])
      .map((parameter) => new NamedParameter(parameter, names))

    this.query = operation
      .toParams(['query'])
      .map((parameter) => new NamedParameter(parameter, names))

    this.header = operation
      .toParams(['header'])
      .map((parameter) => new NamedParameter(parameter, names))
  }
}
