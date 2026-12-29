import type { OasOperation } from '@skmtc/core/OasOperation'
import { BloodNamedArgument } from '@skmtc/lang-blood/BloodAttribute'
import { BloodStringLiteral } from '@skmtc/lang-blood/BloodStringLiteral'
import { toPlaceholder } from './base.ts'
import type { NamedParameter } from './OperationParameters.ts'

type OperationRouteArgs = {
  operation: OasOperation
  /** The parameters of the path. */
  path: NamedParameter[]
}

/**
 * The path of an operation, with the names of the function in its
 * placeholders: `path: "/cakes/{cake_id}"`.
 */
export class OperationRoute {
  path: BloodNamedArgument

  constructor({ operation, path }: OperationRouteArgs) {
    const placeholders = new Map(
      path.map(({ name, parameter }) => [toPlaceholder(parameter.name), toPlaceholder(name)]),
    )

    // One pass: a new name can be the name of another parameter (`cakeId`
    // and `cake_id`).
    const template = operation.path.replaceAll(
      /\{[^{}]*\}/g,
      (placeholder) => placeholders.get(placeholder) ?? placeholder,
    )

    this.path = new BloodNamedArgument({ name: 'path', value: new BloodStringLiteral(template) })
  }

  toString(): string {
    return `${this.path}`
  }
}
