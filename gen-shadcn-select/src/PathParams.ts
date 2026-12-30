import { Group } from '@skmtc/core/Group'
import { List } from '@skmtc/core/List'
import type { Maybe } from '@skmtc/core/Nothing'
import { ShadcnSelectApiBase } from './base.ts'
import { TsProjection } from '@skmtc/gen-typescript'
import { capitalize } from '@skmtc/core/strings'
import { isEmpty } from '@skmtc/core/isEmpty'
import type { OasOperationProjectionConstructorArgs } from '@skmtc/core/oasOperationTypes'
import type { EnrichmentSchema } from './enrichments.ts'
import { PathParamsPattern } from './PathParamsPattern.ts'

export class PathParams extends ShadcnSelectApiBase {
  /** The names of the path parameters, between the braces of the pattern. */
  destructuredPathParams: List<string>
  /** The parameter of the function. `nothing` when the path has no parameters. */
  pattern: Maybe<PathParamsPattern>

  constructor({ context, operation, settings }: OasOperationProjectionConstructorArgs<EnrichmentSchema>) {
    super({ context, operation, settings })

    const params = operation.toParametersObject(['path'])

    const tableName = ShadcnSelectApiBase.toIdentifierName({
      operation,
      enrichments: settings.enrichments,
      variant: settings.variant
    })

    const typeName = capitalize(`${tableName}PathParams`)

    const names = isEmpty(params.properties)
      ? []
      : this.insert({ projection: TsProjection, schema: params, name: typeName })
          .toValue()
          .objectProperties.map(({ properties }) => Object.keys(properties))
          .valueOr([])

    this.destructuredPathParams = new List(names)

    this.pattern = Group.from(this.destructuredPathParams, '{', '}').map(
      group => new PathParamsPattern({ context, names: group, typeName })
    )
  }

  override toString(): string {
    return `${this.pattern}`
  }
}
