import { BloodNamedArgument } from '@skmtc/lang-blood/BloodAttribute'
import { BloodStringLiteral } from '@skmtc/lang-blood/BloodStringLiteral'
import type { NamedParameter } from './OperationParameters.ts'

/**
 * How a parameter is named on the wire: `per_page: "perPage"`. A parameter
 * that has the same name in the function is only its name: `limit`.
 */
export class ParameterBinding {
  binding: BloodNamedArgument | string

  constructor({ name, parameter }: NamedParameter) {
    this.binding = name === parameter.name
      ? name
      : new BloodNamedArgument({ name, value: new BloodStringLiteral(parameter.name) })
  }

  toString(): string {
    return `${this.binding}`
  }
}
