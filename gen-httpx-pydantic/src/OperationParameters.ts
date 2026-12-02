import type { OasOperation } from '@skmtc/core/OasOperation'
import type { OasParameter } from '@skmtc/core/OasParameter'
import type { OasParameterLocation } from '@skmtc/core/OasParameterTypes'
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
 * one name, so one gets a number. A parameter whose name on the wire is
 * its own Python name keeps it, wherever it is in the document, and each
 * other name avoids every name on the wire: `user-id` and `user_id` give
 * `user_id_2` and `user_id`. Of two parameters with one name on the wire,
 * the first one in the order of the signature keeps it: the path, then
 * the query, then the headers.
 *
 * A request has one value for each place and name. A second parameter of
 * the same place and name is left out: a document can name one reference
 * two times.
 */
export class OperationParameters {
  /** In the order of the signature: the path, then the query, then the headers. */
  all: NamedParameter[]

  constructor(operation: OasOperation) {
    const parameters = operation.toParams(['path'])
      .concat(operation.toParams(['query']), operation.toParams(['header']))
      .filter((parameter, index, all) =>
        all.findIndex(({ location, name }) =>
          location === parameter.location && name === parameter.name
        ) === index
      )

    const names = new PyNameScope(
      reservedNames.concat(parameters.map(({ name }) => name)),
    )

    // The parameter that keeps each name: the first one that is named as
    // its own Python name, when a method can have a parameter of that name.
    const keepers = new Map(
      parameters
        .filter(({ name }) =>
          toParameterName(name) === name && !reservedNames.includes(name)
        )
        .toReversed()
        .map((parameter) => [parameter.name, parameter]),
    )

    this.all = parameters.map((parameter) => ({
      parameter,
      name: keepers.get(parameter.name) === parameter
        ? parameter.name
        : names.claim(toParameterName(parameter.name)),
    }))
  }

  in(location: OasParameterLocation): NamedParameter[] {
    return this.all.filter(({ parameter }) => parameter.location === location)
  }
}
