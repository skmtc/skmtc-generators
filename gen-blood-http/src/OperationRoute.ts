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
    const template = path.reduce(
      (text, { name, parameter }) => text.replaceAll(toPlaceholder(parameter.name), toPlaceholder(name)),
      operation.path,
    )

    this.path = new BloodNamedArgument({ name: 'path', value: new BloodStringLiteral(template) })
  }

  toString(): string {
    return `${this.path}`
  }
}
