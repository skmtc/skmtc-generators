import type {
  OasOperation,
  OasParameter,
  OasParameterLocation,
} from '@skmtc/core'
import { PyNameScope } from '@skmtc/lang-python'
import { toParameterName } from './base.ts'

/** A parameter of the document with its name in the method. */
export type NamedParameter = {
  parameter: OasParameter
  name: string
}

/**
 * The names that a parameter of a method cannot have: the two that each
 * method has already, and the types that an annotation or `cast_to` of the
 * same method can write. A parameter named `list` would make
 * `cast_to=list[Pet]` a subscript of that parameter.
 */
const reservedNames = [
  'self',
  'body',
  'bool',
  'date',
  'datetime',
  'dict',
  'float',
  'int',
  'list',
  'object',
  'str',
]

/**
 * What the document says about the parameters of an operation, with one
 * Python name for each. The signature of a method and its request read
 * the same names from it.
 *
 * Two parameters can give one Python name: `id` in the path and `id` in
 * the query, or `user-id` and `user_id`. Python refuses two parameters of
 * one name, so the second gets a number.
 */
export class OperationParameters {
  /** In the order of the signature: the path, then the query, then the headers. */
  all: NamedParameter[]

  constructor(operation: OasOperation) {
    const names = new PyNameScope(reservedNames)

    this.all = operation.toParams(['path'])
      .concat(operation.toParams(['query']), operation.toParams(['header']))
      .map((parameter) => ({
        parameter,
        name: names.claim(toParameterName(parameter.name)),
      }))
  }

  in(location: OasParameterLocation): NamedParameter[] {
    return this.all.filter(({ parameter }) => parameter.location === location)
  }
}
